<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Claude</h1>

  <p><strong>Connect Claude Desktop and Claude.ai to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub exposes RChilli's resume parsing, job description analysis, candidate matching, skills taxonomy, redaction, and document conversion tools to Claude through the Model Context Protocol (MCP), using **Streamable HTTP** transport and **OAuth 2.1**.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256)

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Claude Desktop

Add the server to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "rchilli-mcp-hub": {
      "transport": "streamable-http",
      "url": "https://mcp.rchilli.ai/mcp"
    }
  }
}
```

Restart Claude Desktop. On first use of an RChilli tool, Claude opens the RChilli OAuth login popup automatically — no API key required.

## Claude.ai Connector

Add RChilli MCP Hub as a custom connector in Claude.ai using the following fields:

| Field | Value |
|-------|-------|
| Server URL | `https://mcp.rchilli.ai/mcp` |
| Client ID | Your RChilli Client ID |
| Client Secret | Your RChilli Client Secret |

---

## Authentication flow

RChilli MCP Hub uses **OAuth 2.1 Authorization Code + PKCE (S256)** for interactive clients such as Claude Desktop and Claude.ai.

1. Claude discovers OAuth configuration at `/.well-known/oauth-authorization-server`.
2. Claude opens the RChilli login page (`GET /authorize`).
3. You sign in with your RChilli credentials.
4. Claude exchanges the authorization code (with PKCE verifier) for a Bearer token at `/token`.
5. Every tool call sends `Authorization: Bearer <token>`; `userkey` and `subuserid` are injected automatically from the token — you never pass them manually.

Access tokens refresh silently every hour; sessions stay active for 30 days via refresh token.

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
