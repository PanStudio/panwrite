# Host capability matrix

What each supported host can load from a plugin, how it installs and discovers it, and how the PanWrite adapter compiler projects the canonical `pancode/plugin` bundle into a package that uses those capabilities. Every row names the evidence it rests on. A host that was not installed on the machine that produced this document is marked unverified: its projection follows the vendor's published loader source or documentation, not an observed run.

Evidence was gathered on Linux in four rounds before PanCode became the native host in 0.9.0: 2026-09-09 on the `0.6.0-rc.4` envelope, 2026-09-14 on `0.6.0`, 2026-09-17 on the packed `0.7.0` candidate and 2026-11-08 on the packed `0.8.1` candidate. Every round ran each host in a disposable profile (`HOME`, `XDG_*`, `TMPDIR` and the host's own configuration variable under a temporary root, with no forwarded credentials) and exercised the installer route, native listing, the host's own validator where it has one, and uninstall. Claude Code, Codex and Copilot CLI also installed `panwrite@panwrite` from a repository export through their own `plugin marketplace add`. Only the two headless runs recorded under Claude Code and Codex made model calls. The per-host sections below give the versions, commands and counts each round observed. Names of that time, such as the `wtf-p` package, appear where the observation used them. The PanCode packages are covered in [PanCode 0.9.0](#pancode-090).

## Summary

| Capability | Claude Code | Codex | OpenCode | Antigravity CLI | Gemini CLI | Copilot CLI | PanCode |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Skills (`skills/<id>/SKILL.md`) | native | native | native | native | native | native | native |
| Agents / subagents | `agents/*.md`, flat | `$CODEX_HOME/agents/*.toml`, outside the plugin | `agents/**/*.md` | `agents/*.md`, `subagent: true` | `agents/*.md`, flat, strict schema | `agents/*.md` (Claude-compatible) | `dev.pancode/agents/*.md` recipes |
| Commands / prompts | `commands/*.md` as `/<plugin>:<name>` | none (skills only) | `commands/**/*.md`, name from frontmatter | none in the plugin format (1.5); each action ships as an explicit skill, `/panwrite-<action>` | `commands/<ns>/<name>.toml` as `/<ns>:<name>` | `commands/*.md` | `dev.pancode/prompts/<ns>/<name>.md` as `/<ns>:<name>` |
| Output styles | `output-styles/*.md` | no | no | no | no | no | no |
| Hooks | `hooks/hooks.json` | `hooks/hooks.json` via `extensions.com.openai.hooks` | JS plugins, not markdown | `hooks.json` | `hooks/hooks.json` | unverified | no (extensions only) |
| MCP servers | `.mcp.json` | `mcp.json` | config file | `mcp_config.json` | `gemini-extension.json` `mcpServers` | unverified | root `mcp.json` preserved; a stdio server runs only after `pancode mcp trust <id>` |
| Rules / always-on context | via skills only | `AGENTS.md` | `AGENTS.md`/instructions | `rules/*.md` | `GEMINI.md` via `contextFileName` | `copilot-instructions.md` | `PANCODE.md` |
| Marketplace | `.claude-plugin/marketplace.json` | `.agents/plugins/marketplace.json` | none | none | gallery only | `marketplace.json` | `hub.yaml` (scoped package index) |
| Verified here | yes | yes | yes | yes | yes (agents load without diagnostics; no listing surface) | yes (marketplace add and plugin list; no in-session listing) | validators only; native discovery not yet recorded |

## What PanWrite projects per host

| Host | Projection (`vendors/...`) | What is native there |
| --- | --- | --- |
| Claude Code | `vendors/claude` | 37 commands, 11 agents each preloading its bound plugin skill, 7 skills, `output-styles/panwrite-academic-writing.md`, `hooks/hooks.json` write guard, bounded tool dispatcher via `Bash`; plus a `dev.pancode` namespace for older PanCode (root `plugin.json` and the `dev.pancode/` prompts, agents, and fleets it names) that PanCode no longer adopts |
| Codex | `vendors/codex` | root `plugin.json` with `extensions["com.openai"]`, `.codex-plugin/plugin.json` fallback, 7 skills, 11 TOML custom agents (installed to `$CODEX_HOME/agents/`), local marketplace |
| OpenCode | `vendors/opencode` | 37 commands (`name: panwrite:<action>`), 11 subagents (`mode: subagent`, verifier roles deny edit/bash), 7 skills |
| Antigravity CLI | `vendors/antigravity` | schema-conformant `plugin.json` with `version`, 11 agents (`subagent: true`), 7 router skills plus 35 explicit action skills (`disable-model-invocation: true`; `write-section` and `plan-section` are served by the router skill of that name), `rules/panwrite-project-state.md` with `trigger: always_on` |
| Gemini CLI | `vendors/gemini` | `gemini-extension.json`, `GEMINI.md`, 37 TOML commands under `commands/panwrite/`, 11 flat agents (`kind: local`), 7 skills |
| Copilot CLI | `vendors/copilot` | Claude-compatible plugin (`.claude-plugin/plugin.json`, 37 commands, 11 agents, 7 skills) in a local marketplace, plus the copyable `.github` repository projection |
| PanCode | `pancode/plugin`, `pancode/extension` | the canonical bundle itself: 37 prompts (help is a `display-only` operator card), 11 recipes, 7 skills, 2 playbooks; and the desk extension, installed separately |

No projection declares an MCP server: the repository contains no MCP server implementation (the untracked `vendors/claude/mcp/research-server/` directory holds empty directories and is excluded from the package).

## Action availability per host

Derived from each envelope's generated `compatibility/action-availability.json` (37 catalog actions). An unavailable action is compiled to a `PANWRITE_ACTION_UNAVAILABLE` stub without its workflow, arguments, or tools.

| Target | Available | Unavailable (blocking capability) |
| --- | ---: | --- |
| `pancode` (`pancode/plugin`) | 32 / 37 | `contribute` (`external.issue`, `vcs.branch`, `vcs.commit`), `remove-section` (`filesystem.delete`), `report-bug` (`external.issue`), `request-feature` (`external.issue`), `update` (`package.update`) |
| `claude` | 31 / 37 | the same five, plus `advance` (`workflow.drive`, which only the PanCode desk binds) |
| `codex`, `copilot`, `opencode`, `antigravity`, `gemini` | 26 / 37 | the six above plus `analyze-bib`, `audit-milestone`, `check-refs`, `export-latex`, `research-gap` (`tool.execute` unbound) |
| `copilot-cloud` (`vendors/copilot/project/.github`) | 5 / 37 | every action that needs an explicit approval gate, plus the eleven above |

`tool.execute` is bound to `pancode:bash` and `claude:Bash`, in both cases authorizing only the generated `tools/panwrite-tool.js` dispatcher. `network.search` is `pancode:bash-bundled-citation-tools` on PanCode (the same dispatcher running the bundled scholarly clients) and the host's own web search elsewhere. To regenerate this table:

```bash
node -e 'for (const [t,f] of Object.entries({pancode:"pancode/plugin",claude:"vendors/claude",codex:"vendors/codex/plugins/panwrite",copilot:"vendors/copilot/plugins/panwrite","copilot-cloud":"vendors/copilot/project/.github/panwrite",opencode:"vendors/opencode",antigravity:"vendors/antigravity",gemini:"vendors/gemini"})){const j=require("./"+f+"/compatibility/action-availability.json");console.log(t,j.actions.filter(a=>a.status==="available").length+"/"+j.actions.length,j.actions.filter(a=>a.status!=="available").map(a=>a.id+"("+a.unavailableCapabilities.join(",")+")").join(" "))}'
```

## Claude Code 2.1.267 and 2.1.271 (verified)

Evidence:

```bash
claude plugin --help
claude plugin validate --help
claude plugin install --help
claude plugin validate --strict vendors/claude                       # marketplace manifest: passed
claude plugin validate --strict --json <install>/.claude-plugin/plugin.json   # success: true, strict: true
node bin/install.js install claude --config-dir <tmp>/config --force --advanced --no-color
claude plugin list --json          # panwrite@panwrite, scope user, enabled (0.6.0-rc.4 on 2.1.267; 0.6.0 on 2.1.271)
claude plugin marketplace add <repo-root> && claude plugin install panwrite@panwrite --scope user -y   # 2.1.271: repository-root marketplace, same 43 skills, 11 agents, 3 hooks
claude plugin marketplace list     # panwrite -> Directory (<tmp>/config/marketplaces/panwrite)
claude plugin details panwrite@panwrite    # Skills (43) = 36 commands + 7 skills; Agents (11); Hooks (3): UserPromptExpansion, PreToolUse, Stop
claude plugin uninstall panwrite@panwrite --scope user -y && claude plugin marketplace remove panwrite --scope user   # disposable-profile cleanup
```

The installer writes 258 files for this envelope. Root manifest: `vendors/claude/plugin.json` declares the `dev.pancode` namespace with fleet contracts under their pre-playbook `fleets` names, for older PanCode builds, and the `dev.pancode/{prompts,agents,fleets}` files its component graph names are carried beside Claude's own `commands/`, `agents/`, `skills/`, `hooks/`, and `output-styles/`. Claude Code reads neither the root manifest nor `dev.pancode/`; the `plugin details` counts above are unchanged from the envelope without them. PanCode no longer adopts this copy; it labels it as built for an older PanCode and points to `panwrite install pancode`. The compiler contract `the Claude envelope keeps its pre-playbook PanCode namespace under the legacy fleet names` in `test/adapter-compiler.test.js` pins it.

Format facts, from the plugin reference at code.claude.com/docs/en/plugins-reference and confirmed by `plugin details`:

- Agents load only from the top level of `agents/`; the name comes from the file name, so a nested `agents/panwrite/<role>.md` loads nothing. Plugin agents accept `name`, `description`, `model`, `effort`, `maxTurns`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `isolation`; `hooks`, `mcpServers`, and `permissionMode` are rejected for plugin agents. A missing listed skill is skipped with a debug warning, so `skills: [panwrite:<skill>]` is safe.
- `commands/*.md` load as `/<plugin>:<file>`; a `name` in frontmatter would double the prefix.
- `output-styles/<name>.md` is a plugin component. `force-for-plugin: true` would override the user's `outputStyle` whenever the plugin is enabled; PanWrite leaves it selectable.
- `hooks/hooks.json` supports `UserPromptExpansion` (matches the command name, `panwrite:<action>` for a plugin command), `PreToolUse` (deny through `hookSpecificOutput.permissionDecision`), and `Stop`. Hook commands receive the event JSON on stdin including `session_id`, `prompt_id`, `cwd`, and `scratchpad_dir`.
- `.mcp.json` is supported but PanWrite ships no server.

Write guard behaviour: `UserPromptExpansion` on `/panwrite:(execute-outline|polish-prose|quick|write-section)` records the allowed roots (`.planning/`, `paper/`, derived from each action's `produces`) for the current `prompt_id`; `PreToolUse` on `Write|Edit|MultiEdit|NotebookEdit` denies a path outside those roots and clears the marker when the prompt changes; `Stop` clears it. Every failure to read input or the marker fails open. Exercised with synthetic hook input in the report log.

Headless runs (factory-round envelope, before the version bump and root manifest; Sonnet 5, disposable profile, `ANTHROPIC_API_KEY` unset, OAuth copied from the operator profile and refreshed in place):

```bash
claude -p --model sonnet --output-format json "/panwrite:help"                      # exit 0, 6 turns, 190 s, $0.53
claude -p --model sonnet --output-format json "/panwrite:new-paper <short brief>"  # exit 0, 1 turn, 10 s, $0.12
```

The help run rendered every action as `/panwrite:<action>` and marked the five unavailable ones. The new-paper run stopped at the author interview (the first declared gate) and wrote no file under the project directory.

## Codex CLI 0.153.3 (verified)

Evidence:

```bash
codex --help
codex plugin --help
codex plugin add --help
codex plugin marketplace --help
codex plugin list --help
codex exec --help
codex features list                       # plugins: stable, default false; multi_agent: stable, default true; hooks: stable
node bin/install.js install codex --config-dir <tmp>/home --force --advanced --no-color
codex plugin marketplace list             # panwrite -> <tmp>/home/marketplaces/panwrite
codex plugin list --json                  # panwrite@panwrite installed, enabled, source local (named wtf-p@wtfp on the rc.4 envelope); $CODEX_HOME/agents holds the 11 panwrite-*.toml roles
codex plugin marketplace add <repo-root> && codex plugin add panwrite@panwrite   # repository-root .agents/plugins/marketplace.json; plugin root cached under plugins/cache/panwrite/panwrite/<version>
```

Format facts, from developers.openai.com/codex/plugins/build.md and developers.openai.com/codex/subagents.md:

- A portable plugin is root `plugin.json` (Agent Plugins 1.0.0), `skills/`, optional `mcp.json`, and OpenAI-specific `extensions["com.openai"]` carrying `interface`, `apps`, and `hooks`. `.codex-plugin/plugin.json` is the compatibility fallback and is used only when the inline object is absent; the two are never merged.
- `skills`/`mcpServers` keys inside the overlay do not add or remove components of a portable package; `skills/` is discovered by position.
- Codex plugins carry no agents and no slash prompts. Custom agents are TOML files under `~/.codex/agents/` or `.codex/agents/` with required `name`, `description`, `developer_instructions`, plus optional config keys such as `sandbox_mode`. The installer therefore publishes `vendors/codex/plugins/panwrite/agents/*.toml` to `$CODEX_HOME/agents/` as a second manifest component.
- The disposable profile needed `[features] plugins = true`; the operator's own config has it off.

Headless runs (factory-round envelope; `gpt-5.6-luna`, `model_reasoning_effort="xhigh"`, `--skip-git-repo-check`, 10-minute cap):

```bash
codex exec -s read-only -m gpt-5.6-luna -c 'model_reasoning_effort="xhigh"' --json -o help-last.md "<help route prompt>"
# exit 0, 90 s; read skills/panwrite-manage-project/SKILL.md, catalog.json, and action-availability.json; listed 36 actions, 26 available, 10 unavailable
codex exec -s workspace-write -m gpt-5.6-luna -c 'model_reasoning_effort="xhigh"' --json -o newpaper-last.md "Use the \$panwrite:panwrite-start-project skill and run the new-paper action with this brief: ..."
# exit 0, 94 s; read skills/panwrite-start-project/SKILL.md; stopped at the interview gate with 20 questions; no project file written
```

Whether Codex loads the TOML agents at runtime was not observed: there is no CLI listing for custom agents, and neither headless run needed a subagent.

## PanCode 0.9.0

PanWrite 0.9.0 installs into PanCode 0.9.0 or newer as two packages: the canonical bundle `pancode/plugin` through `pancode hub`, and the writing desk `pancode/extension` through `pancode extensions`. Both declare `pancode: ">=0.9.0"`, in `extensions["dev.pancode"].compatibility` of `plugin.json` and in `compatibility` of `pancode-extension.yaml`. The installer resolves the configuration root as PanCode does (`PANCODE_CONFIG_DIR`, then `$PANCODE_HOME/config`, then the platform default, `~/.config/pancode` on Linux), and a `--config-dir` of `<project>/.pancode` selects project scope. Native discovery of the 0.9.0 envelope is not yet recorded in this document; the commands are:

```bash
pancode hub validate ./pancode/plugin
pancode extensions validate ./pancode/extension
pancode extensions test ./pancode/extension
node bin/install.js install pancode --config-dir <tmp>/config --force --advanced --no-color
pancode hub list --kind plugin --json
pancode hub inspect plugin:panwrite --user --json
pancode extensions list --user --json
pancode hub skills --all --json
pancode agents
pancode playbook validate panwrite-plan-section && pancode playbook graph panwrite-plan-section --json
pancode run '/panwrite:help'
node bin/install.js uninstall pancode --config-dir <tmp>/config --yes --no-color
```

`test/pancode-native-integration.test.js` runs the installer, discovery, and uninstall checks against an explicit built CLI named by `PANWRITE_PANCODE_ENTRY`; see [AGENT_PLUGIN.md](AGENT_PLUGIN.md#repeating-the-native-pancode-test).

Format facts, from PanCode's plugin and extension guides:

- A plugin carries content only: skills, prompts, agents, and playbooks. PanCode does not execute plugin hooks; hooks, runtime tools, and slash commands belong to an extension. PanWrite's write guard, record tools, and `advance` driver therefore live in the desk extension.
- Prompts load from `dev.pancode/prompts/panwrite/<action>.md` and run as `/panwrite:<action>`. A prompt's `allowed-tools` narrows the expanded turn to the tools it names, and `delegated-tools` caps its workers. `help` is `display-only`, so `pancode run '/panwrite:help'` prints it without a model call.
- The desk manifest declares the slash commands `desk`, `progress`, `help`, `check-todos`, `checkpoints`, and `validate`, and eight execute tools (`record`, `status`, `read_record`, `readiness`, `measure_section`, `archive`, `next_step`, `gate`) that reach the model as `extension_panwrite__<tool>`. Its only filesystem write permission is `.planning`, with no exec or network permission.
- Playbooks run with `pancode fleet run <playbook> --var section=<section-id>`. Fleet write boundaries require a Git repository in which the declared directories are not ignored.
- PanCode holds project-scope plugins and extensions until the operator trusts the project's package state with `pancode config trust plugins` (then `/reload hub`) and `pancode config trust extensions`. The installer reports that hold and does not grant trust.

## OpenCode 1.18.30 and 1.18.31 (verified)

Evidence (temporary npm prefix, `OPENCODE_CONFIG_DIR=<tmp>/config`, `HOME` and `XDG_*` under `<tmp>/home`):

```bash
node bin/install.js install opencode --config-dir <tmp>/config --force --advanced --no-color   # 203 files (re-run on 0.6.0-rc.4 and, with 1.18.31, on 0.6.0: debug skill lists the 7 panwrite-* skills)
opencode debug paths                       # data/config/cache/state roots all under the disposable home
opencode agent list                        # 11 panwrite-* (subagent) beside the built-ins
opencode debug agent panwrite-argument-verifier   # mode: subagent; permission entries edit: deny, bash: deny (below OpenCode's own allow-all default)
opencode debug skill                       # 7 panwrite-* skills beside the built-in customize-opencode
opencode serve --port 47312; curl http://127.0.0.1:47312/command   # 46 commands, 36 named panwrite:<action>
curl http://127.0.0.1:47312/agent          # 18 agents, 11 panwrite-*, panwrite-argument-verifier mode subagent
```

Defect found and fixed during this run: OpenCode's tool registry imports every `{tool,tools}/*.{js,ts}` below the config root as a custom-tool module (`packages/opencode/src/tool/registry.ts`). The generated `tools/panwrite-tool.js` ran `main(process.argv)` on import, so `opencode debug agent` (and any session that initialised tools) printed `{"error":"unknown command: debug; ..."}` and exited 1. The dispatcher now runs `main` only under `require.main === module`; after regenerating, the commands above pass.

Source read at `anomalyco/opencode@dev`: `packages/opencode/src/config/agent.ts` scans `{agent,agents}/**/*.md` and builds `{ name: <path-derived>, ...frontmatter }`, so a frontmatter `name` wins; `config/command.ts` does the same for `{command,commands}/**/*.md`; `config/entry-name.ts` derives the fallback name from the path relative to `agents/` or `commands/` (a nested file would be `panwrite/<role>`). Documentation (`docs/agents.mdx`, `docs/commands.mdx`, `docs/skills.mdx`, `docs/plugins.mdx`): agents and commands are Markdown under `~/.config/opencode/{agents,commands}/`, skills under `~/.config/opencode/skills/<name>/SKILL.md`, `mode: subagent` and a `permission` block are agent frontmatter, and "plugins" are JavaScript modules.

Projection: unchanged layout (`commands/panwrite/<action>.md`, `agents/panwrite/<role>.md`, both with explicit `name`), plus `mode: subagent` on every role and `permission: {edit: deny, bash: deny}` on verifier roles. The server API confirms the frontmatter `name` is what registers: every command is `panwrite:<action>` and every agent `panwrite-<role>`.

## Antigravity CLI 1.5.3 (verified for 0.8.1)

`agy plugin validate` on 1.5.3 failed on the 0.8.0 projection: `rules/panwrite-project-state.md` had no `trigger`, and it warned that `commands/` is never loaded ("plugins have no commands; make each one a skill") and that `workflows/` is never loaded. `agy plugin install` still printed "36 installed (converted to skills)" but only copied the files; `agy plugin list` showed 7 skills and no commands, so no `/panwrite:<action>` existed. The plugin documentation (antigravity.google/docs/build-plugins) now lists `version` in the manifest, rules as `rules/AGENTS.md` or named files with a `trigger`, and skills invoked as `/<skill-name>`, with `disable-model-invocation: true` for skills that run only when named.

The 0.8.1 projection adds `version`, marks the rule `trigger: always_on`, drops `commands/`, and writes each action as `skills/panwrite-<action>/SKILL.md` with `disable-model-invocation: true`, so model routing still sees only the seven router skills. `panwrite-write-section` and `panwrite-plan-section` already name router skills; those two actions are reached through the router of the same name. `agy plugin validate --strict` leaves one warning, `workflows: never loaded`, because `workflows/` is part of the shared portable payload that the `actions/*.json` contracts point to; it is read on demand, not loaded.

```bash
agy --version                                   # 1.5.3
agy plugin validate <pkg>/vendors/antigravity   # skills 41 · agents 11 · rules 1; Validation passed with 1 warning (workflows)
node bin/install.js install antigravity --config-dir <tmp>/home/.gemini/config --force --advanced --no-color   # 206 files
agy plugin list                                 # panwrite (enabled, 0.8.1), Components: 41 skills, 11 agents, 1 rule
agy agents                                      # the 11 panwrite-* agents
```

## Antigravity CLI 1.1.28 and 1.2.2 (verified)

Evidence (`ANTIGRAVITY_HOME=<tmp>/home/.gemini/config`, `HOME=<tmp>/home`):

```bash
agy --version                                   # 1.1.28 (commands below re-run on 0.6.0-rc.4); 1.2.2 re-ran validate, install, list, and agents on 0.6.0 with the plugin named panwrite
agy plugin validate vendors/antigravity         # [ok] skills: 7 processed, agents: 11 processed, commands: 36 processed (converted to skills), mcpServers/hooks skipped (not found)
node bin/install.js install antigravity --config-dir <tmp>/home/.gemini/config --force --advanced --no-color   # 204 files, agy plugin install
agy plugin list                                 # {"imports":[{"name":"panwrite","source":"antigravity","components":["skills","agents","commands"]}]} (named panwrite on rc.4)
agy agents                                      # the 11 panwrite-* agents
```

The schema-conformant manifest (`$schema`, `name`, `description`) validates, and the `commands/` directory is accepted: 1.1.28 converts each command into a skill, which is how it becomes a slash command. Documentation at antigravity.google/docs/cli/plugins/ and /docs/cli/subagents/: a plugin is `plugin.json` plus optional `mcp_config.json`, `hooks.json`, `skills/`, `agents/`, `rules/`. The published manifest schema (`https://antigravity.google/schemas/v1/plugin.json`) permits exactly `name` and `description` with `additionalProperties: false`. Skills become slash commands. Custom agents are Markdown with YAML frontmatter under `.agents/agents/` or `~/.gemini/config/agents/`, and `subagent: true` makes an agent callable through `invoke_subagent`. Install: `agy plugin install <path>`, `agy plugin list`, `enable`/`disable`/`uninstall`.

Projection: the manifest carries only `$schema`, `name`, `description` (the previous `version`, `author`, `commands`, `agents`, `skills` keys violate the schema); `commands/` is kept because `agy plugin validate` converts it to skills; agents carry `subagent: true`; `rules/panwrite-project-state.md` projects the project protocol as an always-on rule. `agy plugin validate` reports `hooks: skipped` and `mcpServers: skipped`, confirming those are the only other component kinds it looks for.

## Gemini CLI 0.59.0 (verified)

Evidence (temporary npm prefix, `GEMINI_CLI_HOME=<tmp>/home`, `HOME=<tmp>/home`):

```bash
node bin/install.js install gemini --config-dir <tmp>/home/.gemini --force --advanced --no-color   # 204 files into extensions/panwrite (extensions/panwrite on rc.4)
gemini extensions validate <tmp>/home/.gemini/extensions/panwrite   # "has been successfully validated"
gemini extensions list                                           # panwrite enabled user+workspace, context file GEMINI.md, 7 agent skills (re-run on 0.6.0-rc.4 and 0.6.0)
gemini skills list --all                                         # "Loading extension: panwrite"; 7 panwrite-* skills [Enabled] at the extension path
gemini --list-extensions                                         # exit 41: requires an auth method (no Gemini credential in the disposable profile)
```

Gemini has no CLI listing for agents or commands. The extension loaded with no diagnostics, and its 36 TOML commands and 11 flat agents are on disk at the paths the loader reads; a headless prompt would need `GEMINI_API_KEY` or OAuth, which this machine does not hold. Source read at `google-gemini/gemini-cli@main`: `packages/cli/src/config/extension-manager.ts` calls `loadAgentsFromDirectory(path.join(extensionPath, 'agents'))`, and `packages/core/src/agents/agentLoader.ts` lists only regular `.md` files in that one directory. The local agent frontmatter schema is strict: `name`, `description`, optional `kind: local`, `display_name`, `tools`, `mcp_servers`, `model`, `temperature`, `max_turns`, `timeout_mins`; unknown keys fail validation. Documentation (`docs/extensions/reference.md`, `docs/cli/custom-commands.md`): `gemini-extension.json` carries `name`, `version`, `description`, `mcpServers`, `contextFileName`, `excludeTools`, `settings`; commands are TOML under `commands/`, with a subdirectory becoming the `/<dir>:<name>` namespace; `gemini extensions install <path>` / `link` / `list`.

Projection: agents moved from `agents/panwrite/<role>.md` (zero loaded) to `agents/panwrite-<role>.md` with `kind: local` and no other keys.

## GitHub Copilot CLI 1.0.83 (verified: marketplace and plugin list)

Evidence (temporary npm prefix, `COPILOT_HOME=<tmp>/home/.copilot`, `HOME` and `XDG_CONFIG_HOME` under `<tmp>/home`, no credentials):

```bash
npm install -g --prefix <tmp>/npm @github/copilot && copilot --version   # GitHub Copilot CLI 1.0.83
copilot plugin --help                       # install <source>, list, marketplace; plugins carry skills, agents, hooks, MCP and LSP servers
node bin/install.js install copilot --config-dir <tmp>/home/.copilot --force --advanced --no-color   # 419 files; marketplace add + plugin install
copilot plugin marketplace list             # Registered marketplaces: panwrite (Local: <tmp>/home/.copilot/marketplaces/panwrite)
copilot plugin list                         # Live Plugins: panwrite@panwrite (enabled), loaded from the local marketplace directory, never copied (wtf-p@wtfp on rc.4)
copilot plugin marketplace add <repo-root> && copilot plugin install panwrite@panwrite   # repository-root .github/plugin/marketplace.json: "installed 7 skills", live from vendors/copilot/plugins/panwrite
```

`copilot plugin list` has no verbose or component listing, and a session needs GitHub credentials, so in-session command, agent, and skill discovery was not observed. Adding both the repository marketplace and the installer's local marketplace to one profile leaves Copilot with a single `panwrite` entry; use one route per profile. The projection is the Claude-compatible plugin (`.claude-plugin/plugin.json`, `commands/panwrite-<action>.md`, flat `agents/panwrite-<role>.md`, `skills/`) inside a local marketplace, plus the copyable `.github` repository projection for the cloud coding agent.

## Spec compliance

`pancode/plugin/plugin.json` and the Codex root `plugin.json` validate against `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`. The schema was fetched on 2026-09-09 and is byte-identical (sha256 `0a4aad95…`) to the vendored copy at `test/fixtures/agent-plugin-1.0.0.schema.json`, which `test/adapter-compiler.test.js` uses. The root schema allows `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, `extensions`; host-specific data lives under reverse-domain keys in `extensions` (`dev.pancode`, `com.openai`).

Provenance: every generated file carries a `Generated by PanWrite adapter compiler v5 from protocol/<source>` banner naming its canonical source, and every envelope's `.panwrite-generated.json` records the SHA-256 of each generated path and a `sourceHash` over the whole envelope. The canonical bundle is `pancode/plugin`; each host envelope is a projection of the same `protocol/` sources by `bin/lib/adapter-compiler.js`.
