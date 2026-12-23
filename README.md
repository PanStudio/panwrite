<div align="center">

<img src="https://raw.githubusercontent.com/panmorphic/panwrite/main/assets/panwrite-banner.jpg" alt="PanWrite Banner" width="600">

# PanWrite

**Write the paper.**

Also: Proposal. Presentation. Poster.

Human-guided research and writing workflows for AI coding agents.

</div>

PanWrite gives your coding agent one portable academic method: interview the
author, map the evidence, record decisions, build an outline, plan and draft
one section at a time, review it, and resume later from durable state. You keep
the scientific judgment. The agent keeps the bookkeeping and does bounded jobs.

It runs on [PanCode](https://github.com/panmorphic/pancode) as two packages a
deterministic compiler builds from one protocol: an
[Agent Plugins 1.0.0](https://agent-plugins.org) plugin with the skills,
prompts, role agents and playbooks, and the writing desk extension that runs
the gates, records and write guard in code. The plugin's seven skills also
install directly in Claude Code, Codex and Copilot CLI. PanWrite 1.0.0 was the
last npm release; WTF-P releases up to 0.9.1 stay on npm under the old `wtf-p`
package name.

**Literature search runs through PanCite:** `citation-search --backend=pancite`
queries Crossref, DataCite and Europe PMC by default, plus explicitly selected academic
APIs, through the [PanCite](docs/PANCITE.md) MCP server. Results keep their source
evidence and stay candidates. PanCite is a separate Python package
(`pip install pancite==0.5.0`) that PanWrite never installs for you; without it the
research actions run no search. Research actions reach it on PanCode only: the
skills-only installs on Claude Code, Codex and Copilot CLI bind no `tool.execute`,
so they run no bundled tool.

The plugin's root `mcp.json` declares PanCite as the MCP server `pancite`,
launched as `uvx --from pancite==0.5.0 pancite --no-env-file`. PanCode never
starts it until the operator trusts it, but a host that auto-starts a plugin's
MCP servers will launch that `uvx` command when it installs the plugin.

## Install on your agent

**On PanCode, with PanCode's hub.** PanWrite ships to PanCode as two packages:
the Agent Plugin in `pancode/plugin/` and the writing desk extension in
`pancode/extension/`. PanCode installs both, pins them by digest and reviews
the desk's capability envelope:

```bash
pancode hub install plugin:panwrite
pancode hub install extension:panwrite
```

To run a development checkout instead, install the same two packages from it:

```bash
git clone https://github.com/panmorphic/panwrite && cd panwrite
pancode hub install ./pancode/plugin --user
pancode extensions install ./pancode/extension --user
```

Both packages declare `pancode: ">=0.9.0"`, and PanCode itself requires
Node.js 22.19 or newer. Remove them with `pancode hub remove plugin:panwrite`
and `pancode hub remove extension:panwrite`. An install made by the 1.0.0 npm
installer is removed the same way; then delete the `.panwrite-version` receipt
it left in PanCode's configuration directory.

**Skills on Claude Code, Codex and Copilot CLI.** Their plugin managers read
a marketplace straight from this repository and install the Agent Plugin in
`pancode/plugin/` itself. They load its seven skills; the slash commands, role
agents, playbooks and the desk are PanCode's:

```bash
claude plugin marketplace add panmorphic/panwrite && claude plugin install panwrite@panwrite
codex plugin marketplace add panmorphic/panwrite && codex plugin add panwrite@panwrite
copilot plugin marketplace add panmorphic/panwrite && copilot plugin install panwrite@panwrite
```

The commands and what each host loaded are recorded in
[Host capabilities](docs/HOST_CAPABILITIES.md).

## Moving from PanStudio

The GitHub organization PanStudio is now panmorphic; you need these steps if
you installed PanWrite from `PanStudio/panwrite`, or with npm as
`@panstudio/panwrite` or `wtf-p`.

**Claude Code, Codex and Copilot CLI.** Remove the plugin and the old
marketplace first. Both marketplaces are named `panwrite`, so adding the new
one fails while the old one is registered:

```bash
claude plugin uninstall panwrite@panwrite && claude plugin marketplace remove panwrite && claude plugin marketplace add panmorphic/panwrite && claude plugin install panwrite@panwrite
codex plugin remove panwrite@panwrite && codex plugin marketplace remove panwrite && codex plugin marketplace add panmorphic/panwrite && codex plugin add panwrite@panwrite
copilot plugin uninstall panwrite@panwrite && copilot plugin marketplace remove panwrite && copilot plugin marketplace add panmorphic/panwrite && copilot plugin install panwrite@panwrite
```

**npm installs.** The npm installer's own `uninstall` command removes the files
it put into an agent. Run it for each agent you installed to (`claude` below is
an example), then install from the marketplace as shown under
[Install on your agent](#install-on-your-agent):

```bash
npx @panstudio/panwrite@1.0.0 uninstall claude --yes
npx wtf-p@0.9.1 uninstall claude --yes
```

If you installed either package globally, also run
`npm uninstall -g @panstudio/panwrite wtf-p`.

## Sixty-second start

```bash
pancode hub install plugin:panwrite && pancode hub install extension:panwrite
cd /path/to/your-paper-or-proposal
pancode --autonomy yolo
```

```text
/panwrite:help
/panwrite:new-paper I am preparing a research proposal on reproducible scientific workflows. Interview me before deciding the scope, claims, evaluation, team, budget, or timeline. Use only the evidence I provide and mark unknowns instead of inventing citations.
```

The agent interviews you, previews the five initial project records, and waits
for your approval before writing anything. PanCode has two autonomy levels,
`default` and `yolo`; `yolo` removes PanCode's approval cards, while every PanWrite
gate and interview question still waits for you, because PanWrite asks them as
questions only you may answer. Every host uses the same
`/panwrite:<action>` names except Codex, which exposes the same actions through
seven native skills: mention `$panwrite-start-project` and ask for the
`new-paper` action with the same brief.

On PanCode, one command then carries the project forward:

```text
/panwrite:advance            run the next actions until a decision is yours
```

The desk picks each step from the project records, by the same ladder
`/panwrite:progress` reports, and arms its write guard for that action alone. It
stops at the first gate only you can answer, asks it, and continues after your
answer; a gate you keep pending ends the run. In the desk, `Ctrl+G A` starts
it, `Ctrl+G C` answers the pending gate and `Ctrl+G V` validates the records.
Any step you want to run yourself moves one action at a time:

```text
/panwrite:map-project        inventory the materials you supplied
/panwrite:create-outline     argument, dependencies, exact word budget, for approval
/panwrite:discuss-section    capture your intent for one section
/panwrite:plan-section       one checked, executable plan
/panwrite:write-section      draft only from the approved plan and evidence
/panwrite:review-section     independent review, findings recorded, nothing rewritten
/panwrite:pause-writing      durable handoff; quit the client
/panwrite:resume-writing     a fresh process picks up from disk
```

See [Getting started](docs/GETTING_STARTED.md) for launching, isolated
profiles, and troubleshooting.

## What it writes

Four document types share the same action set and differ in their scaffold:

| Workflow | Scaffold | Entry actions |
| --- | --- | --- |
| Paper (article, conference, review, thesis chapter) | `protocol/templates/paper-outline.md` | `new-paper`, `create-outline` |
| Grant proposal (solicitation-driven) | `protocol/templates/grant-proposal-outline.md` | `new-paper`, `create-outline`; see the [proposal workflow](docs/PROPOSAL_WORKFLOW.md) |
| Poster | `protocol/templates/poster.md` | `create-poster` |
| Presentation | `protocol/templates/slides.md` | `create-slides` |

The catalog has 37 stable actions across seven skills: start a project,
research the literature, plan a section, write a section, review the
manuscript, manage the project, and deliver. Availability is decided by the
generated `compatibility/action-availability.json`, and an unavailable action
returns `PANWRITE_ACTION_UNAVAILABLE` instead of improvising:

| Host | Available | Fails closed |
| --- | ---: | --- |
| PanCode | 32 / 37 | `contribute`, `report-bug`, `request-feature` (no `external.issue` binding); `remove-section` (no `filesystem.delete`); `update` (no `package.update`) |

`advance` also needs the desk, whose driver is its `workflow.drive` binding.
Claude Code, Codex and Copilot CLI load only the seven skills, which follow
the same method and stop at any capability their host lacks.

Where the research routes are available, `tool.execute` authorizes exactly one
command, the bundled `tools/panwrite-tool.js` dispatcher over five bibliography
and citation tools. On PanCode at `yolo` autonomy, `research-gap` can search free no-key
public indexes through PanCite without another approval for each bounded
query. An operator-configured read-class PanCite MCP connection is preferred
when the PanCode build supports it. Other network routes keep their author gate;
see [PanCite setup](docs/PANCITE.md).

## What it will not do

- It does not write without you. Outline, plan, write, review, and delivery
  gates are on by default, and a gate is crossed only through the host's real
  interaction tool, never by silence or a model's own recommendation.
- It does not invent evidence. Sources and evidence are separate records with
  provenance; a missing citation stays missing.
- It does not render or compile. `create-poster`, `create-slides`, and
  `export-latex` emit source and hand you the render or compile command.
- It does not submit. `submit-milestone` writes a local archive, not a
  submission to a funder, journal, or service.
- It does not touch Git or publish. No PanWrite action initializes, commits,
  branches, pushes, tags, or publishes as a side effect.
- It does not claim more than it has observed. Native discovery and its
  limits are recorded in [Host capabilities](docs/HOST_CAPABILITIES.md).

## How it is built

One protocol, one compiler, two packages. Humans edit `protocol/` and
`hosts/pancode/`; the compiler owns every file under `pancode/`, authenticates
each package with a SHA-256 inventory, and fails closed when PanCode cannot
bind a capability an action requires.

```mermaid
flowchart LR
  P["protocol/<br/>37 action contracts, 37 workflows,<br/>11 roles, 7 skills, .planning v1 schemas,<br/>templates, tools.json"] --> C["adapter compiler<br/>bin/lib/adapter-compiler.js"]
  C --> B["pancode/plugin · pancode/extension<br/>Agent Plugins 1.0.0 bundle<br/>and the PanCode desk"]
  B --> I["pancode hub install<br/>plugin:panwrite · extension:panwrite"]
  B --> S["Claude Code · Codex · Copilot CLI<br/>repository marketplaces, skills only"]
```

Project memory lives in the paper directory: control records under
`.planning/` (project, config, state, decisions, outline, sources, evidence,
sections, checkpoints, validations) and manuscript artifacts under `paper/`.
Another process resumes from those files rather than from chat history.

## Learn more

- [Documentation index](docs/README.md)
- [Getting started](docs/GETTING_STARTED.md)
- [Host capabilities and verification commands](docs/HOST_CAPABILITIES.md)
- [Proposal workflow](docs/PROPOSAL_WORKFLOW.md)
- [Packaging and the PanCode plugin lifecycle](docs/AGENT_PLUGIN.md)
- [Building and releasing](docs/BUILD_AND_RELEASE.md)
- [Changelog](CHANGELOG.md) and [Contributing](CONTRIBUTING.md)

## Citing

To cite PanWrite in your work, use GitHub's **Cite this repository** button on [the repository page](https://github.com/panmorphic/panwrite). It gives APA and BibTeX entries from the repository's `CITATION.cff`.

<div align="center">

**No more excuses. Ship the paper.**

</div>

Part of Panmorphic. Questions: contact@pancode.dev
