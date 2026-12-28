<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP for n8n</h1>

  <p><strong>Connect n8n AI Agent workflows to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication, consumable from n8n through the **MCP Client Tool** node.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-25
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256), or OAuth 2.0 `client_credentials`

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Configure the MCP Client Tool node

1. Add an **MCP Client Tool** node to your workflow and connect it to an AI Agent node.
2. Set the endpoint to `https://mcp.rchilli.ai/mcp`.
3. Under **Authentication**, choose **OAuth2** and create a credential using RChilli's OAuth details (or **Bearer**/**Header Auth** if you provide a pre-obtained token).
4. Under **Tools to Include**, choose **All** to expose every RChilli tool to the agent, or **Selected** to limit the agent to specific tools (for example `extract_resume_data` and `score_resume_against_jd`).

n8n also offers an **MCP servers** registry for pre-configured connections; if RChilli MCP is listed there, you can connect directly from the node panel without creating a credential manually. Otherwise, use the manual configuration above.

---

## Authentication

RChilli MCP uses **OAuth 2.1 Authorization Code + PKCE (S256)** for interactive sign-in and **OAuth 2.0 `client_credentials`** for server-to-server automation such as n8n workflows:

```http
POST /token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=YOUR_ID&client_secret=YOUR_SECRET
```

`userkey` and `subuserid` are injected automatically from the authenticated token — never pass them manually as workflow parameters. Token refresh and session lifetime depend on the client implementation and server configuration.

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
  <sub>Part of <a href="../../README.md">RChilli MCP</a> &nbsp;·&nbsp; <a href="https://mcp.rchilli.ai">mcp.rchilli.ai</a></sub>
</div>

## Dedicated RChilli MCP Community Node

RChilli MCP also provides a dedicated n8n community node.

- Package: n8n-nodes-rchilli
- Published version: 1.0.3
- MyAccount OAuth2 and Client Credentials authentication
- Dynamic tool discovery
- Manual and JSON input modes
- MCP tool execution

See the [installation and usage guide](./n8n-nodes-rchilli/README.md) and [npm package](https://www.npmjs.com/package/n8n-nodes-rchilli).
