<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub for OpenAI</h1>

  <p><strong>Connect OpenAI's Responses API (remote MCP tool) to RChilli's HR Intelligence tools</strong></p>
</div>

---

## Overview

RChilli MCP Hub is a remote MCP server reachable over **Streamable HTTP** with **OAuth 2.1** authentication. It can be attached to any OpenAI client that supports the `mcp` tool type in the Responses API.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256), or OAuth 2.0 `client_credentials` for server-to-server use

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## Responses API — remote MCP tool

Use the `mcp` tool type and set `server_url` to the RChilli MCP endpoint. Supply an OAuth access token obtained from RChilli in the `authorization` parameter.

```bash
curl https://api.openai.com/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -d '{
    "model": "YOUR_MODEL",
    "tools": [
      {
        "type": "mcp",
        "server_label": "rchilli_mcp_hub",
        "server_description": "RChilli HR intelligence: resume parsing, job analysis, matching, skills taxonomy, redaction.",
        "server_url": "https://mcp.rchilli.ai/mcp",
        "authorization": "YOUR_RCHILLI_OAUTH_TOKEN",
        "require_approval": "never"
      }
    ],
    "input": "Extract structured candidate data from this resume."
  }'
```

```python
from openai import OpenAI

client = OpenAI()

resp = client.responses.create(
    model="YOUR_MODEL",
    tools=[
        {
            "type": "mcp",
            "server_label": "rchilli_mcp_hub",
            "server_description": "RChilli HR intelligence: resume parsing, job analysis, matching, skills taxonomy, redaction.",
            "server_url": "https://mcp.rchilli.ai/mcp",
            "authorization": "YOUR_RCHILLI_OAUTH_TOKEN",
            "require_approval": "never",
        }
    ],
    input="Extract structured candidate data from this resume.",
)

print(resp.output_text)
```

Replace `YOUR_RCHILLI_OAUTH_TOKEN` with a Bearer token obtained via RChilli's OAuth 2.1 flow (or a `client_credentials` token for server-to-server automation). `userkey` and `subuserid` are injected automatically from the token — never pass them manually.

---

## Authentication

### Interactive (Authorization Code + PKCE)

1. Discover config at `/.well-known/oauth-authorization-server`.
2. Open `GET /authorize` to sign in with RChilli credentials.
3. Exchange the authorization code and PKCE verifier for a Bearer token at `/token`.
4. Pass the Bearer token in the `authorization` field of the `mcp` tool definition.

### Server-to-server (client_credentials)

```http
POST /token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials&client_id=YOUR_ID&client_secret=YOUR_SECRET
```

Access tokens refresh every hour; sessions stay active for 30 days via refresh token.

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
