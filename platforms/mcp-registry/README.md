<div align="center">
  <img src="../../RChilli_Logo_JPG.jpg" alt="RChilli Logo" width="220" />

  <h1>RChilli MCP Hub on the Official MCP Registry</h1>

  <p><strong>Publishing RChilli MCP Hub to registry.modelcontextprotocol.io</strong></p>
</div>

---

## Overview

The [Official MCP Registry](https://github.com/modelcontextprotocol/registry) is a community-driven registry service for Model Context Protocol servers. RChilli MCP Hub is a **remote** MCP server, so it is published with a `remotes` entry rather than an installable package.

- **MCP Endpoint:** `https://mcp.rchilli.ai/mcp`
- **Transport:** Streamable HTTP
- **MCP Spec:** 2025-11-26
- **Auth:** OAuth 2.1 Authorization Code + PKCE (S256), or OAuth 2.0 `client_credentials`

See the [root README](../../README.md) for the full tool catalog, response format, and FAQ.

---

## server.json

The publication descriptor lives at [`server.json`](../../server.json) in the repository root, following the [server.json format specification](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/generic-server-json.md).

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
  "name": "io.github.rchillidevteam/rchilli-mcp-hub",
  "title": "RChilli MCP Hub",
  "description": "RChilli HR Intelligence MCP — parse resumes and job descriptions, match candidates, enrich skills with ONet/ESCO taxonomy, redact bias fields, and convert documents through any MCP-enabled AI assistant.",
  "websiteUrl": "https://mcp.rchilli.ai",
  "repository": {
    "url": "https://github.com/RchilliDevTeam/rchilli-mcp-hub",
    "source": "github"
  },
  "version": "1.1.0",
  "remotes": [
    {
      "type": "streamable-http",
      "url": "https://mcp.rchilli.ai/mcp"
    }
  ]
}
```

### Why `remotes` and not `packages`

RChilli MCP Hub is a hosted, OAuth-protected service at `mcp.rchilli.ai` — there is no installable npm/PyPI/NuGet/OCI package to run locally. The [official registry requirements](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/server-json/official-registry-requirements.md) allow a server entry to provide a `remotes` endpoint instead of `packages`, provided at least one of `packages`, `remotes`, or an HTTPS `websiteUrl` is present. This entry provides both `remotes` and `websiteUrl`.

### Namespace

The server name `io.github.rchillidevteam/rchilli-mcp-hub` uses the `io.github.<org>` namespace, which the registry verifies through GitHub OAuth ownership of the `RchilliDevTeam` GitHub organization — no separate domain-ownership proof is required for this namespace.

---

## Publishing checklist

1. **Validate `server.json`** against the schema (`$schema` field points at the exact schema version used).
2. **Authenticate** with the registry using GitHub OAuth for the `io.github.rchillidevteam` namespace.
3. **Publish** using the [registry CLI](https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/cli/commands.md) or API, pointing at `server.json`.
4. **Verify the listing** on `registry.modelcontextprotocol.io` once published, confirming the endpoint, transport, and description match the live server.
5. **Keep `version` in sync** with the MCP server's deployed `mcpSpec`/tool catalog version (see [`mcp.json`](../../mcp.json)) on every re-publish.

> This repository does not auto-publish to the registry. Review `server.json` for accuracy and run the publish step manually/through your CI pipeline when ready.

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
