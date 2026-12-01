'use strict';
// bib-impact against PanCite's `impact` contract (pancite.panwrite/v1), with the
// companion replaced by a fixture so no network or installed PanCite is needed.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const pancite = require('../../bin/lib/pancite-client');
const analyzer = require('../../bin/lib/analyze-impact');

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'pancite-impact-response.json'), 'utf8'));
const originalImpact = pancite.impact;

function respond(entries) {
  const results = fixture.results.filter((result) => entries.some((entry) => entry.key === result.key));
  const keys = new Set(results.map((result) => result.key));
  return {
    schema_version: fixture.schema_version,
    results,
    metadata: { ...fixture.metadata, returned: results.length, errors: fixture.metadata.errors.filter((error) => keys.has(error.key)) }
  };
}

async function main() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'panwrite-analyze-impact-'));
  const bib = path.join(root, 'refs.bib');
  fs.writeFileSync(bib, [
    '@article{lecun2015, title={Deep learning}, year={2015}, doi={https://doi.org/10.1038/nature14539}}',
    '@article{rising2024, title={Rising Star}, year={2024}}',
    '@article{old2005, title={Old Paper}, year={2005}}',
    '@article{candidate2019, title={Candidate Paper}, year={2019}}',
    '@misc{missing2001, title={Missing Paper}, year={2001}}',
    '@misc{limited2020, title={Limited Paper}, year={2020}}',
    '@misc{untitled, year={2020}}',
    '@misc{old2005, title={Duplicate Key}, year={2006}}'
  ].join('\n'));
  const referenceDate = new Date('2026-01-01T00:30:00Z');
  const calls = [];
  try {
    pancite.impact = async (entries, options) => { calls.push({ entries, options }); return respond(entries); };
    const result = await analyzer.analyze(bib, { referenceDate, timeoutSeconds: 60 });

    assert.strictEqual(calls.length, 1, 'six lookups fit in one request');
    const sent = calls[0].entries;
    assert.deepStrictEqual(sent.map((entry) => entry.key), ['lecun2015', 'rising2024', 'old2005', 'candidate2019', 'missing2001', 'limited2020']);
    assert.strictEqual(sent[0].doi, '10.1038/nature14539', 'a DOI URL is sent as a bare DOI, the identity PanCite matches on');
    assert.strictEqual(sent[1].doi, undefined);
    assert.strictEqual(sent[0].year, 2015);
    assert.ok(calls[0].options.timeoutSeconds >= 1 && calls[0].options.timeoutSeconds <= 60, 'each request stays inside the command wall clock');

    assert.deepStrictEqual(result.seminal.map((entry) => entry.key), ['lecun2015']);
    assert.strictEqual(result.seminal[0].citations, 5000);
    assert.strictEqual(result.seminal[0].provider, 'semantic_scholar');
    assert.strictEqual(result.seminal[0].identifier, 'doi:10.1038/nature14539');
    assert.deepStrictEqual(result.rising.map((entry) => entry.key), ['rising2024']);
    assert.deepStrictEqual(result.outdated.map((entry) => entry.key), ['old2005']);
    assert.match(result.outdated[0].concern, /^21 years old, low citations$/);

    const unknown = Object.fromEntries(result.unknown.map((entry) => [entry.key + (entry.error ? `:${entry.error}` : ''), entry]));
    // An ambiguous match is a candidate's count, never the cited work's.
    assert.strictEqual(unknown.candidate2019.status, 'ambiguous');
    assert.strictEqual(unknown.candidate2019.citations, undefined, 'an ambiguous count is not reported as the entry count');
    assert.strictEqual(unknown.missing2001.status, 'not_found');
    // A provider failure is unavailable, never zero citations.
    assert.strictEqual(unknown.limited2020.status, 'unavailable');
    assert.strictEqual(unknown.limited2020.citations, undefined);
    assert.strictEqual(unknown['untitled:no title to look up'].status, 'skipped');
    assert.strictEqual(unknown['old2005:duplicate citation key'].status, 'skipped');
    assert.deepStrictEqual(result.errors.map((error) => [error.key, error.code, error.retry_after]), [['limited2020', 'rate_limited', 2]]);

    // Batches of 25, the contract's maximum.
    const many = path.join(root, 'many.bib');
    fs.writeFileSync(many, Array.from({ length: 30 }, (_, i) => `@misc{k${i}, title={Paper ${i}}, year={2020}}`).join('\n'));
    calls.length = 0;
    const progress = [];
    pancite.impact = async (entries, options) => {
      calls.push({ entries, options });
      return { schema_version: 'pancite.panwrite/v1', results: entries.map((entry) => ({ key: entry.key, status: 'not_found' })), metadata: { backend: 'pancite', operation: 'impact', returned: entries.length, errors: [] } };
    };
    const batched = await analyzer.analyze(many, { referenceDate, onProgress: (done, total) => progress.push([done, total]) });
    assert.deepStrictEqual(calls.map((call) => call.entries.length), [25, 5]);
    assert.deepStrictEqual(progress, [[25, 30], [30, 30]]);
    assert.strictEqual(calls[0].options.timeoutSeconds, undefined, 'without a wall clock PanCite keeps its own default');
    assert.strictEqual(batched.unknown.length, 30);

    // Wide entries split under the 16 KiB PanCite reads, not only at 25 entries.
    const wide = path.join(root, 'wide.bib');
    fs.writeFileSync(wide, Array.from({ length: 25 }, (_, i) => `@misc{${`w${i}`.padEnd(200, 'x')}, title={${'T'.repeat(512)}}, year={2020}, doi={10.1000/${'d'.repeat(200)}}}`).join('\n')
      + `\n@misc{${'z'.repeat(201)}, title={Key Too Long}, year={2020}}`);
    calls.length = 0;
    pancite.impact = async (entries, options) => {
      calls.push({ entries, options });
      return { schema_version: 'pancite.panwrite/v1', results: entries.map((entry) => ({ key: entry.key, status: 'not_found' })), metadata: { backend: 'pancite', operation: 'impact', returned: entries.length, errors: [] } };
    };
    const split = await analyzer.analyze(wide, { referenceDate, timeoutSeconds: 600 });
    assert.ok(calls.length > 1, 'a 25-entry batch over 16 KiB is split');
    assert.strictEqual(calls.reduce((total, call) => total + call.entries.length, 0), 25, 'splitting drops no entry');
    for (const call of calls) {
      const request = { schema_version: 'pancite.panwrite/v1', operation: 'impact', entries: call.entries, timeout_seconds: 600 };
      assert.ok(pancite.impactRequestBytes(request) <= pancite.MAX_REQUEST_BYTES, 'every request PanCite reads stays under 16 KiB');
    }
    assert.ok(split.unknown.some((entry) => entry.status === 'skipped' && /200 characters/.test(entry.error)), 'a key PanCite would refuse is reported, not sent');

    // A companion failure marks the batch unavailable instead of failing the analysis.
    pancite.impact = async () => { throw new Error('PanCite companion unavailable; install pancite separately and run pancite-panwrite --check'); };
    const failed = await analyzer.analyze(bib, { referenceDate });
    assert.strictEqual(failed.seminal.length, 0);
    assert.ok(failed.unknown.filter((entry) => entry.status === 'unavailable').every((entry) => /companion unavailable/.test(entry.error)));
    assert.strictEqual(failed.unknown.filter((entry) => entry.status === 'unavailable').length, 6);

    await assert.rejects(() => analyzer.analyze(bib, { referenceDate: null }), /referenceDate must be a valid Date/, 'invalid explicit clocks must fail closed');
    console.log('✔ analyze-impact counts only PanCite matches, batches by 25 entries and 16 KiB, and reports every other status');
  } finally {
    pancite.impact = originalImpact;
    fs.rmSync(root, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
