# Agent plugin packaging

The generated `pancode/plugin/` directory is PanWrite's Agent Plugins 1.0.0 bundle. Its root `plugin.json` uses the official schema at https://agent-plugins.org/schemas/1.0.0/plugin.schema.json, standard metadata, the stable package name `panwrite`, and conventional `skills/`.

PanCode resource roots and the component graph live under `extensions["dev.pancode"]`, with `compatibility.pancode` set to `>=0.9.0`. Native prompts, agents, and playbooks are under `dev.pancode/`, with the playbooks in `dev.pancode/playbooks/` under the `playbooks` resource key; shared protocol records, schemas, templates, tools, and skills keep their contained paths. Prompts live at `dev.pancode/prompts/panwrite/<action>.md`, so every action is invoked as `/panwrite:<action>` and nothing else, and prompt and agent bodies resolve packaged files through `${pluginRoot}`. The bundle registers no harness tools and ships no MCP server code; its root `mcp.json` declares the separately published PanCite server `pancite`, which PanCode lists but never launches until the operator trusts it (see [PANCITE.md](PANCITE.md)).

On PanCode, `/panwrite:help` is a display-only prompt. Its first fenced block is a static operator reference (start-here sequence, every action with its argument hint and description in workflow order, unavailable actions marked with the blocking capability, and the playbooks), and PanCode prints it without a model call.

Every generated file carries a banner naming its canonical source, and each generated package's `.panwrite-generated.json` authenticates every path with a SHA-256 digest. Never hand-edit these bundles; fix the source or the compiler and regenerate.

## Skills-only installation on other hosts

The repository marketplaces (`.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, and `.github/plugin/marketplace.json`) point directly at `./pancode/plugin`. Claude Code, Codex, and Copilot CLI can install that portable Agent Plugin straight from the repository. They load its seven skills only: no `/panwrite:` slash commands, no role agents, no playbooks, and no writing desk. A skill stops at any capability the host lacks. [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md#skills-only-hosts) records the observed checks.

## PanCode installation and compatibility

PanWrite ships to PanCode as two packages, this plugin and the writing desk extension in `pancode/extension/`, and both require PanCode `>=0.9.0`. PanWrite ships no npm installer; PanCode installs both packages itself. Install the plugin first:

```bash
pancode hub install plugin:panwrite
pancode hub install extension:panwrite
```

Until the PanCode hub lists `panwrite`, install the two directories from a checkout with `pancode hub install ./pancode/plugin --user` and `pancode extensions install ./pancode/extension --user`, or `--project` for project scope. Previews can use `pancode hub install --dry-run`. Install the desk too: the plugin alone runs no PanCode extension code and keeps its prompt fallbacks, and `pancode hub import` brings in a plugin with foreign trust.

PanCode holds a project's plugins and extensions until the operator trusts that project's package state, and PanWrite does not grant that trust; run `pancode config trust plugins` and then `/reload hub` in a running session, and `pancode config trust extensions` for the desk.

PanCode owns integrity, provenance, drift, enable/disable and removal for the installed packages: `pancode hub drift plugin:panwrite`, `pancode hub enable|disable plugin:panwrite`, `pancode extensions enable|disable panwrite`, and `pancode hub remove plugin:panwrite` with `pancode hub remove extension:panwrite`. Runtime skills can be listed with `pancode hub skills --all --json`. An install made by the 1.0.0 npm installer is removed with the same commands; then delete the `.panwrite-version` receipt it left in PanCode's configuration directory.

## Research execution boundaries

A discovered route is not necessarily executable. Action availability on PanCode is in [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md#action-availability); an unavailable action returns `PANWRITE_ACTION_UNAVAILABLE`.

The research routes that are available on PanCode are bound, not merely advertised. `tool.execute` means exactly one command, the generated `tools/panwrite-tool.js` dispatcher, which resolves a logical tool id from `protocol/tools.json`, bounds every argument, and prints JSON. It is bound to `bash` on PanCode. `list` prints each command's declared effects, and `--offline` (or `PANWRITE_TOOL_OFFLINE=1`) makes the dispatcher refuse any command whose effects include `network.*`. PanCode's `network.search` binding is that same dispatcher running `citation-search` through the [PanCite](PANCITE.md) companion. `create-poster`, `create-slides`, and `export-latex` declare no rendering or compilation effect: they emit source and hand back an author command. The decision record is [ADR 0001](adr/0001-hybrid-tool-execution.md) and its amendment.

PanCode narrows each prompt's turn to the tools its `allowed-tools` names. PanCode recipes retain the supported mutation-report and verifier-report envelopes: a single `panwrite.role-result` validation or check carries serialized portable result JSON in `evidence`, preserving `needs_input`, `blocked`, and failure states. The orchestrator validates that result, handles author input, and redispatches; completion never replaces author approval or artifact readback.

## Validating the PanCode packages

Validate the plugin with `pancode hub validate ./pancode/plugin --json`, which reads it without installing anything and reports each manifest, skill, prompt, agent and playbook diagnostic, and run the desk's package tests with `pancode extensions test pancode/extension`. Native playbook write-boundary validation requires an existing Git checkout; PanWrite never initializes one as a workflow side effect. See [RESEARCH_HANDOFF.md](RESEARCH_HANDOFF.md) for the three-action research bridge.
