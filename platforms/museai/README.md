<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Muse AI</h1>

  <p><strong>Bringing RChilli's HR Intelligence tools to Muse, Meta's personal AI agent</strong></p>
</div>

---

## Overview

Muse (Meta's personal AI agent) accepts third-party integrations through the **Muse Connector Platform** (`platform.muse.ai`), a submission-and-review process rather than a self-serve MCP configuration file. This differs from clients that read a local `mcp.json`/`mcpServers` file directly.

RChilli MCP Hub's underlying service remains the same regardless of platform:

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256)

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## How Muse connectors work

Per Muse's published connector guidelines:

1. **Describe your product** — tell Meta what the connector does and how users will use it.
2. **Submit for review** — Meta reviews the connector for functional, security, and legal requirements, including end-to-end testing.
3. **Appear in the directory** — once approved, users can find and enable the connector inside Muse; editors may feature select connectors.

Key platform requirements relevant to RChilli MCP Hub:

- Connectors should **complete tasks**, not just link out to a browser flow (for example, returning fully structured resume or JD data rather than a link to re-run parsing elsewhere).
- Connectors should **add value beyond the browser** — RChilli MCP Hub's structured, taxonomy-enriched output (200+ resume fields, ONet/ESCO mappings) satisfies this by returning data Muse cannot extract from a plain web page.
- When connecting via OAuth, Muse recommends offering users a **Read Only** permission option where possible.
- Tools are classified as **Read**, **Write**, or **Sensitive write**; RChilli MCP Hub's parsing, matching, and taxonomy tools are read-oriented, while anything that writes to a tenant's index (e.g., `index_document`) should be classified as a write.

---

## Submitting RChilli MCP Hub as a Muse connector

1. Review the current [Muse Connector Platform guidelines](https://platform.muse.ai/docs) for the latest functional, security, and legal requirements.
2. Submit the connector at [platform.muse.ai](https://platform.muse.ai) with the RChilli MCP endpoint, OAuth details, and tool documentation.
3. Classify each RChilli tool (Read / Write / Sensitive write) accurately per Muse's review criteria.
4. Complete Meta's functional, security, and legal review before the connector appears in the Muse directory.

> **Compatibility note:** Muse's public documentation does not describe a direct Model Context Protocol (MCP) client configuration format (such as an `mcpServers` file); integration is via the Connector Platform's own review and submission process. Confirm current requirements directly with Meta before submitting, since this platform is still evolving.

---

## Authentication

RChilli MCP Hub uses OAuth 2.1 Authorization Code + PKCE (S256) for interactive sign-in. `userkey` and `subuserid` are injected automatically from the authenticated token — never pass them manually.

---

## Getting RChilli credentials

| Resource | Link |
|----------|------|
| Sign up / Login | https://myaccount.rchilli.com/account/login |
| Plans & Pricing | https://docs.rchilli.com/kc/Plan_Subscription_and_cost |
| Documentation | https://docs.rchilli.com/kc/index.html |
| Help Desk | https://help.rchilli.com/hc/en-us |
| Support | support@rchilli.com |

---

<div align="center">
  <sub>Part of <a href="../../README.md">RChilli MCP Hub</a> &nbsp;·&nbsp; <a href="https://mcp.rchilli.ai">mcp.rchilli.ai</a></sub>
</div>
