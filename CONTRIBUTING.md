# Contributing to PanWrite

PanWrite is an academic-research and writing protocol that runs on PanCode. Contributions are welcome across workflows, project schemas, Agent Skills, specialist roles, the PanCode desk, documentation, and tests.

## Before you start

- Open an issue for behavior changes that affect the public action catalog, project protocol, or compatibility claims.
- Never test against your normal PanCode profile. Use disposable PanCode roots and a disposable fixture project.
- Treat `protocol/` and `hosts/pancode/` as the source of truth and `pancode/` as generated output.
- Preserve user-authored worktree changes and unrelated files.
- Do not publish packages, push branches, register personal marketplaces, or modify a user's normal client configuration as part of a development test.

## Development setup

PanWrite requires Node.js 20 or newer and has no runtime package dependencies.

```bash
git clone https://github.com/YOUR_USERNAME/panwrite.git
cd panwrite
npm test
```

Useful commands:

```bash
npm run build:adapters       # Regenerate the PanCode plugin and extension
npm run check:adapters       # Fail if generated output is stale
npm run test:protocol        # Catalog, workflows, roles, schemas, skills, compiler
npm run test:compatibility   # Package structure, content lint, dry-run wiring, feature checks
npm test                     # All of the above
```

## Architecture and ownership

The repository has these layers:

```text
protocol/
  actions/                  machine-readable action contracts
  workflows/                canonical host-neutral workflow prose
  skills/                   seven standard Agent Skills
  roles/                    eleven semantic specialist contracts
  project/                  portable .planning v1 schemas and templates
  catalog.json              stable public action/skill inventory
  effects.json              effect and capability vocabulary
  tools.json                exact portable-tool allowlist

hosts/pancode/              human-edited source of the PanCode desk extension

bin/lib/
  adapter-compiler.js       deterministic compiler for the two PanCode packages
  bib-*.js, citation-*.js   the bundled bibliography and citation tools

pancode/                    generated PanCode packages; do not hand-edit
  plugin/                   the Agent Plugins 1.0.0 bundle PanCode's hub installs
  extension/                the PanCode desk extension built from hosts/pancode/

.claude-plugin/, .agents/, .github/plugin/
                            repository-root marketplaces through which Claude Code,
                            Codex and Copilot CLI install pancode/plugin for its skills

evaluation/campaign/        run.js, its fixture project and scripted author, for comparing models

test/                       contract and regression tests
```

Canonical changes flow in one direction:

```text
protocol source → adapter compiler → pancode/* → isolated native validation
```

Generated files carry a compiler provenance marker and are authenticated by `.panwrite-generated.json` inventories. A generated output may be inspected or tested, but its fix belongs in the canonical source or compiler. Run the compiler once after the source change and commit its complete output.

## Adding or changing an action

The stable public namespace contains the `panwrite:<action>` aliases listed in `protocol/catalog.json`. To add or change one:

1. Add or edit `protocol/actions/<action>.json`.
2. Add or edit `protocol/workflows/<action>.md`.
3. Assign an academic action to exactly one skill in `protocol/catalog.json`; product operations remain outside default skill trigger space.
4. Update the owning skill's `references/actions.md` and, when the trigger boundary changes, its `SKILL.md` description.
5. Declare every read, output mode, delegation, capability, tool, effect, and user gate exactly. An update or deletion must read the target first.
6. Use logical `project://`, `protocol://`, `role://`, and `panwrite://tools/` URIs. Do not embed a workstation path, client home, concrete model, or vendor tool name in canonical content.
7. Run `npm run build:adapters` once.
8. Run `npm run test:protocol` and `npm run check:adapters`.

Do not add a hand-maintained prompt or agent body. The compiler owns native syntax, resource roots, frontmatter, command namespaces, argument placeholders, and relevant action/schema/template binding.

## Changing project state

Portable control state lives in versioned JSON records under `.planning/`; authored manuscripts, context, research, plans, reviews, summaries, and deliverables retain their natural formats and are linked from those records.

When changing the project protocol:

- Update the relevant schema and minimal valid template together.
- Keep objects closed with `additionalProperties: false` unless a documented extension point requires otherwise.
- Preserve stable identifiers, revision rules, timestamps, cross-record references, and logical-URI containment.
- Extend positive and negative fixtures in `test/project-protocol.test.js`.
- Never infer v1 state from legacy `PROJECT.md`, `ROADMAP.md`, or `STATE.md` files.
- Implement checkpoints as portable records and immutable hashed archives, not Git commits, tags, resets, branches, or worktree movement.

## Skills and specialist roles

Skills follow the Agent Skills standard:

- `SKILL.md` has valid `name` and trigger-focused `description` frontmatter.
- Keep the main skill concise; place action detail in `references/actions.md`.
- Avoid vendor names, absolute paths, and hidden state assumptions.
- Keep each academic action uniquely owned.
- Store OpenAI UI metadata in `agents/openai.yaml` when present.

Roles are semantic contracts, not vendor-specific agent recipes. Each role must declare purpose, capability classes, inputs, procedure, boundaries, and the `panwrite.role-result/v1` return contract. A role never prompts the user directly; unresolved judgment returns through its structured result.

## Adapter compiler changes

Compiler output must be deterministic across machines and isolated homes. Adapter changes must preserve:

- one `panwrite:<action>` prompt per catalog action;
- all seven skills and eleven roles;
- PanCode prompt syntax and invocation-argument forwarding;
- contained resource references with no unresolved include;
- exact, fail-closed generated inventories and stale-file cleanup;
- only the tools declared by `protocol/tools.json`;
- plugin and extension manifests that PanCode's validators accept, and no top-level directory Claude Code or Copilot CLI would auto-scan;
- no incidental network, VCS, package-publish, or profile mutation behavior.

Update `test/adapter-compiler.test.js` for a new invariant. Never loosen a test merely to accept nondeterminism or a broader permission projection.

## Native validation

Static tests are the minimum. Before advertising a host as verified, validate the generated packages with that host's own CLI under an isolated home. Record exact client/model versions and distinguish discovery, static validation, and paid model evaluation.

Never copy or expose credentials in logs. If an isolated credential store is necessary, use restrictive permissions, verify normal-profile hashes before and after the run, and securely remove copied credentials. See `docs/HOST_CAPABILITIES.md` and `docs/BUILD_AND_RELEASE.md` for the current matrix and release procedure.

## Pull requests

Before opening a PR:

1. Run `npm run check:adapters`.
2. Run `npm test` for code or protocol changes.
3. Check `git diff --check`.
5. Describe canonical sources changed, generated outputs affected, tests run, compatibility implications, and any deliberate deferral.

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(optional-scope): <imperative description>
```

Common types are `feat`, `fix`, `docs`, `refactor`, `test`, and `chore`. Useful scopes include `protocol`, `skills`, `adapters`, `pancode`, `tools`, `safety`, and `release`. A scope is encouraged when it makes the ownership boundary clearer, but is not required.

## Questions and responsible reports

- Use [Discussions](https://github.com/panmorphic/panwrite/discussions) for design questions.
- Search existing [Issues](https://github.com/panmorphic/panwrite/issues) before filing a report.
- Do not include credentials, unpublished manuscripts, private bibliographies, or isolated live-test traces in an issue.

Thank you for helping make rigorous academic workflows portable across agent platforms.
