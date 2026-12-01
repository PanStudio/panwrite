const path = require('path');

const ROOT = path.resolve(__dirname, '../..');

function generatedBundle(target, selectionRoots = {}, componentIds = {}, dest = '.') {
  return [{
    id: 'bundle',
    src: path.join(ROOT, 'vendors', target),
    dest,
    type: 'dir',
    selectionRoots,
    componentIds
  }];
}

const MANIFEST = {
  claude: {
    name: 'Claude Code',
    configDirEnv: 'CLAUDE_CONFIG_DIR',
    defaultDir: '.claude',
    components: generatedBundle('claude', {
      commands: ['commands', 'skills'],
      workflows: ['workflows'],
      skills: ['skills'],
      agents: ['agents'],
      scripts: ['tools'],
      plugin: ['.claude-plugin']
    }, {
      commands: 'commands',
      skills: 'skills',
      agents: 'agents',
      workflows: 'workflows',
      tools: 'scripts',
      '.claude-plugin': 'plugin'
    }, 'marketplaces/panwrite'),
    native: {
      kind: 'claude-marketplace',
      marketplace: 'panwrite',
      plugin: 'panwrite',
      selector: 'panwrite@panwrite',
      source: 'marketplaces/panwrite'
    }
  },
  codex: {
    name: 'Codex',
    configDirEnv: 'CODEX_HOME',
    defaultDir: '.codex',
    components: [
      ...generatedBundle('codex', {}, {
        '.agents': 'marketplace',
        plugins: 'plugin'
      }, 'marketplaces/panwrite'),
      // Codex discovers custom agents only from $CODEX_HOME/agents/, never from
      // a plugin, so the generated TOML roles are published there as well.
      {
        id: 'agents',
        src: path.join(ROOT, 'vendors', 'codex', 'plugins', 'panwrite', 'agents'),
        dest: 'agents',
        type: 'dir'
      }
    ],
    native: {
      kind: 'codex-marketplace',
      marketplace: 'panwrite',
      plugin: 'panwrite',
      selector: 'panwrite@panwrite',
      source: 'marketplaces/panwrite'
    }
  },
  copilot: {
    name: 'GitHub Copilot CLI',
    configDirEnv: 'COPILOT_HOME',
    defaultDir: '.copilot',
    components: generatedBundle('copilot', {}, {
      'marketplace.json': 'marketplace',
      plugins: 'plugin'
    }, 'marketplaces/panwrite'),
    native: {
      kind: 'copilot-marketplace',
      marketplace: 'panwrite',
      plugin: 'panwrite',
      selector: 'panwrite@panwrite',
      source: 'marketplaces/panwrite'
    }
  },
  gemini: {
    name: 'Gemini CLI',
    configDirEnv: 'GEMINI_CLI_HOME',
    envSubdir: '.gemini',
    defaultDir: '.gemini',
    components: generatedBundle('gemini', {
      commands: ['commands', 'skills'],
      workflows: ['workflows'],
      skills: ['skills'],
      agents: ['agents'],
      scripts: ['tools']
    }, {
      commands: 'commands',
      skills: 'skills',
      agents: 'agents',
      workflows: 'workflows',
      tools: 'scripts'
    }, 'extensions/panwrite'),
    discovery: {
      kind: 'directory',
      path: 'extensions/panwrite'
    }
  },
  opencode: {
    name: 'OpenCode',
    configDirEnv: 'OPENCODE_CONFIG_DIR',
    defaultDir: '.config/opencode',
    components: generatedBundle('opencode', {
      commands: ['commands', 'skills'],
      workflows: ['workflows'],
      skills: ['skills'],
      agents: ['agents'],
      scripts: ['tools']
    }, {
      commands: 'commands',
      skills: 'skills',
      agents: 'agents',
      workflows: 'workflows',
      tools: 'scripts'
    })
  },
  antigravity: {
    name: 'Antigravity CLI',
    configDirEnv: 'ANTIGRAVITY_HOME',
    defaultDir: '.gemini/config',
    components: generatedBundle('antigravity', {
      commands: ['commands', 'skills'],
      skills: ['skills'],
      agents: ['agents']
    }, {
      commands: 'commands',
      skills: 'skills',
      agents: 'agents'
    }, 'sources/panwrite'),
    native: {
      kind: 'antigravity-plugin',
      plugin: 'panwrite',
      source: 'sources/panwrite'
    }
  }
};

module.exports = MANIFEST;
