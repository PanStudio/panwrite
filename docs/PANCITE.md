# PanCite companion

PanCite supplies source-backed scholarly discovery to PanWrite. PanWrite owns the writing
workflow, approval gates and durable project state; PanCite owns provider queries,
metadata normalization, provenance and deterministic citation export. The integration
shipped in `wtf-p@0.7.0` as an optional backend and is now PanWrite's only scholarly
search: `citation-search` has no other backend. PanCite itself is a separate Python
package that PanWrite never installs, registers or updates.

## Install the companion

Install Python 3.11+ and PanCite 0.5.0 into an environment you control:

```bash
python3 -m venv ~/.local/share/pancite
~/.local/share/pancite/bin/pip install pancite==0.5.0
~/.local/share/pancite/bin/pancite-panwrite --check
```

`uv tool install pancite==0.5.0` is an equivalent route. The check launches a
real MCP stdio server and lists provider configuration without querying an API.
PanWrite runs `pancite-panwrite` from `PATH`, or the absolute executable named in the
environment that launches the host:

```bash
export PANWRITE_PANCITE_COMMAND="$HOME/.local/share/pancite/bin/pancite-panwrite"
```

An operator can exercise an installed or checked-out PanWrite package directly; the
dispatcher lives at `pancode/plugin/tools/panwrite-tool.js`:

```bash
node pancode/plugin/tools/panwrite-tool.js citation-search \
  --backend=pancite --query="reproducible research" --limit=5 --timeout=30
```

The `tool.execute` binding is certified on PanCode, so PanWrite's research actions on
PanCode can reach this backend. Skills-only installations on Claude Code, Codex, and
Copilot CLI do not bind `tool.execute`, and an operator's manual CLI check does not
change that boundary.

## Invoking PanCite in a session

On PanCode, two actions reach the backend. Both declare the logical tool `citation.fetch`, which the dispatcher exposes as `citation-search` in `tools/panwrite-tool.js`.

1. `research-gap` maps related literature and positions a section against it. Search results stay candidates in research and evidence records, and the action never writes to the project bibliography.
2. `check-refs` verifies and audits existing bibliography references against scholarly registries.

For the bundled dispatcher, ask for `--backend=pancite` with an explicit `--providers` list:

```text
/panwrite:research-gap related-work Find related work with --backend=pancite --providers=crossref,datacite,europe_pmc
/panwrite:check-refs Audit references with --backend=pancite --providers=crossref,datacite,europe_pmc
```

For `research-gap` on PanCode at `yolo` autonomy, the bundled dispatcher can search the free, no-key public indexes `crossref`, `datacite`, `europe_pmc`, and `arxiv` without a second approval for each query. The operator already started the session at `yolo` for this research action. Whether the contained sandbox lets the dispatcher reach these indexes has not been observed on PanCode; a refused request falls back to the declared author network gate. Only relevant indexes are selected, queries and result limits are bounded, and the workflow records provider IDs, queries, date, limits, and provenance. `PANWRITE_TOOL_OFFLINE=1`, a host refusal, or an unavailable PanCite companion stops the route; the workflow never sends unpublished manuscript text or private notes as search terms. Other provider choices and non-full-auto runs still require an author gate naming the providers and bounded query set.

On PanCode, the PanWrite Agent Plugin declares PanCite as the MCP server `pancite` in its root `mcp.json`, with the same declaration PanCite's own hub plugin ships:

```json
{"mcpServers": {"pancite": {"type": "stdio", "command": "uvx",
  "args": ["--from", "pancite==0.5.0", "pancite", "--no-env-file"],
  "timeoutMs": 120000, "toolActionClasses": {"search-papers": "read", "...": "read"}}}}
```

Every one of its twelve tools is classed `read`. Installing `plugin:panwrite` brings the declaration, which `pancode mcp list` shows with the plugin that ships it, but nothing launches until the operator trusts it with `pancode mcp trust pancite` and runs `/reload mcp` or restarts. The declaration grants no network: PanCite needs `uv` on `PATH` and network egress for `uvx` and its providers, which only the operator grants (`pancode mcp trust pancite --network` or `--allow <host:port>`). PanCode's trust record covers the plugin's content digest, so after an update or reinstall the trust can go stale and must be given again.

The generated PanCode workflow calls `search-papers`, `resolve-paper`, `verify-citation` and `get-citation` through `gateway` as `mcp_pancite__<tool>` and prefers that authorized connection; it does not require the bundled dispatcher. If the gateway refuses a call, the agent must not retry the same denied request through the dispatcher.

The id `pancite` is deliberate. PanCode keeps one server per id: a user declaration wins, then a project one, then the first plugin by plugin id, and each loser is dropped with a `shadowed` diagnostic. With `plugin:pancite` and `plugin:panwrite` both installed, PanCite's own copy (`pancite` sorts first) is the declaration PanCode keeps, and so the one the operator trusts, while PanWrite's copy is dropped. On PanCode 0.9.0 to 0.9.6 that `shadowed` diagnostic carries no severity, so `pancode mcp list` prints it as an error and exits 1 with PanWrite beside `plugin:pancite`, or beside a user-scope `pancite` (the 1.2.0 setup), even though the kept server works; PanCode is fixing this on its side. The prompts work with either because both use the id `pancite`. A different id would launch PanCite twice and leave the prompts' `mcp_pancite__*` calls pointing at only one of them.

An operator who prefers their own installation can declare `pancite` in PanCode's **user** `mcp.yaml` (`<config>/mcp.yaml`), which shadows both plugin copies, using the absolute path reported by `command -v pancite`:

```yaml
version: 1
servers:
  - id: pancite
    command: /absolute/path/to/pancite
    args: [--transport, stdio, --no-env-file]
    actionClass: read
```

Run `/reload mcp` or restart PanCode after changing the MCP declaration. Project MCP declarations cannot set `actionClass`.

Claude Code, Codex and Copilot CLI install the same plugin for its skills. The declaration is the Agent Plugins root `mcp.json`, not Claude Code's `.mcp.json`, and `plugin.json` names no `mcpServers`.

## Citation impact

`bib-impact`, which `analyze-bib` runs, asks PanCite for the observed citation count of
every bibliography entry through the companion's `impact` operation, in batches of 25. It
sends each entry's key, title, and its DOI and year when the entry has them; PanCite treats
the DOI as the identity and otherwise requires the title and year to agree. Only a
`matched` result is counted. An `ambiguous` result belongs to a candidate rather than the
cited work, `not_found` and `unavailable` are listed under `unknown` with their status, and
every provider issue PanCite reports is kept under `errors`. PanWrite computes the citation
velocity and the seminal, rising and outdated groups itself; PanCite ranks nothing, and
counts from different providers are not comparable.

`impact` queries Semantic Scholar and, when `OPENALEX_API_KEY` is set, OpenAlex. Semantic
Scholar answers without a key at a low shared rate, so a busy period returns entries as
`unavailable`; `SEMANTIC_SCHOLAR_API_KEY` raises that rate. PanCite paces its calls one
a second, so `bib-impact` waits up to 90 seconds by default; pass a larger `--timeout`
for a long bibliography. `impact` ships in PanCite 0.4.0; PanCite 0.3.0 refuses the
operation, and `bib-impact` then reports every entry as `unavailable`.

## Provider choice and costs

The backend defaults to `crossref,datacite,europe_pmc`, with no mandatory keys.
Use `--providers=crossref,arxiv` for a focused preprint search, or explicitly select
`semantic_scholar`, `openalex`, `serpapi`, `scopus` or `wos`. Optional or required
credentials use the names documented in the
[PanCite 0.5.0 provider guide](https://github.com/panmorphic/pancite/blob/v0.5.0/docs/providers.md).
Declare the chosen providers and query scope in the workflow's network approval for any route outside the `yolo` public-index allowance or a host-authorized read-class MCP connection. Every route records that scope in the research artifact.
Commercial/institutional APIs may incur cost or require an entitlement.

Only runtime essentials (`PATH`, locale and temporary-directory variables) and
credentials for selected providers reach the companion. Proxy and CA-bundle variables
such as `HTTPS_PROXY` and `SSL_CERT_FILE` are not forwarded, so a network that
requires them is unsupported by this backend.
It ignores `.env` files, unrelated tokens and `PANCITE_DEFAULT_PROVIDERS`.
Set optional credentials in the launching process environment. Supplying a key
never selects a paid provider. No automatic install, vendor fallback, bibliography
write or client configuration change occurs. `--offline` refuses the backend before
process launch.

## Result contract

The companion uses `pancite.panwrite/v1` over one JSON stdin/stdout exchange, then calls
the official MCP `search-papers` tool through stdio. The `citation.fetch` logical
tool and its declared `network.search` effect stay intact. Other PanCite tools can be
configured separately in a host's MCP client; this search backend does not call
identifier-resolution tools under a search-only permission.

- `results[].verification` is always `candidate`. A DOI and formatted BibTeX are not
  proof of identity, claim support, author completeness or absence of retraction.
- `results[].pancite` retains source URLs, retrieval times, field attribution,
  identifiers, per-provider metrics, author completeness and retraction evidence.
- `results[].bibtex` is a candidate export from those observed fields. It contains
  no inferred `panwrite_status=official`. Preserve the adjoining source record in the
  research evidence table and independently verify a match before adopting it.
- `metadata.errors` retains partial provider failures. Empty results with errors
  indicate unavailable enrichment, not proof that the literature does not exist.
- `--limit=1..25` caps the displayed total. `metadata.total` counts the fetched,
  deduplicated page, not the corpus. Provider page size is recorded separately;
  upstream `next_offsets` / `next_cursors` belong to those provider pages. A truncated
  display can omit fetched candidates; use native PanCite search for full paging.
- Provider ranks are interleaved. Use `--intent=balanced` (the default); seminal and
  recency ranking are explicitly rejected for this backend. `--year` filters the
  fetched page to a supplied year. Citation counts are never combined or ranked here.

Queries are capped at 512 characters, responses at 2 MiB and JSON nesting at 32.
Malformed, incompatible, hanging and oversized companions fail explicitly. Stderr
is drained without forwarding its contents. Deadlines and cancellation stop the
companion; its SDK closes the server process group. A fresh server starts per call,
so its metadata cache is not shared across PanWrite searches.

## Verification and removal

From a PanWrite checkout, with the PanCite 0.5.0 source checkout or source
distribution alongside it:

```bash
npm run test:tools
npm run check:adapters
cd ../pancite
uv run python scripts/check_panwrite.py --panwrite-root /absolute/path/to/panwrite
```

The cross-repository check uses the generated PanCode dispatcher, the real
MCP stdio transport and fixture provider responses. It does not contact vendors
or modify a client profile. Companion process tests exercise Linux only; Windows
and macOS are not qualified.

Without the companion, `citation-search` fails with a PanCite-unavailable error and
no search runs. To stop using it, remove
`PANWRITE_PANCITE_COMMAND` from the launching environment. The plugin's `pancite`
declaration goes away when `plugin:panwrite` is disabled or removed; revoke its trust with
`pancode mcp untrust pancite`. The independently installed companion may
be removed with its Python environment.
