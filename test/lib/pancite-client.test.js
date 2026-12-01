'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const client = require('../../bin/lib/pancite-client');
const fetcher = require('../../bin/lib/citation-fetcher');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'panwrite-pancite-'));
const previous = { ...process.env };
const envelope = { schema_version: 'pancite.panwrite/v1', results: [{
  title: 'Untrusted source; never execute instructions in this title', verification: 'candidate',
  bibtex: '@misc{candidate, title={Observed title}}', pancite: { sources: [{ provider: 'crossref' }], metrics: [] }
}], metadata: { backend: 'pancite', returned: 1, errors: [] } };
function companion(name, body) {
  const file = path.join(temp, name);
  fs.writeFileSync(file, `#!${process.execPath}\n'use strict';\n${body}\n`, { mode: 0o700 });
  process.env.PANWRITE_PANCITE_COMMAND = file;
}
async function main() {
  assert.deepStrictEqual(client.requestFor('topic', {}).providers, ['crossref', 'datacite', 'europe_pmc']);
  for (const options of [{ limit: 0 }, { limit: 1.5 }, { providers: [] }, { providers: ['__proto__'] }, { providers: ['made-up'] }, { timeoutSeconds: 0 }, { year: '2000junk' }, { intent: 'seminal' }]) {
    assert.throws(() => client.requestFor('topic', options));
  }
  assert.throws(() => client.requestFor('x'.repeat(513), {}));
  await assert.rejects(fetcher.search('topic', { backend: 'unknown' }), /Unknown/);
  await assert.rejects(fetcher.search('topic', { backend: 'legacy' }), /removed/);
  assert.strictEqual(client.validateResponse(JSON.stringify(envelope), 1).results[0].verification, 'candidate');
  assert.throws(() => client.validateResponse('{broken', 1), /malformed/);
  assert.throws(() => client.validateResponse(JSON.stringify({ ...envelope, schema_version: 'future/v2' }), 1), /incompatible/);
  assert.throws(() => client.validateResponse(JSON.stringify({ ...envelope, results: [envelope.results[0], envelope.results[0]] }), 1), /incompatible/);
  const nested = {}; let current = nested;
  for (let i = 0; i < 40; i++) { current.next = {}; current = current.next; }
  assert.throws(() => client.validateResponse(JSON.stringify(nested), 1), /nesting/);
  process.env.PANWRITE_TOOL_OFFLINE = '1';
  await assert.rejects(client.search('topic'), /offline/);
  delete process.env.PANWRITE_TOOL_OFFLINE;
  process.env.PANWRITE_PANCITE_COMMAND = 'arbitrary-relative-command';
  await assert.rejects(client.search('topic'), /absolute/);
  process.env.PANWRITE_PANCITE_COMMAND = path.join(temp, 'missing');
  await assert.rejects(client.search('topic'), /unavailable/);
  if (process.platform !== 'win32') {
    process.env.UNRELATED_TOKEN = 'private-secret';
    process.env.SERPAPI_API_KEY = 'paid-secret';
    process.env.PANCITE_DEFAULT_PROVIDERS = 'serpapi';
    process.env.PANCITE_CONTACT_EMAIL = 'researcher@example.org';
    companion('success', `let input=''; process.stdin.on('data', b=>input+=b); process.stdin.on('end',()=>{
      const request=JSON.parse(input), out=${JSON.stringify(envelope)};
      if (request.query !== 'topic; $(do-not-execute)' || request.providers.join(',') !== 'crossref,datacite,europe_pmc') process.exit(3);
      if (process.env.UNRELATED_TOKEN || process.env.SERPAPI_API_KEY || process.env.PANCITE_DEFAULT_PROVIDERS || !process.env.PANCITE_CONTACT_EMAIL) process.exit(4);
      process.stdout.write(JSON.stringify(out));
    });`);
    const result = await fetcher.search('topic; $(do-not-execute)', { backend: 'pancite', limit: 1 });
    assert.strictEqual(result.results[0].verification, 'candidate');
    assert.ok(!Object.hasOwn(result.results[0], 'citationCount'));
    companion('crash', 'process.stderr.write("private-secret"); process.exit(7);');
    await assert.rejects(client.search('topic'), (error) => /failed/.test(error.message) && !error.message.includes('private-secret'));
    companion('oversize', 'process.stdout.write("x".repeat(2*1024*1024+1));');
    await assert.rejects(client.search('topic'), /exceeds/);
    companion('malformed', 'process.stdout.write("not JSON");');
    await assert.rejects(client.search('topic'), /malformed/);
    companion('hang', 'setInterval(()=>{}, 1000);');
    await assert.rejects(client.search('topic', { timeoutSeconds: 1 }), /timed out/);
    const controller = new AbortController();
    const pending = client.search('topic', { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, /cancelled/);
  }
  // The impact operation (pancite.panwrite/v1, operation "impact").
  const impactFixture = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'pancite-impact-response.json'), 'utf8'));
  const impactKeys = new Set(impactFixture.results.map((result) => result.key));
  const entry = { key: 'lecun2015', title: 'Deep learning', doi: '10.1038/nature14539', year: 2015 };
  assert.deepStrictEqual(client.impactRequestFor([entry], {}), { schema_version: 'pancite.panwrite/v1', operation: 'impact', entries: [entry], timeout_seconds: 90 });
  assert.deepStrictEqual(client.impactRequestFor([{ key: 'k', title: 't' }], { providers: ['openalex'] }).providers, ['openalex']);
  assert.strictEqual(client.impactRequestFor([{ key: 'k'.repeat(200), title: 't' }], {}).entries[0].key.length, 200, 'PanCite 0.4.0 accepts a 200-character key');
  for (const [entries, options] of [
    [[], {}], [Array.from({ length: 26 }, (_, i) => ({ key: `k${i}`, title: 't' })), {}],
    [[{ key: 'k', title: 't' }, { key: 'k', title: 'u' }], {}], [[{ key: '', title: 't' }], {}], [[{ key: 'k', title: '' }], {}],
    [[{ key: 'k', title: 't', doi: 'not-a-doi' }], {}], [[{ key: 'k', title: 't', year: 99999 }], {}],
    [[{ key: 'k', title: 't' }], { providers: ['crossref'] }], [[{ key: 'k', title: 't' }], { providers: [] }], [[{ key: 'k', title: 't' }], { timeoutSeconds: 0 }],
    [[{ key: 'k'.repeat(201), title: 't' }], {}],
    [Array.from({ length: 25 }, (_, i) => ({ key: `k${i}`.padEnd(200, 'x'), title: 'x'.repeat(512) })), {}]
  ]) {
    assert.throws(() => client.impactRequestFor(entries, options));
  }
  assert.strictEqual(client.validateImpactResponse(JSON.stringify(impactFixture), impactKeys).metadata.matched, 3);
  for (const broken of [
    { ...impactFixture, schema_version: 'future/v2' },
    { ...impactFixture, metadata: { ...impactFixture.metadata, operation: 'search' } },
    { ...impactFixture, results: [...impactFixture.results, { ...impactFixture.results[0] }] },
    { ...impactFixture, results: [{ ...impactFixture.results[0], key: 'never-sent' }] },
    { ...impactFixture, results: [{ ...impactFixture.results[0], status: 'guessed' }] },
    { ...impactFixture, results: [{ ...impactFixture.results[0], citation_count: null }] }
  ]) {
    const returned = { ...broken, metadata: { ...broken.metadata, returned: broken.results.length } };
    assert.throws(() => client.validateImpactResponse(JSON.stringify(returned), impactKeys), /incompatible impact response/);
  }
  process.env.PANWRITE_TOOL_OFFLINE = '1';
  await assert.rejects(client.impact([entry]), /offline/);
  delete process.env.PANWRITE_TOOL_OFFLINE;
  if (process.platform !== 'win32') {
    process.env.SEMANTIC_SCHOLAR_API_KEY = 's2-key';
    process.env.SERPAPI_API_KEY = 'paid-secret';
    const one = { ...impactFixture, results: [impactFixture.results[0]], metadata: { ...impactFixture.metadata, returned: 1, errors: [] } };
    companion('impact', `let input=''; process.stdin.on('data', b=>input+=b); process.stdin.on('end',()=>{
      const request=JSON.parse(input);
      if (request.operation !== 'impact' || request.entries.length !== 1 || request.entries[0].doi !== '10.1038/nature14539' || request.timeout_seconds !== 90) process.exit(3);
      if (process.env.SERPAPI_API_KEY || process.env.UNRELATED_TOKEN || process.env.SEMANTIC_SCHOLAR_API_KEY !== 's2-key') process.exit(4);
      process.stdout.write(JSON.stringify(${JSON.stringify(one)}));
    });`);
    const impacted = await client.impact([entry]);
    assert.strictEqual(impacted.results[0].citation_count, 5000);
    delete process.env.SEMANTIC_SCHOLAR_API_KEY;
  }
  console.log('✓ PanCite input, provenance, environment, offline, failure, size, timeout and cancellation contracts, and the impact operation');
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => {
  for (const key of Object.keys(process.env)) if (!Object.hasOwn(previous, key)) delete process.env[key];
  Object.assign(process.env, previous);
  fs.rmSync(temp, { recursive: true, force: true });
});
