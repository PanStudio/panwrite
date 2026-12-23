# Host capability matrix

PanCode is PanWrite's native host. PanWrite compiles its canonical `protocol/` sources and `hosts/pancode/` desk sources into two PanCode packages: the Agent Plugin at `pancode/plugin` and the writing desk extension at `pancode/extension`. PanWrite ships no MCP server code and no npm installer; the Agent Plugin's root `mcp.json` only declares the separately published PanCite server (see [PANCITE.md](PANCITE.md)), and PanCode installs and manages both packages itself.

The repository marketplaces (`.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, and `.github/plugin/marketplace.json`) point directly at `./pancode/plugin` so Claude Code, Codex, and Copilot CLI can load the seven portable Agent Skills without a separate vendor envelope.

## PanCode 0.9.0

PanWrite installs into PanCode 0.9.0 or newer as two packages that PanCode installs itself: the Agent Plugin `pancode/plugin` through `pancode hub`, and the writing desk `pancode/extension` through `pancode extensions`. Both declare `pancode: ">=0.9.0"`, in `extensions["dev.pancode"].compatibility` of `plugin.json` and in `compatibility` of `pancode-extension.yaml`. Native discovery is not yet recorded in this document; in a disposable PanCode profile the commands are:

```bash
pancode hub validate ./pancode/plugin
pancode extensions validate ./pancode/extension
pancode extensions test ./pancode/extension
pancode hub install ./pancode/plugin --user && pancode extensions install ./pancode/extension --user
pancode hub list --kind plugin --json
pancode hub inspect plugin:panwrite --user --json
pancode extensions list --user --json
pancode hub skills --all --json
pancode agents
pancode playbook validate panwrite-plan-section && pancode playbook graph panwrite-plan-section --json
pancode run '/panwrite:help'
pancode hub remove extension:panwrite && pancode hub remove plugin:panwrite
```

See [AGENT_PLUGIN.md](AGENT_PLUGIN.md#validating-the-pancode-packages) for validating the packages without installing them.

Format facts, from PanCode's plugin and extension guides:

- A plugin carries content only: skills, prompts, agents, and playbooks. PanCode does not execute plugin hooks; hooks, runtime tools, and slash commands belong to an extension. PanWrite's write guard, record tools, and `advance` driver therefore live in the desk extension.
- Prompts load from `dev.pancode/prompts/panwrite/<action>.md` and run as `/panwrite:<action>`. A prompt's `allowed-tools` narrows the expanded turn to the tools it names, and `delegated-tools` caps its workers. `help` is `display-only`, so `pancode run '/panwrite:help'` prints it without a model call.
- The desk manifest declares the slash commands `desk`, `progress`, `help`, `check-todos`, `checkpoints`, and `validate`, and eight execute tools (`record`, `status`, `read_record`, `readiness`, `measure_section`, `archive`, `next_step`, `gate`) that reach the model as `extension_panwrite__<tool>`. Its only filesystem write permission is `.planning`, with no exec or network permission.
- Playbooks run with `pancode fleet run <playbook> --var section=<section-id>`. Fleet write boundaries require a Git repository in which the declared directories are not ignored.
- PanCode holds project-scope plugins and extensions until the operator trusts the project's package state with `pancode config trust plugins` (then `/reload hub`) and `pancode config trust extensions`. PanCode reports that hold and PanWrite does not grant trust.

## Action availability

Action availability exists for PanCode only, derived from `pancode/plugin/compatibility/action-availability.json` (37 catalog actions). An unavailable action is compiled to a `PANWRITE_ACTION_UNAVAILABLE` stub without its workflow, arguments, or tools.

| Target | Available | Unavailable (blocking capability) |
| --- | ---: | --- |
| `pancode` (`pancode/plugin`) | 32 / 37 | `contribute` (`external.issue`, `vcs.branch`, `vcs.commit`), `remove-section` (`filesystem.delete`), `report-bug` (`external.issue`), `request-feature` (`external.issue`), `update` (`package.update`) |

`tool.execute` is bound to `pancode:bash`, authorizing only the generated `tools/panwrite-tool.js` dispatcher. `network.search` is bound to that dispatcher running `citation-search` through the [PanCite](PANCITE.md) companion (or the PanCite MCP server `pancite` through `gateway`, once the operator trusts the plugin's declaration or configures their own). To inspect the compiled availability file directly:

```bash
node -e 'const j=require("./pancode/plugin/compatibility/action-availability.json");console.log("pancode",j.actions.filter(a=>a.status==="available").length+"/"+j.actions.length,j.actions.filter(a=>a.status!=="available").map(a=>a.id+"("+a.unavailableCapabilities.join(",")+")").join(" "))'
```

## Skills-only hosts

The repository marketplaces (`.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, and `.github/plugin/marketplace.json`) point at `./pancode/plugin`, the portable Agent Plugin. Observed on 2026-12-01 in disposable profiles, with each marketplace added from a local copy of the repository tree rather than from GitHub:

- **Claude Code 2.1.333**: `claude plugin validate` passes for both the marketplace and the plugin. `claude plugin marketplace add` and `claude plugin install panwrite@panwrite` installs the plugin with `Skills (7)` and `Agents`, `Hooks`, and `MCP` at `0`.
- **Codex 0.163.0**: `codex plugin marketplace add` followed by `codex plugin add panwrite@panwrite --json` installs version `1.0.0` from the root `plugin.json`, reported as installed and enabled, with 7 skills.
- **Copilot CLI 1.0.118**: `copilot plugin marketplace add` followed by `copilot plugin install panwrite@panwrite` reports `Installed 7 skills`.

Exact install commands:

```bash
claude plugin marketplace add panmorphic/panwrite && claude plugin install panwrite@panwrite
codex plugin marketplace add panmorphic/panwrite && codex plugin add panwrite@panwrite
copilot plugin marketplace add panmorphic/panwrite && copilot plugin install panwrite@panwrite
```

These three hosts get the seven skills only: no `/panwrite:` slash commands, no role agents, no playbooks, and no writing desk. A skill stops when it reaches a capability that the host lacks.

## Spec compliance

`pancode/plugin/plugin.json` validates against `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json`. The schema was fetched on 2026-09-09 and is byte-identical (sha256 `0a4aad95…`) to the vendored copy at `test/fixtures/agent-plugin-1.0.0.schema.json`, which `test/adapter-compiler.test.js` uses. The root schema allows `$schema`, `name`, `version`, `description`, `author`, `homepage`, `repository`, `license`, `keywords`, and `extensions`; PanCode-specific data lives under the reverse-domain key `extensions["dev.pancode"]`.

Provenance: every generated file carries a `Generated by PanWrite adapter compiler v5 from protocol/<source>` (or `hosts/pancode/<source>`) banner naming its canonical source, and each generated package's `.panwrite-generated.json` records the SHA-256 of every generated path and a `sourceHash` over the package. `pancode/plugin` and `pancode/extension` are compiled from `protocol/` and `hosts/pancode/` by `bin/lib/adapter-compiler.js`.
