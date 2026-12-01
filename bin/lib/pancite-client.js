'use strict';

// The PanCite companion client behind citation.fetch and bibliography.analyze-impact,
// never a separately executable tool.
const { spawn } = require('child_process');
const path = require('path');
const SCHEMA = 'pancite.panwrite/v1';
const MAX_BYTES = 2 * 1024 * 1024;
const PROVIDERS = Object.freeze({
  crossref: ['PANCITE_CONTACT_EMAIL'], datacite: [], europe_pmc: [], arxiv: [],
  semantic_scholar: ['SEMANTIC_SCHOLAR_API_KEY'], openalex: ['OPENALEX_API_KEY'],
  serpapi: ['SERPAPI_API_KEY'], scopus: ['SCOPUS_API_KEY', 'SCOPUS_INSTTOKEN'], wos: ['WOS_API_KEY']
});
const RUNTIME_ENV = ['PATH', 'PATHEXT', 'SYSTEMROOT', 'WINDIR', 'LANG', 'LC_ALL', 'TMPDIR', 'TEMP', 'TMP'];
// The impact operation's providers, in fallback order; PanCite defaults to both.
const IMPACT_PROVIDERS = Object.freeze(['semantic_scholar', 'openalex']);
const IMPACT_STATUSES = new Set(['matched', 'ambiguous', 'not_found', 'unavailable']);
const MAX_REQUEST_BYTES = 16 * 1024;

function timedOut() {
  return Object.assign(new Error('PanCite request timed out'), { code: 'PANWRITE_TIMEOUT' });
}

function refuseOffline() {
  if (process.env.PANWRITE_TOOL_OFFLINE === '1' || process.env.PANWRITE_TOOL_OFFLINE === 'true') {
    throw new Error('PanCite is unavailable in offline mode');
  }
}

function timeoutFrom(options, fallback) {
  const timeout = options.timeoutSeconds === undefined ? fallback : options.timeoutSeconds;
  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 600) throw new Error('PanCite timeout must be an integer between 1 and 600 seconds');
  return timeout;
}

function requestFor(query, options) {
  refuseOffline();
  if (typeof query !== 'string' || !query.trim() || query.length > 512) throw new Error('PanCite query must contain 1-512 characters');
  const limit = options.limit === undefined ? 10 : options.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 25) throw new Error('PanCite limit must be an integer between 1 and 25');
  const providers = options.providers || ['crossref', 'datacite', 'europe_pmc'];
  if (!Array.isArray(providers) || providers.length < 1 || providers.length > 9 ||
      providers.some((p) => typeof p !== 'string' || !Object.hasOwn(PROVIDERS, p))) {
    throw new Error('PanCite providers must be a nonempty list of supported provider IDs');
  }
  const timeout = timeoutFrom(options, 20);
  const request = { schema_version: SCHEMA, operation: 'search', query, limit, providers: [...new Set(providers)], timeout_seconds: timeout };
  if (options.year != null) {
    if (!/^\d{4}$/.test(String(options.year)) || Number(options.year) < 1000 || Number(options.year) > 2200) throw new Error('PanCite year must be between 1000 and 2200');
    request.year = Number(options.year);
  }
  if (options.intent && options.intent !== 'balanced') throw new Error('PanCite preserves provider ordering; use --intent=balanced');
  return request;
}

function parseBounded(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('PanCite returned malformed JSON'); }
  const stack = [[data, 0]];
  while (stack.length) {
    const [value, depth] = stack.pop();
    if (depth > 32) throw new Error('PanCite response nesting exceeds 32 levels');
    if (value && typeof value === 'object') for (const child of Object.values(value)) stack.push([child, depth + 1]);
  }
  return data;
}

function impactRequestFor(entries, options) {
  refuseOffline();
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 25) throw new Error('PanCite impact takes 1-25 entries');
  const keys = new Set();
  const cleaned = entries.map((entry) => {
    // PanCite 0.4.0 caps a key at 200 characters.
    if (!entry || typeof entry.key !== 'string' || !entry.key.trim() || entry.key.length > 200 || keys.has(entry.key)) {
      throw new Error('PanCite impact entries need unique keys of 1-200 characters');
    }
    keys.add(entry.key);
    if (typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 512) throw new Error(`PanCite impact entry ${entry.key} needs a title of 1-512 characters`);
    const out = { key: entry.key, title: entry.title };
    if (entry.doi != null) {
      if (typeof entry.doi !== 'string' || !/^10\.\S+\/\S+$/.test(entry.doi) || entry.doi.length > 256) throw new Error(`PanCite impact entry ${entry.key} has a malformed DOI`);
      out.doi = entry.doi;
    }
    if (entry.year != null) {
      const year = Number(entry.year);
      if (!Number.isInteger(year) || year < 1000 || year > 2200) throw new Error(`PanCite impact entry ${entry.key} has a year outside 1000-2200`);
      out.year = year;
    }
    return out;
  });
  const request = { schema_version: SCHEMA, operation: 'impact', entries: cleaned, timeout_seconds: timeoutFrom(options, 90) };
  if (options.providers !== undefined) {
    if (!Array.isArray(options.providers) || options.providers.length < 1 || options.providers.some((p) => !IMPACT_PROVIDERS.includes(p))) {
      throw new Error(`PanCite impact providers must be a nonempty subset of ${IMPACT_PROVIDERS.join(', ')}`);
    }
    request.providers = [...new Set(options.providers)];
  }
  if (impactRequestBytes(request) > MAX_REQUEST_BYTES) throw new Error('PanCite impact request exceeds 16 KiB; send fewer entries');
  return request;
}

// The bytes PanCite reads for a request: its JSON as written to the companion.
function impactRequestBytes(request) {
  return Buffer.byteLength(JSON.stringify(request));
}

function validateImpactResponse(text, keys) {
  const data = parseBounded(text);
  const seen = new Set();
  if (!data || data.schema_version !== SCHEMA || !Array.isArray(data.results) ||
      !data.metadata || data.metadata.backend !== 'pancite' || data.metadata.operation !== 'impact' ||
      !Array.isArray(data.metadata.errors) || data.metadata.returned !== data.results.length ||
      data.results.some((r) => {
        if (!r || typeof r.key !== 'string' || !keys.has(r.key) || seen.has(r.key) || !IMPACT_STATUSES.has(r.status)) return true;
        seen.add(r.key);
        return r.status === 'matched' && (!Number.isInteger(r.citation_count) || r.citation_count < 0 || typeof r.provider !== 'string');
      })) {
    throw new Error('PanCite returned an incompatible impact response; update both companions');
  }
  return data;
}

function validateResponse(text, limit) {
  const data = parseBounded(text);
  if (!data || data.schema_version !== SCHEMA || !Array.isArray(data.results) || data.results.length > limit ||
      !data.metadata || data.metadata.backend !== 'pancite' || !Array.isArray(data.metadata.errors) ||
      data.metadata.returned !== data.results.length ||
      data.results.some((p) => !p || p.verification !== 'candidate' || typeof p.title !== 'string' ||
        typeof p.bibtex !== 'string' || !p.pancite || !Array.isArray(p.pancite.sources) || !Array.isArray(p.pancite.metrics))) {
    throw new Error('PanCite returned an incompatible response; update both companions');
  }
  return data;
}

async function search(query, options = {}) {
  const request = requestFor(query, options);
  return exchange(request, request.providers, (text) => validateResponse(text, request.limit), options);
}

async function impact(entries, options = {}) {
  const request = impactRequestFor(entries, options);
  const keys = new Set(request.entries.map((entry) => entry.key));
  return exchange(request, request.providers || IMPACT_PROVIDERS, (text) => validateImpactResponse(text, keys), options);
}

async function exchange(request, providers, validate, options) {
  if (options.signal && options.signal.aborted) throw new Error('PanCite request cancelled');
  const command = process.env.PANWRITE_PANCITE_COMMAND || 'pancite-panwrite';
  if (command !== 'pancite-panwrite' && !path.isAbsolute(command)) {
    throw new Error('PANWRITE_PANCITE_COMMAND must name an absolute installed executable');
  }
  const allowed = [...RUNTIME_ENV, ...providers.flatMap((p) => PROVIDERS[p])];
  const env = Object.fromEntries(allowed.filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]]));
  return new Promise((resolve, reject) => {
    // No shell, command arguments, URL or executable can arrive from source data.
    const child = spawn(command, [], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let settled = false, bytes = 0;
    const chunks = [];
    const stop = () => { if (child.exitCode === null) child.kill('SIGTERM'); };
    const onExit = () => stop();
    const onSignal = () => { stop(); process.exit(130); };
    const finish = (error, data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      process.removeListener('exit', onExit);
      process.removeListener('SIGTERM', onSignal);
      process.removeListener('SIGINT', onSignal);
      if (options.signal) options.signal.removeEventListener('abort', cancel);
      if (error) {
        stop();
        // The Python bridge cancels MCP and closes the SDK-owned server group.
        const kill = setTimeout(() => child.kill('SIGKILL'), 7000);
        kill.unref();
        child.once('close', () => clearTimeout(kill));
        reject(error);
      } else resolve(data);
    };
    const cancel = () => finish(new Error('PanCite request cancelled'));
    const timer = setTimeout(() => finish(timedOut()), request.timeout_seconds * 1000);
    process.once('exit', onExit);
    process.once('SIGTERM', onSignal);
    process.once('SIGINT', onSignal);
    if (options.signal) options.signal.addEventListener('abort', cancel, { once: true });
    child.on('error', () => finish(new Error('PanCite companion unavailable; install pancite separately and run pancite-panwrite --check')));
    child.stdin.on('error', () => finish(new Error('PanCite companion closed its input')));
    child.stdout.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BYTES) return finish(new Error('PanCite response exceeds 2 MiB'));
      if (!settled) chunks.push(chunk);
    });
    // Drain, but never relay child stderr (it may contain sensitive diagnostics).
    child.stderr.on('data', () => {});
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0) return finish(code === 124 ? timedOut() : new Error('PanCite companion failed; run pancite-panwrite --check'));
      try { finish(null, validate(Buffer.concat(chunks).toString('utf8'))); }
      catch (error) { finish(error); }
    });
    child.stdin.end(JSON.stringify(request));
  });
}

module.exports = { search, impact, requestFor, impactRequestFor, impactRequestBytes, validateResponse, validateImpactResponse, MAX_IMPACT_ENTRIES: 25, MAX_REQUEST_BYTES };
