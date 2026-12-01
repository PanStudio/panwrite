# Getting started with PanWrite 1.1.0

PanWrite installs a portable academic workflow into PanCode. It does not install PanCode, submit a paper, or run an entire research project in the background. You invoke one bounded action at a time; the agent interviews you where author judgment is required, previews consequential changes, and records approved state under the project root.

> **The scientist stays in the loop.** PanWrite does not autonomously run a paper or proposal from idea to submission. You invoke each bounded action. The agent interviews you, previews consequential changes, and waits at the gates recorded in `.planning/config.json` (outline, plan, write, review, and delivery are enabled by default). Author decisions are stored separately from model inference.

The same action set covers the four document types PanWrite scaffolds from `protocol/templates/`: a paper, a grant proposal, a conference poster, and a talk. For a worked grant-writing example, continue with the [proposal workflow](PROPOSAL_WORKFLOW.md). The full documentation set is indexed in [docs/README.md](README.md).

## Requirements

- PanCode 0.9.0 or newer (which requires Node.js 22.19 or newer). PanCode installs PanWrite itself as two packages: the workflow plugin and the writing desk extension.
- A real paper or proposal directory. Start PanCode from that directory so the project root and allowed resources are unambiguous.
- Source material you are authorized to use. Put solicitations, papers, notes, data descriptions, and existing drafts inside the project before asking PanWrite to map them.

## Install PanWrite in PanCode

PanCode is PanWrite's native host and installs both packages itself. There is no npm installer for PanWrite. From the PanCode hub:

```bash
pancode hub install plugin:panwrite
pancode hub install extension:panwrite
```

Until the PanCode hub lists `panwrite`, install both packages from a checkout:

```bash
git clone https://github.com/PanStudio/panwrite && cd panwrite
pancode hub install ./pancode/plugin --user
pancode extensions install ./pancode/extension --user
```

## Skills on Claude Code, Codex and Copilot CLI

The repository marketplaces (`.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json`, and `.github/plugin/marketplace.json`) point directly at `./pancode/plugin`, the portable Agent Plugin:

```bash
claude plugin marketplace add PanStudio/panwrite && claude plugin install panwrite@panwrite
codex plugin marketplace add PanStudio/panwrite && codex plugin add panwrite@panwrite
copilot plugin marketplace add PanStudio/panwrite && copilot plugin install panwrite@panwrite
```

These three hosts get the seven skills only: no `/panwrite:` slash commands, no role agents, no playbooks, and no writing desk. A skill stops when it reaches a capability that the host lacks. See [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md#skills-only-hosts) for observed installation checks.

## Launch and invoke PanWrite

Start PanCode from the project directory after installation:

```bash
cd /path/to/proposal
pancode --autonomy yolo
```

PanCode exposes the `/panwrite:<action>` namespace and nothing else. Start a new project with `/panwrite:new-paper <exact brief>`, then continue step by step or run `/panwrite:advance` to drive the project to the next gate that only you can answer.

## Initialize before mapping

PanWrite uses `.planning/project.json` to distinguish an initialized v1 project.

- If `.planning/project.json` does **not** exist, invoke `new-paper` first, even when the directory already contains a manuscript. The action inspects existing materials, interviews you, and previews five initial records: `project.json`, `config.json`, `state.json`, `decisions.json`, and `structure/outline.json`.
- If valid v1 state already exists, use `progress` to inspect it and `map-project` to inventory newly supplied materials.

`map-project` reads an existing manifest and state record; it is not a replacement initializer. Do not rename legacy `.planning/*.md` control files to JSON. The v1 records have different schemas and meanings.

A typical supervised start is:

```text
/panwrite:new-paper <venue, purpose, constraints, and exact source boundaries>
/panwrite:map-project Inventory the supplied materials and existing draft.
/panwrite:create-outline Build the argument, dependencies, and exact word budget for my approval.
/panwrite:progress
```

Enter those actions one at a time. Complete the current interview, inspect its preview and persisted result, and cross any applicable author gate before invoking the next action. Do not paste the whole lifecycle as one autonomous request.

Use stable, descriptive section identifiers returned by the approved outline, such as `track-a-fit-significance`, in later commands. Do not assume that a displayed list position such as `1` is the persistent section ID.

## What happens during one action

The main PanWrite orchestrator is responsible for the complete action contract. It should:

1. Preserve the exact invocation arguments and identify the project root.
2. Resolve and validate every required `.planning` record and authored artifact.
3. Load only the owning skill, action, schemas, templates, and role references needed for that action.
4. Preserve locked, deferred, and bounded-discretion author decisions exactly as recorded.
5. Use the client's native interaction mechanism for a declared author gate. Prompt text, silence, a model's own recommendation, or a client autonomy setting is not approval.
6. Delegate only to roles declared by the action, verify each specialist's structured result, and keep the specialist inside its mutation or read-only boundary.
7. Preview the declared mutation, apply it only after the applicable gate, validate the result, and read the persisted records back.
8. Report what actually changed, what did not change, unresolved blockers, and the next safe action.

Specialist agents do narrower work. They do not interview the scientist, reinterpret an unresolved decision, mutate shared state outside their declared artifact, or run Git, a shell, or network tools merely because the host makes those tools available. The slash-command orchestrator owns author interaction and portable-state reconciliation around specialist work.

PanWrite actions must not initialize Git, stage, commit, branch, merge, push, tag, publish, or externally submit as an incidental effect. A client set to Full Auto still has to obey that contract; Full Auto is never evidence that the author approved a PanWrite gate.

## Portable project state

The interoperable source of truth lives in `.planning/`; manuscript prose normally lives in `paper/`:

```text
.planning/
├── project.json
├── config.json
├── state.json
├── decisions.json
├── structure/outline.json
├── sources/*.json
├── evidence/*.json
├── sections/<section-id>/section.json
├── sections/<section-id>/plans/*.md
├── sections/<section-id>/reviews/*.md
├── sections/<section-id>/handoff.md
├── checkpoints/*.json
└── validations/*.json
paper/
└── <authored manuscript artifacts>
```

Source records establish provenance. Evidence records state what a source supports, contradicts, or contextualizes. Decision dispositions have operational meaning:

- `locked`: preserve the author or venue choice until a genuinely authorized replacement is recorded;
- `deferred`: do not resolve the choice or draft through it as though it were settled;
- `discretion`: the agent may choose only within the recorded boundary; and
- `superseded`: retain the historical choice and its provenance while linking the authorized replacement.

Validation records report findings; they do not imply that a change was applied. Handoffs and checkpoints let a new client process resume without hidden conversational memory.

The default config enables confirmation gates for outline, plan, write, review, and delivery. Review `.planning/config.json` as project policy, not as generated boilerplate to ignore.

## PanCode compatibility notes

PanCode installs PanWrite as two packages: a plugin at `<config>/plugins/panwrite/` and a writing desk extension at `<config>/extensions/panwrite/`. PanCode resolves its configuration root from `PANCODE_CONFIG_DIR`, then `$PANCODE_HOME/config`, then `${XDG_CONFIG_HOME:-~/.config}/pancode` on Linux (`~/Library/Application Support/pancode/config` on macOS, `%APPDATA%/pancode/config` on Windows). For a project-scope install under `<working directory>/.pancode`, pass `--project` from the project directory (`pancode hub install plugin:panwrite --project` and `pancode hub install extension:panwrite --project`, or from a checkout, `pancode hub install /path/to/panwrite/pancode/plugin --project` and `pancode extensions install /path/to/panwrite/pancode/extension --project`). Package structure and PanCode ownership are described in [AGENT_PLUGIN.md](AGENT_PLUGIN.md).

Three behaviors are worth knowing before the first install:

- Registration can be checked with `pancode hub inspect plugin:panwrite --user --json` and `pancode extensions list --user --json` (or `--project` for project scope). Both packages should report `valid` at the expected `rootPath` and scope, with no diagnostics beyond PanCode's project trust warning. A package you disabled stays disabled until you run `pancode hub enable plugin:panwrite --user` or `pancode extensions enable panwrite --user` (or `--project`).
- PanCode holds a project's plugins and extensions until you trust that project's package state, and PanWrite does not grant that trust. After a project install, run `pancode config trust plugins` and then `/reload hub` in a running session, and `pancode config trust extensions` for the desk.
- Do not point `pancode hub install` at `<config>/plugins/panwrite` itself. PanCode rejects a source that overlaps its managed destination; install from the hub or from a separate checkout instead. Previews can be inspected with `pancode hub install --dry-run`.

After installing, confirm native discovery:

```bash
pancode --version
pancode hub inspect plugin:panwrite --user --json
pancode hub list --kind plugin --json
pancode extensions list --user --json
pancode hub skills --all --json
pancode agents
pancode playbook list
pancode run '/panwrite:help'
```

`pancode run '/panwrite:help'` prints a static operator card without a model call: the start-here sequence, every action in workflow order with its argument hint, the actions this adapter cannot execute, and the two playbooks. A pre-existing user-level prompt can take precedence over a plugin prompt; `pancode hub components --kind prompt` reports each prompt's source, so the shadowing is visible. Back up and remove a stale prompt deliberately if you want the plugin copy to win. PanWrite will not overwrite it silently.

PanCode has two autonomy levels. `yolo` runs without PanCode's approval cards; `default` asks before calls PanCode cannot classify as routine. PanWrite's author gates are the same at both, so `yolo` is the usual launch:

```bash
cd /path/to/proposal
pancode --autonomy yolo
```

PanCode narrows each PanWrite prompt's turn to the tools its action declares (`allowed-tools`) and caps its workers (`delegated-tools`). Every question PanWrite puts to you is sent as one only you may answer, so PanCode never takes a recommended option for you when a question waits past `safety.unattendedAfterSeconds`; an unanswered one ends the turn instead. The desk's gate interviews never time out. A prompt that starts a PanWrite action in a project begins from the desk's project status, so the action does not reread every record to find its place. Use `default` when you also want PanCode's own approval card before unrecognized commands. The desk's tools reach the model as `extension_panwrite__<tool>`.

`/panwrite:advance` runs the next actions in one turn. The desk, not the model, picks each step from the project records and arms its write guard for that action alone; it stops at the first gate only you can answer, asks it, and continues after your answer. A gate you keep pending, a step that changes nothing, an action this host cannot run, or 24 steps end the run. It never starts a project: run `/panwrite:new-paper` or `/panwrite:map-project` first.

### Optional PanCode playbooks

The two generated playbooks are advanced, operator-invoked PanCode primitives that the fleet runs. Ordinary `/panwrite:*` actions do not invoke them implicitly:

```bash
pancode playbook validate panwrite-plan-section
pancode playbook validate panwrite-draft-review
```

Run a playbook with `pancode fleet run <playbook> --var section=<section-id>` (a model-backed run), and only after the slash orchestrator has established the required approved outline or section plan. The plan playbook runs `panwrite-section-planner` and then the read-only `panwrite-plan-checker`; the draft playbook runs `panwrite-section-writer` and then the read-only `panwrite-section-reviewer`. The workers create bounded artifacts, while the slash orchestrator remains responsible for approval, schemas, checkpoints, and state reconciliation.

PanCode's fleet write-boundary enforcement requires a Git repository in which `.planning/` and `paper/` are observable and not ignored. The playbooks declare those directories with trailing slashes. If preflight cannot observe the boundaries, it fails rather than broaden access or initialize a repository for you.

A project whose `.gitignore` excludes either directory is refused with a `write boundary: '.planning/' is ignored by ...` error. Run `git check-ignore -v .planning paper` to find the rule, and remove it if you use the playbooks. The ordinary `/panwrite:*` actions do not need these directories tracked.

### Isolated PanCode evaluation

Setting only `PANCODE_CONFIG_DIR` changes one destination; it does not isolate PanCode's home, XDG, state, cache, data, and temporary roots, or the sibling-agent roots PanCode reads from your home directory. For a disposable evaluation, put all of them beneath one mode-0700 root and run both PanCode's install commands and the session through the same environment. The config, data, state, and cache directories below are descendants of `PANCODE_HOME`, as the prefix guard requires, and `PANCODE_INTEROP_HOME=none` stops PanCode from reading foreign user roots such as `~/.claude/skills`:

```bash
PANWRITE_PANCODE_SANDBOX="$(mktemp -d /tmp/panwrite-pancode.XXXXXX)"
chmod 700 "$PANWRITE_PANCODE_SANDBOX"
mkdir -p \
  "$PANWRITE_PANCODE_SANDBOX/home/tmp" \
  "$PANWRITE_PANCODE_SANDBOX/home/xdg/config" \
  "$PANWRITE_PANCODE_SANDBOX/home/xdg/data" \
  "$PANWRITE_PANCODE_SANDBOX/home/xdg/state" \
  "$PANWRITE_PANCODE_SANDBOX/home/xdg/cache" \
  "$PANWRITE_PANCODE_SANDBOX/home/pancode/config" \
  "$PANWRITE_PANCODE_SANDBOX/home/pancode/data" \
  "$PANWRITE_PANCODE_SANDBOX/home/pancode/state" \
  "$PANWRITE_PANCODE_SANDBOX/home/pancode/cache"

run_isolated_pancode() {
  env -i \
    PATH="$PATH" \
    TERM="${TERM:-dumb}" \
    LANG="${LANG:-C.UTF-8}" \
    HOME="$PANWRITE_PANCODE_SANDBOX/home" \
    XDG_CONFIG_HOME="$PANWRITE_PANCODE_SANDBOX/home/xdg/config" \
    XDG_DATA_HOME="$PANWRITE_PANCODE_SANDBOX/home/xdg/data" \
    XDG_STATE_HOME="$PANWRITE_PANCODE_SANDBOX/home/xdg/state" \
    XDG_CACHE_HOME="$PANWRITE_PANCODE_SANDBOX/home/xdg/cache" \
    TMPDIR="$PANWRITE_PANCODE_SANDBOX/home/tmp" \
    PANCODE_HOME="$PANWRITE_PANCODE_SANDBOX/home/pancode" \
    PANCODE_CONFIG_DIR="$PANWRITE_PANCODE_SANDBOX/home/pancode/config" \
    PANCODE_DATA_DIR="$PANWRITE_PANCODE_SANDBOX/home/pancode/data" \
    PANCODE_STATE_DIR="$PANWRITE_PANCODE_SANDBOX/home/pancode/state" \
    PANCODE_CACHE_DIR="$PANWRITE_PANCODE_SANDBOX/home/pancode/cache" \
    PANCODE_INTEROP_HOME=none \
    PANCODE_REQUIRE_HOME_PREFIX=1 \
    PANCODE_DISABLE_RETRIEVE_TOOLS=1 \
    "$@"
}

# From the PanCode hub:
run_isolated_pancode pancode hub install plugin:panwrite
run_isolated_pancode pancode hub install extension:panwrite

# Or, until the PanCode hub lists panwrite, from a local checkout:
# run_isolated_pancode pancode hub install /path/to/panwrite/pancode/plugin --user
# run_isolated_pancode pancode extensions install /path/to/panwrite/pancode/extension --user

cd /path/to/disposable-proposal
run_isolated_pancode pancode --autonomy default
```

`env -i` prevents ambient provider keys and unrelated client variables from leaking into the run. The empty profile therefore has no model credentials unless you deliberately configure a PanCode-supported isolated credential mechanism. Never copy, print, or embed credentials in a fixture or evidence trace. Remove the disposable root after preserving any non-secret evidence you need.

## Verify or remove an installation

Use PanCode's native discovery surface to verify an installation: `pancode hub inspect plugin:panwrite --user --json`, `pancode extensions list --user --json`, `pancode hub skills --all --json`, `pancode agents`, and `pancode playbook list`. [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md) records the verification commands for PanCode and the skills-only hosts.

PanCode owns the install, so remove both packages with PanCode's own commands:

```bash
pancode hub remove plugin:panwrite
pancode hub remove extension:panwrite
```

An install made by the 1.0.0 npm installer is removed with the same two commands; then delete the `.panwrite-version` receipt it left in PanCode's configuration directory. Removal removes client resources, not the academic project's `.planning/` or `paper/` data.

## Boundaries of this candidate

PanCode discovers all 37 stable action routes and projects 32 of 37 as available, recorded in `pancode/plugin/compatibility/action-availability.json`. Five actions fail closed with `PANWRITE_ACTION_UNAVAILABLE`: `contribute`, `report-bug`, `request-feature`, `remove-section`, and `update`. Availability is a complete adapter mapping, not a successful model run. [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md) lists each unavailable action and its blocking capability.

Where a research route is available, `tool.execute` authorizes exactly one command, the bundled `tools/panwrite-tool.js` dispatcher. To reach its PanCite backend, invoke `research-gap` for literature discovery or `check-refs` for citation audit (for example, `/panwrite:research-gap related-work Find related work with --backend=pancite --providers=crossref,datacite,europe_pmc` or `/panwrite:check-refs Audit references with --backend=pancite --providers=crossref,datacite,europe_pmc`). `research-gap` on PanCode at `yolo` autonomy may search bounded public metadata through that dispatcher using only free no-key indexes without per-query approval; it still honors offline mode. On a PanCode build with user MCP `actionClass: read` support, it prefers an operator-configured PanCite connection through `gateway`. Other provider choices and `check-refs` still require the declared author network gate; see [PANCITE.md](PANCITE.md). PanCite is installed separately with `pip install pancite==0.4.0`, the version whose `impact` operation `bib-impact` reads. `create-poster`, `create-slides`, and `export-latex` emit source and return the render or compile step as an author handoff; none of them runs a renderer or LaTeX. `submit-milestone` creates a reproducible local archive; despite its historical command name, it does not submit to a journal, funder, or external service.

If an action returns `PANWRITE_ACTION_UNAVAILABLE`, do not ask the model to improvise around the refusal. If a project has materials but no portable manifest, initialize it with `new-paper` before `map-project`. If records disagree, stop, preserve them, and use `progress` or `verify-work` to inspect the mismatch before approving a repair. Deny and stop an unexpected shell, network, Git, broad-filesystem, or external-service request.

See [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md) for exact client observations and their limits, and the [portable project protocol](../protocol/project/README.md) for record-level invariants.
