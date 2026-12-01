/**
 * PanWrite v0.6 structural feature tests.
 *
 * Runtime behavior, installer races, schemas, and deterministic generation are
 * covered by focused suites. This file protects the product-level feature set
 * presented to users across all supported agent hosts.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const packageJson = require(path.join(ROOT, 'package.json'));

const COLORS = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m'
};

let passed = 0;
let failed = 0;

function check(condition, message) {
  const color = condition ? COLORS.green : COLORS.red;
  const marker = condition ? '✓' : '✗';
  console.log(`${color}${marker}${COLORS.reset} ${message}`);
  if (condition) passed += 1;
  else failed += 1;
}

function section(title) {
  console.log(`\n${COLORS.cyan}--- ${title} ---${COLORS.reset}`);
}

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
}

function json(relativePath) {
  return JSON.parse(read(relativePath));
}

function filesAt(relativePath, suffix) {
  const dir = path.join(ROOT, relativePath);
  return fs.readdirSync(dir).filter((name) => !suffix || name.endsWith(suffix));
}

function recursiveCount(relativePath, basename) {
  const root = path.join(ROOT, relativePath);
  let count = 0;
  const visit = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (!basename || entry.name === basename) count += 1;
    }
  };
  visit(root);
  return count;
}

console.log(`=== Feature Tests for PanWrite ${packageJson.version} ===`);

section('Package hygiene');
check(!fs.existsSync(path.join(ROOT, 'vendors')), 'no per-host envelopes remain; PanCode is the one host');
check(
  !Object.hasOwn(packageJson.peerDependencies || {}, '@marp-team/marp-cli'),
  'package has no obsolete Marp peer dependency'
);

section('Canonical protocol');
const catalog = json('protocol/catalog.json');
const tools = json('protocol/tools.json');
check(catalog.schema === 'panwrite.catalog/v1', 'catalog is explicitly versioned');
// Counts derive from the catalog's own declaration and cross-check the
// protocol tree; the literal lock lives in test/protocol-catalog.test.js.
check(catalog.actions.length === catalog.counts.actions, `catalog exposes its declared ${catalog.counts.actions} stable actions`);
check(catalog.skills.length === catalog.counts.skills, `catalog exposes its declared ${catalog.counts.skills} Agent Skills`);
check(catalog.operations.actions.length === catalog.counts.operations, `catalog exposes its declared ${catalog.counts.operations} lifecycle operations`);
check(tools.tools.every((tool) => fs.existsSync(path.join(ROOT, 'bin', 'lib', `${tool.legacyName}.js`))), 'every declared portable tool has an implementation');
check(filesAt('protocol/actions', '.json').length === catalog.actions.length, 'every action has a machine-readable contract');
check(filesAt('protocol/workflows', '.md').length === catalog.actions.length, 'every action has a canonical workflow');
const delegatedRoleIds = new Set(catalog.actions.flatMap((entry) => json(`protocol/actions/${entry.id}.json`).delegation.map((item) => item.role)));
check(filesAt('protocol/roles', '.md').length === delegatedRoleIds.size, `protocol defines exactly the ${delegatedRoleIds.size} roles that actions delegate to`);
check(recursiveCount('protocol/skills', 'SKILL.md') === catalog.skills.length, `protocol contains the ${catalog.skills.length} catalogued Agent Skills`);

section('Portable project state');
const schemaFiles = filesAt('protocol/project/schemas', '.schema.json');
const templateFiles = filesAt('protocol/project/templates', '.json');
check(schemaFiles.length >= 10, `portable v1 project model includes ${schemaFiles.length} schemas`);
check(templateFiles.length >= 10, `portable v1 project model includes ${templateFiles.length} templates`);
const projectReadme = read('protocol/project/README.md');
check(projectReadme.includes('project://manifest'), 'project protocol defines logical resource URIs');
check(projectReadme.includes('Read and validate the JSON record before mutation'), 'project protocol requires validation before mutation');
check(projectReadme.includes('state-snapshot'), 'project protocol defines portable checkpoint snapshots');
check(!projectReadme.includes('git reset'), 'checkpoint recovery does not depend on destructive Git state');

section('Generated PanCode surfaces');
// Inventories are derived from canonical content, not asserted as literals.
const actionCount = json('protocol/catalog.json').actions.length;
const roleCount = filesAt('protocol/roles', '.md').length;
const skillCount = recursiveCount('protocol/skills', 'SKILL.md');
section('PanCode-native integration');
check(json('pancode/plugin/catalog.json').namespace === 'panwrite', 'the canonical plugin carries the PanWrite catalog');
check(filesAt('pancode/plugin/dev.pancode/prompts/panwrite', '.md').length === actionCount, `the canonical plugin emits ${actionCount} namespaced PanCode prompts`);
check(filesAt('pancode/plugin/dev.pancode/prompts', '.md').length === 0, 'the canonical plugin publishes no flat prompt aliases');
check(filesAt('pancode/plugin/dev.pancode/agents', '.md').length === roleCount, `the canonical plugin exposes all ${roleCount} PanCode agents`);
check(filesAt('pancode/plugin/dev.pancode/playbooks', '.md').length === 2, 'the canonical plugin exposes deterministic planning and writing playbooks');
check(recursiveCount('pancode/plugin/skills', 'SKILL.md') === skillCount, `the canonical plugin discovers all ${skillCount} skills`);
const pancodePrompt = read('pancode/plugin/dev.pancode/prompts/panwrite/new-paper.md');
check(pancodePrompt.includes('${pluginRoot}'), 'PanCode resolves protocol resources through its plugin root');
check(pancodePrompt.includes('$ARGUMENTS'), 'PanCode forwards invocation arguments');
check(pancodePrompt.includes('extension_panwrite__record') &&
  pancodePrompt.includes('Read an existing record first with `extension_panwrite__read_record`') &&
  pancodePrompt.includes('The tool validates, bumps revisions and timestamps, commits under the project lock and reads back') &&
  pancodePrompt.includes('If desk tools are absent, follow `${pluginRoot}/workflows/new-paper.md` and `${pluginRoot}/project/README.md`'),
  'PanCode prompt validates records through the desk tool and retains its absence fallback');

section('Release posture');
check(packageJson.private === true && !packageJson.bin, 'the package is private tooling: nothing installs or publishes from npm');
check(packageJson.engines.node.startsWith('>=20'), 'package requires a maintained Node.js runtime');

section('Repository-root marketplaces');
const rootMarketplaces = {
  '.claude-plugin/marketplace.json': { plugin: 'panwrite', source: (entry) => entry.source, target: 'pancode/plugin/plugin.json' },
  '.agents/plugins/marketplace.json': { plugin: 'panwrite', source: (entry) => entry.source.path, target: 'pancode/plugin/plugin.json' },
  '.github/plugin/marketplace.json': { plugin: 'panwrite', source: (entry) => entry.source, target: 'pancode/plugin/plugin.json' }
};
for (const [file, expected] of Object.entries(rootMarketplaces)) {
  const marketplace = json(file);
  check(marketplace.name === 'panwrite', `${file} is the panwrite marketplace`);
  const entry = (marketplace.plugins || []).find((plugin) => plugin.name === expected.plugin);
  check(Boolean(entry), `${file} lists the ${expected.plugin} plugin`);
  const source = entry ? expected.source(entry) : '';
  check(typeof source === 'string' && source.startsWith('./') && !source.includes('..'), `${file} uses a contained relative source`);
  check(source === './pancode/plugin' && fs.existsSync(path.join(ROOT, expected.target)), `${file} points at the committed Agent Plugin`);
  check(!entry || !('version' in entry), `${file} does not pin a version that the plugin manifest already carries`);
}

section('Compatibility without legacy control state');
check(!fs.existsSync(path.join(ROOT, 'core')), 'no v0.5 core tree remains in the package');
const generatedCommands = filesAt('pancode/plugin/dev.pancode/prompts/panwrite', '.md')
  .map((name) => read(`pancode/plugin/dev.pancode/prompts/panwrite/${name}`))
  .join('\n');
check(!generatedCommands.includes('STATE.md'), 'v0.6 commands do not use Markdown state as control data');
check(!generatedCommands.includes('ROADMAP.md'), 'v0.6 commands do not use a Markdown roadmap as control data');
check(!generatedCommands.includes('npm view'), 'workflow update checks never run undeclared registry commands');
check(!generatedCommands.includes('git reset'), 'generated commands contain no destructive Git recovery');

console.log(`\n=== Feature Results: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
