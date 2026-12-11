<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Microsoft Copilot</h1>

  <p><strong>Connect Microsoft Copilot Studio agents to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication. It can be connected to a Microsoft Copilot Studio agent as an MCP server, exposing RChilli's tools and resources for use in generative orchestration.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256), or OAuth 2.0 `client_credentials`

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Connect in Copilot Studio

1. In your Copilot Studio agent, turn on **generative orchestration** (required to use MCP).
2. Use the MCP onboarding wizard to connect your agent to an existing MCP server, and enter the RChilli MCP endpoint: `https://mcp.rchilli.ai/mcp`.
3. Add the RChilli MCP server's tools and resources to your agent.
4. Complete the RChilli OAuth sign-in when prompted.
5. Optionally, publish your connector for use across tenants once validated.

Copilot Studio automatically reflects tool and resource changes published by RChilli MCP Hub, so your agent stays up to date without manual edits.

> Only connect to MCP servers you trust. Review the tools, descriptions, inputs, and outputs that RChilli MCP Hub publishes before enabling it in your agent, and confirm the server operator (RChilli) and endpoint before connecting.

---

## Authentication

RChilli MCP Hub uses **OAuth 2.1 Authorization Code + PKCE (S256)** for interactive sign-in and **OAuth 2.0 `client_credentials`** for server-to-server scenarios:

```http
POST /token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=YOUR_ID&client_secret=YOUR_SECRET
```

`userkey` and `subuserid` are injected automatically from the authenticated token — never pass them manually. Access tokens refresh every hour; sessions stay active for 30 days via refresh token.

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
