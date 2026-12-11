<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Cursor</h1>

  <p><strong>Connect Cursor to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication, configurable in Cursor's `mcp.json`.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256)

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Configure in Cursor

Add RChilli MCP Hub as a remote server in `.cursor/mcp.json` (project) or your global `mcp.json`:

```json
{
  "mcpServers": {
    "rchilli-mcp-hub": {
      "url": "https://mcp.rchilli.ai/mcp"
    }
  }
}
```

Since the endpoint uses OAuth, Cursor opens the RChilli login flow automatically on first connection — no API key needs to be stored in `mcp.json`.

You can also install servers from the Cursor marketplace via **Customize**, or configure custom servers directly in `mcp.json` as shown above.

---

## Authentication

1. Cursor discovers OAuth configuration at `/.well-known/oauth-authorization-server`.
2. Sign in through the RChilli login page (`GET /authorize`) when prompted.
3. Cursor exchanges the authorization code (with PKCE verifier) for a Bearer token at `/token`.
4. Every tool call sends `Authorization: Bearer <token>`; `userkey` and `subuserid` are injected automatically from the token.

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
