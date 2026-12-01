# Importing a research workflow into PanWrite

A research plugin can hand its results to PanWrite through three separate public actions. Keep research artifacts in their authored format and location. Only PanWrite's actions create or update portable `.planning/` records, after their declared gates. The spelling below is the canonical namespace; use the host's matching command or the `panwrite-start-project` skill with an explicit action request.

1. `panwrite:new-paper`: provide the document type, working title, core argument, audience, venue constraints, known findings, limitations, exclusions, author decisions, and open questions. When materials already exist, explicitly choose initialization first. PanWrite interviews the author and previews five records before writing. An existing manifest stops initialization; inspect that project instead of overwriting it.
2. `panwrite:map-project`: provide an explicit list of contained, project-relative material paths, source metadata, inspection depth, provenance, claim interpretations, locators, and uncertainty. Explicitly include hidden `.research/` material when intended. Mapping is local and does not upload, rewrite, or move the files. Repeat mapping reads existing records, preserves stronger verification and curated annotations, reports identity collisions, and reconciles manifest material/manuscript indexes without dropping existing entries.
3. `panwrite:create-outline`: provide structural preferences and unresolved author choices grounded in the mapped records. The orchestrator delegates structural work, handles requests for author input, and obtains approval of the outline and decision diffs. Section word targets must sum exactly to the approved target.

## Host invocation spelling

On PanCode, PanWrite's native host, every action uses the `/panwrite:<action>` namespace and nothing else. Append the corresponding payload after each command and run each step separately:

- Initialize: `/panwrite:new-paper`
- Map supplied research: `/panwrite:map-project`
- Create outline: `/panwrite:create-outline`

If `./pancode/plugin` is installed directly as a skills-only plugin on Claude Code, Codex, or Copilot CLI through the repository marketplace, invoke the `panwrite-start-project` skill with the explicit action name and payload; those hosts do not expose `/panwrite:` slash commands or role agents.

A handoff should contain three paste-ready payloads, each usable separately. For example:

```text
Action: panwrite:new-paper
Initialize first, then offer mapping. Write a research article for [audience].
Contribution: [claim]. Evidence available: [observations].
Limitations and unresolved choices: [items]. Interview me before initialization.
```

```text
Action: panwrite:map-project
Inspect only .research/data/paper-notes.md and .research/results/measurements.csv
inside this project. Hidden .research material is explicitly included.
Source identity/provenance: [author-supplied metadata and inspection depth].
Claim interpretations: [claim, source locator, relation, uncertainty].
Preserve provisional status where identity or findings have not been verified.
```

```text
Action: panwrite:create-outline
Use the mapped evidence to propose [structure and word target].
Keep [locked choice]; ask me to resolve [open choice]. Preview the full diff.
```

Structured bibliography parsing requires an exact declared parser binding. The current `map-project` action has no such binding and reports that structured parsing as unavailable; do not substitute shell execution or fabricate missing identity fields. Author-provided narrative source metadata remains usable. The follow-on research routes `research-gap`, `analyze-bib`, and `check-refs` are available on PanCode, where `tool.execute` is bound to the bundled `tools/panwrite-tool.js` dispatcher and nothing else; see [HOST_CAPABILITIES.md](HOST_CAPABILITIES.md).

No bridge initializes Git, commits research, creates Git-tag checkpoints, or writes legacy `.planning/PROJECT.md`. Research checkpoint archives and task completion do not substitute for PanWrite author gates or readback.
