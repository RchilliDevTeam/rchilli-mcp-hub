<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for Make.com</h1>

  <p><strong>Connect Make scenarios to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256), or OAuth 2.0 `client_credentials`

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## How Make supports MCP

Make documents two ways of working with MCP, both of which make **Make** itself the MCP *server*:

- **Make MCP server** — exposes your Make scenarios and account management actions as MCP tools to clients such as Claude, ChatGPT, and Cursor.
- **MCP toolboxes** — dedicated Make MCP servers that expose a curated set of scenarios as tools, with OAuth or API-key authorization.

To call an external remote MCP server such as RChilli MCP Hub **from inside** a Make scenario, use Make's generic **HTTP** module (or a custom app connection) configured with OAuth 2.0, and send Streamable HTTP requests to the RChilli MCP endpoint:

1. Create an HTTP OAuth2 connection using RChilli's authorization, token, and discovery endpoints (`/.well-known/oauth-authorization-server`, `/authorize`, `/token`).
2. In an **HTTP > Make a request** module, set the URL to `https://mcp.rchilli.ai/mcp` and attach the OAuth2 connection so each request carries `Authorization: Bearer <token>`.
3. Send MCP JSON-RPC messages (`tools/list`, `tools/call`, etc.) as the request body per the MCP Streamable HTTP transport, and parse the structured JSON response in subsequent scenario modules.

Check Make's current [Model Context Protocol documentation](https://help.make.com/model-context-protocol) for any newer native "MCP client" module, since Make's MCP feature set is under active development.

---

## Authentication

RChilli MCP Hub uses **OAuth 2.1 Authorization Code + PKCE (S256)** for interactive sign-in and **OAuth 2.0 `client_credentials`** for server-to-server automation such as Make scenarios:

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
