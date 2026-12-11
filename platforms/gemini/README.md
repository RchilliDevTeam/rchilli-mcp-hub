<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Gemini</h1>

  <p><strong>Connect Gemini CLI to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication, compatible with Gemini CLI's `mcpServers` configuration.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256)

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Configure in Gemini CLI

Add RChilli MCP Hub to the `mcpServers` object in your Gemini CLI `settings.json`, using the `httpUrl` field for Streamable HTTP transport:

```json
{
  "mcpServers": {
    "rchilli-mcp-hub": {
      "httpUrl": "https://mcp.rchilli.ai/mcp",
      "timeout": 60000
    }
  }
}
```

Run `/mcp` inside Gemini CLI to confirm the server connected and to list the discovered RChilli tools and resources.

---

## Authentication

1. Gemini CLI discovers OAuth configuration at `/.well-known/oauth-authorization-server`.
2. Sign in through the RChilli login page (`GET /authorize`) when prompted.
3. Gemini CLI exchanges the authorization code (with PKCE verifier) for a Bearer token at `/token`.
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
