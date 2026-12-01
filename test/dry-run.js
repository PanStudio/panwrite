/**
 * Portable workflow dry-run contracts.
 *
 * The v0.6 protocol delegates semantic roles and lets each active host choose
 * concrete models. These checks exercise that contract on the PanCode prompts
 * and agents instead of the model tables and Markdown control files of v0.5.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ACTION_DIR = path.join(ROOT, 'protocol', 'actions');
const ROLE_DIR = path.join(ROOT, 'protocol', 'roles');
const PROMPT_DIR = path.join(ROOT, 'pancode', 'plugin', 'dev.pancode', 'prompts', 'panwrite');
const AGENT_DIR = path.join(ROOT, 'pancode', 'plugin', 'dev.pancode', 'agents');
const UNAVAILABLE_MARKER = 'PANWRITE_ACTION_UNAVAILABLE';

const COLORS = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  reset: '\x1b[0m'
};

let passed = 0;
let failed = 0;

function pass(message) {
  console.log(`${COLORS.green}✓${COLORS.reset} ${message}`);
  passed += 1;
}

function fail(message) {
  console.log(`${COLORS.red}✗${COLORS.reset} ${message}`);
  failed += 1;
}

function check(condition, message) {
  if (condition) pass(message);
  else fail(message);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function section(title) {
  console.log(`\n${COLORS.cyan}--- ${title} ---${COLORS.reset}`);
}

const actions = fs.readdirSync(ACTION_DIR)
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map((name) => readJson(path.join(ACTION_DIR, name)));
const pancodeAvailability = new Map(
  readJson(path.join(ROOT, 'pancode', 'plugin', 'compatibility', 'action-availability.json'))
    .actions.map((entry) => [entry.id, entry.status])
);

console.log('=== Portable Workflow Dry-Run Tests ===');

section('Canonical action and role resolution');
const catalog = readJson(path.join(ROOT, 'protocol', 'catalog.json'));
check(actions.length === catalog.actions.length, `loaded all ${catalog.actions.length} canonical actions (${actions.length})`);

const delegatedRoles = new Set();
for (const action of actions) {
  for (const delegation of action.delegation || []) delegatedRoles.add(delegation.role);
}

for (const role of [...delegatedRoles].sort()) {
  check(fs.existsSync(path.join(ROLE_DIR, `${role}.md`)), `canonical role exists: ${role}`);
  check(fs.existsSync(path.join(AGENT_DIR, `panwrite-${role}.md`)), `PanCode projects native agent: ${role}`);
}
const roleFiles = fs.readdirSync(ROLE_DIR).filter((file) => file.endsWith('.md'));
check(delegatedRoles.size === roleFiles.length, `resolved all ${roleFiles.length} semantic roles (${delegatedRoles.size})`);

section('Canonical-to-PanCode prompt projection');
for (const action of actions) {
  const file = path.join(PROMPT_DIR, `${action.id}.md`);
  if (!fs.existsSync(file)) {
    fail(`PanCode prompt exists: ${action.alias}`);
    continue;
  }

  const source = fs.readFileSync(file, 'utf8');
  const needsDelegation = (action.delegation || []).length > 0;
  const displayOnly = /^display-only: true$/m.test(source);
  const available = pancodeAvailability.get(action.id) === 'available' && !source.includes(UNAVAILABLE_MARKER);
  const hasDispatch = /^\s*- dispatch\s*$/m.test(source);
  const actionBinding = `actions/${action.id}.json`;

  check(source.includes(`from protocol/actions/${action.id}`), `${action.alias} retains canonical provenance`);
  if (displayOnly && available) {
    check(!source.includes('$ARGUMENTS'), `${action.alias} is a display-only card`);
    continue;
  }
  check(
    available ? source.includes(actionBinding) : source.includes(UNAVAILABLE_MARKER) && !source.includes(actionBinding),
    available ? `${action.alias} binds its exact action contract` : `${action.alias} fails closed without an action binding`
  );
  check(
    available ? source.includes('$ARGUMENTS') : !source.includes('$ARGUMENTS'),
    available ? `${action.alias} forwards invocation input` : `${action.alias} refuses invocation input`
  );
  check(!hasDispatch || (available && needsDelegation), `${action.alias} grants dispatch only when it delegates`);
  check(!/\b(?:opus|sonnet|haiku|gpt-[0-9]|gemini-[0-9])\b/i.test(source), `${action.alias} leaves model choice to PanCode`);
}

section('Portable execution-plan simulation');
const scenario = readJson(path.join(ACTION_DIR, 'plan-section.json'));
const projected = fs.readFileSync(path.join(PROMPT_DIR, 'plan-section.md'), 'utf8');
const simulatedReads = new Set(scenario.reads);
const simulatedWrites = new Map(scenario.produces.map((entry) => [entry.uri, entry.mode]));
const simulatedRoles = scenario.delegation.map((entry) => `${entry.role}:${entry.mode}`);

console.log(`${COLORS.dim}  /panwrite:plan-section dry-run, no mutation performed${COLORS.reset}`);
check(simulatedReads.has('project://manifest'), 'would resolve the portable project manifest');
check(simulatedReads.has('project://sections/{section}/context'), 'would resolve linked author context');
check(simulatedReads.has('project://sources/{source}'), 'would load source provenance');
check(simulatedWrites.get('project://sections/{section}/plans/{plan}') === 'create', 'would create an immutable section plan');
check(simulatedWrites.get('project://sections/{section}') === 'update', 'would update the existing section record');
check(simulatedRoles.includes('section-planner:required'), 'would require the section-planner role');
check(simulatedRoles.includes('plan-checker:required'), 'would require an independent plan-checker pass');
check(projected.includes('Use `extension_panwrite__record` for each declared JSON record write'), 'would write records only through the validating desk tool');
check(projected.includes('Do not initialize a repository'), 'would prohibit incidental VCS effects');
check(projected.includes('on approval'), 'would cross the declared user gate before mutation');

section('Invocation and command shape');
{
  const availability = new Map(readJson(path.join(ROOT, 'pancode', 'plugin', 'compatibility', 'action-availability.json')).actions.map((entry) => [entry.id, entry.status]));
  const files = actions.map((action) => ({ action, file: path.join(PROMPT_DIR, `${action.id}.md`) }));
  const allExist = files.every((entry) => fs.existsSync(entry.file));
  check(allExist, `pancode exposes all ${actions.length} stable commands`);
  check(allExist && files.every(({ action, file }) => {
    const source = fs.readFileSync(file, 'utf8');
    // A display-only prompt is rendered to the operator and takes no arguments.
    if (/^display-only: true$/m.test(source)) return !source.includes('$ARGUMENTS') && (availability.get(action.id) === 'available' || source.includes(UNAVAILABLE_MARKER));
    return availability.get(action.id) === 'available'
      ? source.includes('$ARGUMENTS') && !source.includes(UNAVAILABLE_MARKER)
      : !source.includes('$ARGUMENTS') && source.includes(UNAVAILABLE_MARKER);
  }), 'pancode forwards arguments only to executable commands and refuses blocked routes');
}

section('Legacy assumptions are absent from generated commands');
const generated = actions
  .map((action) => fs.readFileSync(path.join(PROMPT_DIR, `${action.id}.md`), 'utf8'))
  .join('\n');
check(!generated.includes('~/.config/pancode'), 'commands do not hard-code a PanCode home path');
check(!generated.includes('STATE.md'), 'commands do not use legacy Markdown state');
check(!generated.includes('PROJECT.md'), 'commands do not use legacy Markdown project control state');
check(!generated.includes('ROADMAP.md'), 'commands do not use legacy Markdown roadmap control state');

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
