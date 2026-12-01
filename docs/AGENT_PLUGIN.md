# Agent plugin packaging

The generated `pancode/plugin/` directory is PanWrite's Agent Plugins 1.0.0 bundle. Its root `plugin.json` uses the official schema at https://agent-plugins.org/schemas/1.0.0/plugin.schema.json, standard metadata, the stable package name `panwrite`, and conventional `skills/`. The npm distribution remains `panwrite`.

PanCode resource roots and the component graph live under `extensions["dev.pancode"]`, with `compatibility.pancode` set to `>=0.9.0`. Native prompts, agents, and playbooks are under `dev.pancode/`, with the playbooks in `dev.pancode/playbooks/` under the `playbooks` resource key; shared protocol records, schemas, templates, tools, and skills keep their contained paths. Prompts live at `dev.pancode/prompts/panwrite/<action>.md`, so every action is invoked as `/panwrite:<action>` and nothing else, and prompt and agent bodies resolve packaged files through `${pluginRoot}`. The bundle registers no harness tools and declares no MCP server.

## One bundle, seven projections

The compiler is a factory. It projects this one bundle into a native package per host, using what each host's plugin format supports rather than a lowest common denominator. [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md) records the loader facts, the verification commands, and the per-host action availability table. In summary:

- Claude Code: `commands/`, flat `agents/` each preloading its bound plugin skill through `skills:`, `skills/`, `output-styles/panwrite-academic-writing.md` (selectable, never forced), and `hooks/hooks.json` with a write guard that confines `Write`/`Edit` during the manuscript-writing actions to `.planning/` and `paper/`. The envelope also carries a root `plugin.json` declaring the `dev.pancode` namespace and the `dev.pancode/` prompts, agents, and fleets it names, with fleet contracts still under their pre-playbook `fleets` names for older PanCode builds. Claude Code reads neither. PanCode no longer adopts this copy and labels it as built for an older PanCode.
- Codex: a portable root `plugin.json` whose `extensions["com.openai"]` carries the install-surface interface, the `.codex-plugin/plugin.json` fallback with the same interface, `skills/`, and `agents/*.toml` custom agents that the installer also publishes to `$CODEX_HOME/agents/`, because Codex plugins do not carry agents.
- OpenCode: nested `commands/panwrite/` and `agents/panwrite/` with explicit frontmatter names (its loader is recursive and honours `name`), `mode: subagent` on every role, and edit and bash denial on verifier roles.
- Antigravity CLI: a manifest limited to the published schema (`$schema`, `name`, `version`, `description`), `agents/` with `subagent: true`, `skills/` holding the seven router skills plus every action as an explicitly invoked skill (`disable-model-invocation: true`), and `rules/panwrite-project-state.md` with `trigger: always_on`. Antigravity 1.5 plugins load no `commands/` directory, so there is none.
- Gemini CLI: `gemini-extension.json`, `GEMINI.md`, TOML commands under `commands/panwrite/`, and flat `agents/panwrite-<role>.md` with the strict local-agent frontmatter.
- Copilot CLI: the Claude-compatible plugin in a local marketplace plus the copyable `.github` repository projection.

On PanCode, `/panwrite:help` is a display-only prompt. Its first fenced block is a static operator reference (start-here sequence, every action with its argument hint and description in workflow order, unavailable actions marked with the blocking capability, and the playbooks), and PanCode prints it without a model call.

Every generated file carries a banner naming its canonical source, and each envelope's `.panwrite-generated.json` authenticates every path with a SHA-256 digest. Never hand-edit these bundles; fix the source or the compiler and regenerate.

## PanCode installation and compatibility

PanWrite ships to PanCode as two packages, this plugin and the writing desk extension in `pancode/extension/`, and both require PanCode `>=0.9.0`. PanCode installs them itself; the npm installer has no `pancode` target. Install the plugin first:

```bash
pancode hub install plugin:panwrite
pancode hub install extension:panwrite
```

Until the PanCode hub lists `panwrite`, install the two directories from a checkout with `pancode hub install ./pancode/plugin --user` and `pancode extensions install ./pancode/extension --user`, or `--project` for project scope. Previews can use `pancode hub install --dry-run`. Install the desk too: the plugin alone runs no PanCode extension code and keeps its prompt fallbacks, and `pancode hub import` brings in a plugin with foreign trust.

PanCode holds a project's plugins and extensions until the operator trusts that project's package state, and PanWrite does not grant that trust; run `pancode config trust plugins` and then `/reload hub` in a running session, and `pancode config trust extensions` for the desk.

PanCode owns integrity, provenance, drift, enable/disable and removal for the installed packages: `pancode hub drift plugin:panwrite`, `pancode hub enable|disable plugin:panwrite`, `pancode extensions enable|disable panwrite`, and `pancode hub remove plugin:panwrite` with `pancode hub remove extension:panwrite`. Runtime skills can be listed with `pancode hub skills --all --json`. An install made by the 1.0.0 npm installer carries a PanWrite receipt beside the packages; remove it once with `npx --yes --package=@panstudio/panwrite@1.0.0 -- panwrite uninstall pancode`.

## Research execution boundaries

A discovered route is not necessarily executable. Availability per host is in the [action availability table](HOST_CAPABILITIES.md#action-availability-per-host); an unavailable action returns `PANWRITE_ACTION_UNAVAILABLE`.

The research routes that are available are bound, not merely advertised. `tool.execute` means exactly one command, the generated `tools/panwrite-tool.js` dispatcher, which resolves a logical tool id from `protocol/tools.json`, bounds every argument, and prints JSON. It is bound to `bash` on PanCode and `Bash` on Claude Code and stays fail-closed on every other host, whose shell tool names are not verified. `list` prints each command's declared effects, and `--offline` (or `PANWRITE_TOOL_OFFLINE=1`) makes the dispatcher refuse any command whose effects include `network.*`. PanCode's `network.search` binding is that same dispatcher running `citation-search` through the [PanCite](PANCITE.md) companion. `create-poster`, `create-slides`, and `export-latex` declare no rendering or compilation effect: they emit source and hand back an author command. The decision record is [ADR 0001](adr/0001-hybrid-tool-execution.md) and its amendment.

PanCode narrows each prompt's turn to the tools its `allowed-tools` names. PanCode recipes retain the supported mutation-report and verifier-report envelopes: a single `panwrite.role-result` validation or check carries serialized portable result JSON in `evidence`, preserving `needs_input`, `blocked`, and failure states. The orchestrator validates that result, handles author input, and redispatches; completion never replaces author approval or artifact readback.

## Validating the PanCode packages

Validate the plugin with `pancode hub validate ./pancode/plugin --json`, which reads it without installing anything and reports each manifest, skill, prompt, agent and playbook diagnostic, and run the desk's package tests with `pancode extensions test pancode/extension`. Native playbook write-boundary validation requires an existing Git checkout; PanWrite never initializes one as a workflow side effect. See [RESEARCH_HANDOFF.md](RESEARCH_HANDOFF.md) for the three-action research bridge.
