'use strict';

// citation.fetch: scholarly search through the separately installed PanCite
// companion, which reaches Crossref, DataCite, Europe PMC and the other
// providers it supports. PanWrite carries no provider client of its own.
const pancite = require('../support/pancite-client.js');

async function search(query, options = {}) {
  const backend = options.backend || 'pancite';
  if (backend === 'legacy') {
    throw new Error('the legacy citation backend was removed; install PanCite and use --backend=pancite');
  }
  if (backend !== 'pancite') throw new Error('Unknown citation backend');
  return pancite.search(query, options);
}

module.exports = { search };
