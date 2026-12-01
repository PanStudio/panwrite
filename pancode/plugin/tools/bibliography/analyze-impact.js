const fs = require('fs');
const pancite = require('../support/pancite-client.js');
const ranker = require('../citation/rank.js');
const bibIndex = require('./index.js');

/**
 * Impact Analyzer
 *
 * Reads a BibTeX file, asks PanCite for each entry's observed citation count
 * (`impact`, up to 25 entries per request), and buckets the matched entries
 * as seminal, rising or outdated. Only a `matched` result is counted: an
 * ambiguous match belongs to a candidate rather than the cited work, and a
 * provider failure is reported, never read as zero citations. PanCite ranks
 * nothing; velocity and the buckets are computed here.
 */

// A batch holds at most PanCite's 25 entries and stays under the 16 KiB PanCite
// reads, measured on the request as it is written, with the widest timeout and
// the providers it will carry.
function batches(entries, providers) {
  const envelope = (batch) => ({ schema_version: 'pancite.panwrite/v1', operation: 'impact', entries: batch, timeout_seconds: 600, ...(providers ? { providers } : {}) });
  const out = [];
  let batch = [];
  for (const entry of entries) {
    const candidate = [...batch, entry];
    if (batch.length > 0 && (candidate.length > pancite.MAX_IMPACT_ENTRIES ||
        pancite.impactRequestBytes(envelope(candidate)) > pancite.MAX_REQUEST_BYTES)) {
      out.push(batch);
      batch = [entry];
    } else {
      batch = candidate;
    }
  }
  if (batch.length > 0) out.push(batch);
  return out;
}

function doiOf(entry) {
  const raw = /\bdoi\s*=\s*[{"']\s*([^}"']+?)\s*[}"']/i.exec(entry.fullText || '')?.[1];
  if (typeof raw !== 'string') return undefined;
  const doi = raw.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:/i, '');
  return /^10\.\S+\/\S+$/.test(doi) ? doi : undefined;
}

function yearOf(entry) {
  const year = Number.parseInt(entry.year, 10);
  return Number.isInteger(year) && year >= 1000 && year <= 2200 ? year : undefined;
}

async function analyze(filePath, options = {}) {
  const referenceDate = options.referenceDate === undefined ? new Date() : options.referenceDate;
  if (!(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime())) {
    throw new TypeError('referenceDate must be a valid Date');
  }
  // Called after every batch with (completed, total) so a caller can report
  // progress; the analysis itself never writes to stdout or stderr.
  const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
  const deadline = Number.isInteger(options.timeoutSeconds) ? Date.now() + options.timeoutSeconds * 1000 : null;

  const entries = bibIndex.parseEntries(fs.readFileSync(filePath, 'utf8'))
    .filter((entry) => entry && typeof entry.key === 'string' && entry.key.trim());
  const results = {
    seminal: [],   // > 1000 citations
    rising: [],    // > 10 citations a month, < 1000 total
    outdated: [],  // > 15 years old, < 50 citations
    unknown: [],   // matched but in no bucket, or not counted
    errors: []     // PanCite provider issues, as reported
  };

  const seen = new Set();
  const queued = [];
  for (const entry of entries) {
    const title = typeof entry.title === 'string' && entry.title !== 'Unknown Title' ? entry.title.trim() : '';
    if (seen.has(entry.key)) {
      results.unknown.push({ key: entry.key, title, status: 'skipped', error: 'duplicate citation key' });
    } else if (entry.key.length > 200) {
      results.unknown.push({ key: entry.key, title, status: 'skipped', error: 'citation key longer than the 200 characters PanCite accepts' });
    } else if (!title) {
      results.unknown.push({ key: entry.key, title, status: 'skipped', error: 'no title to look up' });
    } else {
      const lookup = { key: entry.key, title: title.slice(0, 512) };
      const doi = doiOf(entry);
      const year = yearOf(entry);
      if (doi) lookup.doi = doi;
      if (year) lookup.year = year;
      queued.push(lookup);
    }
    seen.add(entry.key);
  }

  const currentYear = referenceDate.getUTCFullYear();
  let done = 0;
  for (const batch of batches(queued, options.providers)) {
    const request = {};
    if (deadline !== null) request.timeoutSeconds = Math.max(1, Math.min(600, Math.floor((deadline - Date.now()) / 1000)));
    if (options.providers) request.providers = options.providers;
    let response;
    try {
      response = await pancite.impact(batch, request);
    } catch (error) {
      for (const entry of batch) results.unknown.push({ key: entry.key, title: entry.title, status: 'unavailable', error: error.message });
      done += batch.length;
      onProgress(done, queued.length);
      continue;
    }
    results.errors.push(...response.metadata.errors);
    const byKey = new Map(response.results.map((result) => [result.key, result]));
    for (const entry of batch) {
      const result = byKey.get(entry.key);
      if (!result || result.status !== 'matched') {
        results.unknown.push({ key: entry.key, title: entry.title, status: result ? result.status : 'not_found' });
        continue;
      }
      const year = Number.isInteger(result.year) ? result.year : entry.year;
      const velocity = ranker.calculateVelocity(result.citation_count, year, referenceDate);
      const age = currentYear - (year || currentYear);
      const enriched = {
        key: entry.key,
        title: result.title || entry.title,
        year,
        citations: result.citation_count,
        velocity: velocity.toFixed(1),
        provider: result.provider,
        identifier: result.identifier,
        observed_at: result.observed_at
      };
      if (result.citation_count > 1000) results.seminal.push(enriched);
      else if (velocity > 10) results.rising.push(enriched);
      else if (age > 15 && result.citation_count < 50) results.outdated.push({ ...enriched, concern: `${age} years old, low citations` });
      else results.unknown.push({ ...enriched, status: 'matched' });
    }
    done += batch.length;
    onProgress(done, queued.length);
  }

  results.seminal.sort((a, b) => b.citations - a.citations);
  results.rising.sort((a, b) => b.velocity - a.velocity);
  return results;
}

module.exports = { analyze };
