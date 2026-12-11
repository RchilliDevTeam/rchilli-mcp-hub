<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for GitHub Copilot</h1>

  <p><strong>Connect GitHub Copilot (VS Code, Copilot CLI) to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server over **Streamable HTTP** with **OAuth 2.1** authentication, compatible with the Copilot harness's portable `mcpServers` configuration format.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256)

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Configure in VS Code / Copilot

Add RChilli MCP Hub to your Copilot user configuration (`$COPILOT_HOME/mcp-config.json`, or `~/.copilot/mcp-config.json`) or a workspace-root `.mcp.json`, using the portable `mcpServers` format:

```json
{
  "mcpServers": {
    "rchilli-mcp-hub": {
      "type": "http",
      "url": "https://mcp.rchilli.ai/mcp",
      "tools": ["*"]
    }
  }
}
```

You can also add the server interactively: run **Chat: Open Customizations** → **MCP Servers** → **Add Server**, choose **HTTP**, and enter `https://mcp.rchilli.ai/mcp` as the endpoint.

Review and complete the OAuth sign-in prompt when it appears — RChilli MCP Hub uses OAuth 2.1, so no API key or header needs to be stored in the configuration file.

---

## Authentication

1. Copilot discovers OAuth configuration at `/.well-known/oauth-authorization-server`.
2. Copilot opens the RChilli login page (`GET /authorize`).
3. You sign in with your RChilli credentials.
4. Copilot exchanges the authorization code (with PKCE verifier) for a Bearer token at `/token`.
5. Every tool call sends `Authorization: Bearer <token>`; `userkey` and `subuserid` are injected automatically from the token.

Access tokens refresh silently every hour; sessions stay active for 30 days via refresh token.

---

## Verify the connection

After adding the server, ask Copilot a low-impact task that exercises an RChilli tool, for example:

```
Use the RChilli MCP tools to parse this resume and summarize the candidate's skills and experience.
```

Expand the tool call in the conversation to confirm it used `rchilli-mcp-hub` and returned structured data rather than a plausible-sounding answer without a tool call.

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
