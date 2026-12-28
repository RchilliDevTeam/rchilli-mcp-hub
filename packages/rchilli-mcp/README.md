# RChilli MCP

Official RChilli Model Context Protocol (MCP) SDK for integrating AI-powered recruitment, talent intelligence, resume parsing, candidate matching, and skill analysis into JavaScript and TypeScript applications.

## Requirements

- Node.js 24 or later.

- An authorized RChilli account.

- Internet connectivity.

- A local browser for interactive MyAccount authentication.

## Installation

Once publicly available, install the RChilli MCP SDK from the npm registry:

```bash

npm install rchilli-mcp

```

## MCP Endpoint

`https://mcp.rchilli.ai/mcp`

The SDK manages communication with the RChilli MCP server using Streamable HTTP.

## Authentication

| Method | Recommended Usage |

|---|---|

| MyAccount | Interactive browser-based OAuth authentication |

| Client Credentials | Backend services and automated workflows |

| Access Token | Applications with an existing OAuth access token |

| Access Token Provider | Applications managing their own token lifecycle |

MyAccount authentication uses OAuth Authorization Code with PKCE S256. Only one authentication method should be configured per client.

## Quick Start

```javascript

import { createMyAccountClient } from "rchilli-mcp";

const client = await createMyAccountClient();

try {

    await client.connect();

    console.log(await client.listTools());

} finally {

    await client.close();

}

```

## Supported Capabilities

RChilli MCP provides access to 34 tools at the time of initial SDK validation, covering:

- Resume and job description parsing.

- Resume redaction and document conversion.

- Candidate search, matching, and screening.

- Skill mapping and taxonomy lookup.

- Job description and interview question generation.

- Skill gap analysis and learning path recommendations.

- Candidate data normalization.

- Resume suspicion and bias detection.

- HR call analysis.

- AI agent management.

Tool availability depends on account permissions and server configuration. Use dynamic tool discovery to retrieve the current catalog and input schemas.

## SDK Methods

| Method | Description |

|---|---|

| `connect()` | Establish an MCP connection |

| `listTools()` | Discover authorized tools |

| `getToolSchema(name)` | Retrieve tool input schema |

| `callTool(name, args)` | Execute an MCP tool |

| `ping()` | Verify connectivity |

| `isConnected()` | Check connection state |

| `getConnectionStatus()` | Retrieve connection status |

| `close()` | Close the connection |

## Features

- JavaScript and TypeScript support.

- Dynamic tool discovery and schema retrieval.

- Configurable request and login timeouts.

- Structured MCP responses.

- Session lifecycle management.

- OAuth authentication with PKCE S256 for interactive MyAccount login.

- Request validation and sanitized error handling.

- Credential and token handling in memory.

## Platform Compatibility

The SDK is designed for compatible Node.js applications, AI agents, automation workflows, backend services, and enterprise HR integrations.

Dedicated platform integrations are maintained separately.

| Integration | Package |

|---|---|

| Universal SDK | `rchilli-mcp` |

| n8n | `n8n-nodes-rchilli` |

| OpenClaw | `@rchillidevteam/openclaw-rchilli-mcp` |

## Development and Testing

```bash

npm ci

npm run typecheck

npm run test:coverage

npm audit

```

SDK release validation results:

| Metric | Result |

|---|---:|

| Automated tests passed | 103/103 |

| Line coverage | 94.69% |

| Branch coverage | 91.81% |

| Function coverage | 98.21% |

| Reported production dependency vulnerabilities | 0 |

| Production tool discovery | 34/34 |

## Limitations

- Browser-only JavaScript environments are not supported.

- Automatic MyAccount token refresh and persistent login are not currently supported.

- Live Client Credentials and Access Token verification remain pending.

- Tool execution is subject to account permissions, subscription, and applicable credits.

## Resources

- [RChilli Website](https://www.rchilli.com)

- [MyAccount](https://myaccount.rchilli.com/account/login)

- [Documentation](https://docs.rchilli.com)

- [Support](https://help.rchilli.com/hc/en-us)

- [GitHub Repository](https://github.com/RchilliDevTeam/rchilli-mcp-hub)

## License

Copyright (c) 2026 RChilli Inc. All Rights Reserved.

The RChilli MCP SDK is proprietary software distributed under the terms described in the [LICENSE](./LICENSE) file.

Installation and use are subject to applicable RChilli licensing terms, service agreements and account authorization.

Public availability through npm does not constitute an open-source license grant.
