#!/usr/bin/env node

'use strict';

// Runs one prompt with the scripted author over a roster of models, one entry after another, and reports what each
// run did. See README.md beside this file.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseArgs } = require('util');

const UNKNOWN = 'unknown';
const PROMPT = '/panwrite:new-paper start from project-brief.md and author-decisions.json in this directory as the author\'s intake';
const PROBE = '/ext:panwrite:validate';
const PROBE_TIMEOUT_S = 120;
const DESK_TOOL = 'extension_panwrite__';
const USAGE = `usage: node evaluation/campaign/run.js --roster <file> --out <absent or empty directory>
  [--prompt <text>]     default: /panwrite:new-paper, started from the fixture's brief and decisions
  [--answers <file>]    default: answers.yaml beside this script
  [--timeout <seconds>] per entry, default 1800
  [--pancode <path>]    the PanCode to run, default: pancode on PATH`;

/** The roster's one shape, a `roster:` list of flat entries; any other line is an error, never skipped. */
function readRoster(file) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/u)
    .map((raw, index) => ({ at: `${file}:${index + 1}`, text: raw.replace(/(^|\s)#.*$/u, '').trimEnd() }))
    .filter((line) => line.text.trim() !== '');
  if (lines.shift()?.text !== 'roster:') throw new Error(`${file}: the first line must be "roster:"`);
  const entries = [];
  for (const { at, text } of lines) {
    const match = /^\s*(- +)?(connection|model|thinking):\s+(?:"([^"]+)"|'([^']+)'|([^\s"']+))$/u.exec(text);
    if (match?.[1]) entries.push({});
    if (!match || entries.length === 0) throw new Error(`${at}: not a roster line: ${text.trim()}`);
    entries.at(-1)[match[2]] = match[3] ?? match[4] ?? match[5];
  }
  if (entries.length === 0 || entries.some((entry) => !entry.connection || !entry.model))
    throw new Error(`${file}: the roster needs entries, each with a connection and a model`);
  return entries;
}

/** Run PanCode with its output in `<stem>.jsonl` and `<stem>.stderr.log`; returns the frames it wrote and how it exited. */
function pancode(command, args, { cwd, env, stem, timeout }) {
  const [out, err] = [`${stem}.jsonl`, `${stem}.stderr.log`].map((file) => fs.openSync(file, 'w'));
  const [bin, lead] = /\.c?js$/u.test(command) ? [process.execPath, [command]] : [command, []];
  // PanCode ends itself at --timeout; the kill a minute later is for one that hangs.
  const child = spawnSync(bin, [...lead, 'run', ...args], {
    cwd, env, stdio: ['ignore', out, err], timeout: (timeout + 60) * 1000, killSignal: 'SIGKILL',
  });
  fs.closeSync(out);
  fs.closeSync(err);
  const frames = fs.readFileSync(`${stem}.jsonl`, 'utf8').split('\n').flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return []; // A killed run can leave half a line.
    }
  });
  return { frames, end: frames.findLast((frame) => frame.type === 'run_end'), child };
}

function ending({ end, child }) {
  return {
    exit_code: child.status ?? UNKNOWN,
    status: end ? `${end.outcome}${end.outcomeDetail ? ` (${end.outcomeDetail})` : ''}` : UNKNOWN,
    reason: end?.causes[0]?.message ?? child.error?.message ?? (child.signal ? `ended by ${child.signal}` : null),
  };
}

/** One usage fact: a measured number, an estimate marked `~`, or unknown. */
const fact = (value) => (value?.kind === 'measured' ? value.value : value?.kind === 'estimated' ? `~${value.value}` : UNKNOWN);

/** The desk's sealed answers in the project, oldest first. One given to an outdated question decided nothing. */
function sealedAnswers(project) {
  const folder = path.join(project, '.planning', 'interactions');
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((name) => name.endsWith('.json')).sort().flatMap((name) => {
    try {
      const record = JSON.parse(fs.readFileSync(path.join(folder, name), 'utf8'));
      return record.outcome === 'discarded-stale' ? [] : [record];
    } catch {
      return []; // The validate probe names a record that does not parse.
    }
  });
}

/** Every question the desk's own tools put to the author, and the answer the desk sealed for it. */
function gatesOf(calls, project) {
  const sealed = sealedAnswers(project);
  return calls.filter((call) => call.toolName.startsWith(DESK_TOOL) && call.result?.details?.interview).map((call) => {
    const { outcome, reason } = call.result.details.interview;
    // The gate tool names a checkpoint; the record tool asks about the record it would change.
    const { checkpoint, uri } = call.args ?? {};
    const at = sealed.findIndex((record) => record.subject_uri === (checkpoint ? `project://checkpoints/${checkpoint}` : uri));
    const [record] = at < 0 ? [] : sealed.splice(at, 1);
    return {
      gate: checkpoint ?? uri ?? call.toolName,
      outcome: record?.outcome ?? reason ?? (outcome === 'cancelled' ? outcome : UNKNOWN),
      option: record?.selected_option ?? null,
      answered_by: record?.answered_by ?? null,
      rule: record?.script?.rule ?? null,
    };
  });
}

/**
 * What the desk refused the main agent: calls its hooks blocked, and errors of its own tools. The desk says so itself
 * when such an error only asks for a corrected call, and an interview that ended is a gate, not a refusal.
 */
function deskRefusals(calls) {
  return calls.flatMap((call) => {
    if (call.outcome === 'blocked' && call.rule.startsWith('extension:panwrite:')) return [{ tool: call.toolName, reason: call.blockReason }];
    if (call.outcome !== 'error' || !call.toolName.startsWith(DESK_TOOL) || call.result?.details?.interview) return [];
    const reason = (call.result?.content ?? []).map((block) => block.text ?? '').join('\n');
    return reason.includes('is not a refusal') ? [] : [{ tool: call.toolName, reason }];
  });
}

function measure(run, project) {
  const { end, frames } = run;
  const args = new Map(frames.filter((frame) => frame.type === 'tool_execution_start').map((frame) => [frame.toolCallId, frame.args]));
  // A step of a tool chain carries the rule that blocked it inside its result.
  const calls = frames.filter((frame) => frame.type === 'tool_execution_end').map((frame) => (
    { ...frame, args: args.get(frame.toolCallId), rule: frame.ruleId ?? frame.result?.details?.chainAdmission?.ruleId ?? '' }));
  // PanCode leaves `total` out beside other scopes when it could not add them up.
  const { total, main, side, children } = end?.usage ?? {};
  const facts = (total ?? (side || children ? undefined : main))?.facts;
  return {
    ...ending(run),
    gates: end ? gatesOf(calls, project) : UNKNOWN,
    scripted_answers: end ? (end.scriptedAnswers ?? []).filter((answer) => !answer.unused).map(({ question, answer, rule }) => ({ question, answer, rule })) : UNKNOWN,
    desk_refusals: end ? deskRefusals(calls) : UNKNOWN,
    loop_guard_blocks: end ? calls.filter((call) => call.outcome === 'blocked' && call.rule === 'guard.loop').length : UNKNOWN,
    tokens: { input: fact(facts?.usage?.input), cache_read: fact(facts?.usage?.cacheRead), output: fact(facts?.usage?.output) },
    cost: { usd: fact(facts?.pricing?.usd), priced_by: facts?.pricing?.pricedBy ?? UNKNOWN },
    wall_ms: end?.durationMs ?? UNKNOWN,
  };
}

function table(results) {
  const rows = [['ENTRY', 'EXIT', 'STATUS', 'GATES', 'REFUSED', 'LOOP', 'IN', 'CACHED', 'OUT', 'USD', 'WALL', 'VALIDATE']];
  for (const entry of results)
    rows.push([
      entry.label, entry.exit_code, entry.status,
      entry.gates === UNKNOWN ? UNKNOWN : entry.gates.map(({ gate, option, outcome }) => `${gate}: ${option ?? outcome}`).join('; ') || 'none',
      entry.desk_refusals === UNKNOWN ? UNKNOWN : entry.desk_refusals.length,
      entry.loop_guard_blocks, entry.tokens.input, entry.tokens.cache_read, entry.tokens.output, entry.cost.usd,
      entry.wall_ms === UNKNOWN ? UNKNOWN : `${Math.round(entry.wall_ms / 1000)}s`,
      entry.validate.text.split('\n')[0],
    ].map(String));
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  return rows.map((row) => row.map((cell, column) => cell.padEnd(widths[column])).join('  ').trimEnd()).join('\n');
}

function main() {
  const { values } = parseArgs({
    options: Object.fromEntries(['roster', 'out', 'prompt', 'answers', 'timeout', 'pancode'].map((name) => [name, { type: 'string' }])),
  });
  if (!values.roster || !values.out) throw new Error('--roster and --out are required');
  const timeout = Number(values.timeout ?? 1800);
  if (!Number.isInteger(timeout) || timeout < 1) throw new Error('--timeout takes a whole number of seconds');
  const roster = readRoster(values.roster);
  const answers = path.resolve(values.answers ?? path.join(__dirname, 'answers.yaml'));
  const command = values.pancode?.includes(path.sep) ? path.resolve(values.pancode) : (values.pancode ?? 'pancode');
  const out = path.resolve(values.out);
  if (fs.existsSync(out) && fs.readdirSync(out).length > 0) throw new Error(`${out} already holds files`);

  const results = [];
  for (const [index, { connection, model, thinking }] of roster.entries()) {
    const label = `${connection}/${model}${thinking ? `:${thinking}` : ''}`;
    const folder = path.join(out, `${String(index + 1).padStart(2, '0')}-${label.replace(/[^\w.-]/gu, '-')}`);
    const project = path.join(folder, 'project');
    fs.cpSync(path.join(__dirname, 'fixture'), project, { recursive: true });
    // Each entry has its own PanCode sessions and memory, so none learns from the one before it.
    const env = { ...process.env };
    for (const root of ['data', 'state', 'cache']) env[`PANCODE_${root.toUpperCase()}_DIR`] = path.join(folder, 'home', root);
    const route = ['--route', `main=${label}`];

    process.stderr.write(`${index + 1}/${roster.length} ${label}\n`);
    const run = pancode(command, ['--answers', answers, ...route, '--output-format', 'stream-json', '--timeout', String(timeout), '--',
      values.prompt ?? PROMPT], { cwd: project, env, stem: path.join(folder, 'run'), timeout });
    const probe = pancode(command, [...route, '--output-format', 'json', '--timeout', String(PROBE_TIMEOUT_S), '--', PROBE],
      { cwd: project, env, stem: path.join(folder, 'validate'), timeout: PROBE_TIMEOUT_S });
    results.push({ label, folder, ...measure(run, project), validate: { ...ending(probe), text: probe.end?.result.text || UNKNOWN } });
    fs.writeFileSync(path.join(out, 'results.json'), `${JSON.stringify(results, null, 2)}\n`);
  }
  process.stdout.write(`${table(results)}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error.message}\n${USAGE}\n`);
  process.exitCode = 2;
}
