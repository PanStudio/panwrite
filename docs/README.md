# PanWrite documentation

Version `1.4.3`. Start with the [README](../README.md) for the two-screen
overview, then use the guide that matches your role.

## For scientists and operators

| Guide | Read it when |
| --- | --- |
| [Getting started](GETTING_STARTED.md) | You want to install PanWrite into PanCode, launch it, run the first actions, or remove it |
| [Proposal workflow](PROPOSAL_WORKFLOW.md) | You are writing a solicitation-driven grant proposal and want the full interview, outline, section, review, and pause/resume loop |
| [PanCite companion](PANCITE.md) | You want source-backed scholarly search through the separately installed PanCite companion, its provider choices, and its limits |
| [Research handoff](RESEARCH_HANDOFF.md) | Another tool or plugin produced research artifacts and you want PanWrite to initialize, map, and outline from them |

## For people integrating or verifying PanWrite

| Reference | What it holds |
| --- | --- |
| [Host capabilities](HOST_CAPABILITIES.md) | What PanCode loads from each package, what the skills-only hosts load, the exact verification commands and their observed output, and the action availability table |
| [Agent plugin packaging](AGENT_PLUGIN.md) | The Agent Plugins 1.0.0 bundle, how PanCode and the skills-only hosts install it, and the research execution boundaries |
| [Portable project protocol](../protocol/project/README.md) | The `.planning` v1 records, logical URIs, and invariants every workflow obeys |
| [Authored-artifact templates](../protocol/templates/README.md) | The paper, grant-proposal, poster, and slides scaffolds |

## For maintainers

| Reference | What it holds |
| --- | --- |
| [Research direction and competitive evidence](RESEARCH_DIRECTION.md) | Maintainer priorities: PanCode as the reference implementation, separate human gates, and a real manuscript demonstration; source-backed comparisons and proposed evaluation criteria |
| [Building and releasing](BUILD_AND_RELEASE.md) | Source and generated boundaries, development commands, version preparation, tagging, and the PanCode hub row |
| [Contributing](../CONTRIBUTING.md) | Repository layout, how to change an action, project state, skills, roles, and the compiler |
| [ADR 0001: tool execution](adr/0001-hybrid-tool-execution.md) | Why bibliography transforms stay local, why no MCP server code ships, the gates for any future network service, with its 2026-09-09 dispatcher, 2026-09-16 PanCite and 2026-12-01 PanCite declaration amendments |
| [Campaign](../evaluation/campaign/README.md) | The synthetic project, scripted author, roster and runner (`run.js`) that compare models on one prompt |
| [Changelog](../CHANGELOG.md) | Release notes per version |
