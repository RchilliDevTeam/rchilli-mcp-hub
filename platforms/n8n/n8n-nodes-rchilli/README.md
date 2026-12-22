
# RChilli MCP

## Overview

RChilli MCP is a platform-independent recruitment and talent intelligence solution that provides AI-powered capabilities through the Model Context Protocol (MCP).

It enables AI agents, automation platforms, enterprise applications, and MCP-compatible clients to access RChilli recruitment and talent intelligence services through a unified interface.

RChilli MCP supports intelligent recruitment automation, document processing, candidate matching, skill analysis, and talent intelligence.

## Supported Capabilities

- Resume Parsing and Enrichment
- Job Description Parsing
- Candidate Matching
- Resume and Job Description Comparison
- Job Description Generation
- Skill Mapping
- Job-to-Skill Mapping
- Skill Gap Analysis
- Interview Question Generation
- Candidate Data Normalization
- Talent Intelligence

Tool availability depends on your RChilli subscription and access permissions.

## MCP Connectivity

| Parameter | Details |
| --- | --- |
| Product | RChilli MCP |
| Protocol | Model Context Protocol (MCP) |
| MCP Endpoint | https://mcp.rchilli.ai/mcp |
| Transport | Streamable HTTP |
| Authentication | OAuth 2.0 |
| Communication | HTTPS |
| Tool Discovery | Dynamic |
| Response Handling | JSON and Server-Sent Events |

RChilli MCP provides a unified interface for supported MCP-compatible applications and automation platforms.

## n8n Integration

This npm package provides the dedicated n8n integration for RChilli MCP, enabling users to discover and execute recruitment and talent intelligence tools directly within their automation workflows.

[n8n](https://n8n.io/) is a workflow automation platform.

### Installation

Follow the [community node installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) to install the RChilli MCP community node.

Package name: `n8n-nodes-rchilli`

The package is available on the [npm registry](https://www.npmjs.com/package/n8n-nodes-rchilli).

Availability depends on your n8n deployment and community node installation policies.

### Operations

| Operation | Description |
| --- | --- |
| List Tools | Discover available RChilli MCP tools and their input schemas. |
| Execute Tool | Execute a selected RChilli MCP tool using JSON input arguments. |

## Credentials

The RChilli MCP n8n integration uses OAuth 2.0 Client Credentials authentication.

### Prerequisites

- An active RChilli account.
- Access to RChilli MCP.
- Valid OAuth2 client credentials issued by RChilli.
- An n8n instance that supports community node installation.

### Configuration

1. Add the RChilli MCP node to your n8n workflow.
2. Create a new RChilli MCP OAuth2 API credential.
3. Enter your Client ID and Client Secret.
4. Save the credential.
5. Select the required operation.

Authentication is managed through the n8n credential system. Users must provide their own authorized credentials.

Never include sensitive credentials directly in workflow parameters or tool arguments.

## Compatibility

The n8n integration uses the n8n community node development framework and the n8n workflow API.

The implementation includes automated validation for:

- TypeScript compilation.
- Package build validation.
- MCP protocol initialization.
- Dynamic tool discovery.
- MCP tool execution.
- JSON and Server-Sent Events response handling.
- Authentication error sanitization.
- MCP session management.
- Error handling and input validation.

The branding update has successfully passed 70 automated unit tests. Final release validation is performed before publication.

Live integration compatibility and the minimum supported n8n version have not yet been established.

## Usage

### Discover Available Tools

1. Add the RChilli MCP node to your workflow.
2. Configure your RChilli MCP OAuth2 API credentials.
3. Select the List Tools operation.
4. Execute the node to retrieve available MCP tools.
5. Review the returned tool definitions and input schemas.

### Execute an MCP Tool

1. Select the Execute Tool operation.
2. Select an available MCP tool.
3. Provide the required arguments as a JSON object.
4. Execute the node.
5. Use the returned result in subsequent workflow nodes.

For document-processing tools, provide the file content and filename according to the selected tool's input schema.

Files can be obtained from supported upstream n8n nodes.

### AI Agent Integration

The RChilli MCP node is configured to support usage as a tool within n8n AI Agent workflows.

This configuration enables supported AI Agent workflows to invoke RChilli MCP operations.

Live AI Agent integration validation is pending.

## Security

- OAuth 2.0-based authentication.
- HTTPS communication with RChilli MCP.
- Customer-managed credentials.
- No embedded production credentials.
- MCP session management.
- Authentication error sanitization.
- Input argument validation.
- Restricted MCP endpoint configuration.
- SSL certificate verification enabled.
- Session cleanup after operation completion.

Users are responsible for ensuring that their workflows comply with applicable data protection requirements and organizational security policies.

## Resources

- [RChilli Website](https://www.rchilli.com/)
- [RChilli Documentation](https://docs.rchilli.com/kc/index.html)
- [RChilli Support](https://help.rchilli.com/hc/en-us)
- [RChilli Account Portal](https://myaccount.rchilli.com/account/login)
- [RChilli MCP Repository](https://github.com/RchilliDevTeam/rchilli-mcp-hub)
- [npm Package](https://www.npmjs.com/package/n8n-nodes-rchilli)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [n8n Community Nodes Documentation](https://docs.n8n.io/integrations/#community-nodes)

## Version History

### 1.0.2 - Branding and Documentation Update

- Updated product branding to RChilli MCP.
- Introduced platform-independent product documentation.
- Updated node and credential display names.
- Enhanced package descriptions and discovery keywords.
- Expanded node search aliases.
- Updated automated test assertions.
- Preserved existing node and credential identifiers.
- Preserved existing MCP transport and authentication logic.

### 1.0.1 - Security and Verification Improvements

- Resolved n8n community node verification issues.
- Improved JSON response parsing and validation.
- Improved malformed response handling.
- Expanded automated unit test coverage to 70 test cases.
- Passed official n8n package security checks.

### 1.0.0 - Initial Release

- RChilli MCP Hub integration.
- OAuth2 Client Credentials authentication.
- Dynamic MCP tool discovery.
- MCP tool execution.
- JSON and Server-Sent Events response handling.
- MCP session management.
- Automated unit testing.

## Maintainer

RChilli Inc.

Website: https://www.rchilli.com/

Contact: rchilli@rchilli.com
