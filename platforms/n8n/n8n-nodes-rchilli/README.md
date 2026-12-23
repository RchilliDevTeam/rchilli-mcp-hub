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
- Skill and Job Profile Lookup
- Skill and Job Profile Autocomplete
- Document Redaction and Formatting
- Talent Intelligence

Tool availability depends on your RChilli subscription and access permissions.

## MCP Connectivity

| Parameter | Details |
| --- | --- |
| Product | RChilli MCP |
| Protocol | Model Context Protocol (MCP) |
| Protocol Version | 2025-11-25 |
| MCP Endpoint | https://mcp.rchilli.ai/mcp |
| Transport | Streamable HTTP |
| Authentication | MyAccount OAuth2 and OAuth2 Client Credentials |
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

### Key Features

- Dual OAuth2 authentication support.
- Dynamic MCP tool discovery.
- Searchable tool selection.
- Tool selection by name or ID.
- Manual and JSON input modes.
- Dynamic parameter discovery based on MCP input schemas.
- Native parameter selection using Add parameter to send.
- Human-readable parameter labels.
- Dynamic dropdowns for supported enumerated parameters.
- Support for nullable and compatible JSON Schema types.
- Workflow expression support for parameter values.
- Backward compatibility with existing version 1 node configurations.

### Operations

| Operation | Description |
| --- | --- |
| List Tools | Discover available RChilli MCP tools and their input schemas. |
| Execute Tool | Execute a selected RChilli MCP tool using Manual or JSON input mode. |

## Credentials

The RChilli MCP n8n integration supports two authentication methods.

| Authentication Method | Description |
| --- | --- |
| MyAccount OAuth2 | Connect using an authorized RChilli MyAccount account with automatic OAuth client registration. |
| Client Credentials | Connect using OAuth2 Client ID and Client Secret issued by RChilli. |

### Prerequisites

- An active RChilli account.
- Access to RChilli MCP.
- Appropriate subscription and tool permissions.
- An n8n instance that supports community node installation.

### Option 1: MyAccount OAuth2

1. Add the RChilli MCP node to your n8n workflow.
2. Select the MyAccount OAuth2 authentication option.
3. Create a new RChilli MyAccount OAuth2 API credential.
4. Click Connect.
5. Sign in using your authorized RChilli MyAccount account.
6. Review and authorize the requested access.
7. Save the connected credential.
8. Select the required operation.

Automatic client registration is handled through the OAuth2 authentication flow. Users do not need to manually configure a Client ID or Client Secret for this authentication method.

### Option 2: Client Credentials

1. Obtain valid OAuth2 client credentials issued by RChilli.
2. Add the RChilli MCP node to your n8n workflow.
3. Select the Client Credentials authentication option.
4. Create a new RChilli MCP OAuth2 API credential.
5. Enter your authorized Client ID and Client Secret.
6. Save the credential.
7. Select the required operation.

Authentication is managed through the n8n credential system.

Never include sensitive credentials directly in workflow parameters or tool arguments.

## Usage

### Discover Available Tools

1. Add the RChilli MCP node to your workflow.
2. Select and configure an authentication method.
3. Select the List Tools operation.
4. Execute the node to retrieve available MCP tools.
5. Review the returned tool definitions and input schemas.

Tool availability is determined dynamically by the MCP server and the authenticated account's permissions.

### Execute an MCP Tool

1. Select the Execute Tool operation.
2. Select an available MCP tool from the searchable list or provide its tool ID.
3. Select Manual or JSON input mode.
4. Provide the required input parameters.
5. Execute the node.
6. Use the returned result in subsequent workflow nodes.

### Manual Input Mode

Manual mode dynamically loads the selected tool's input parameters using its MCP input schema.

1. Select an available MCP tool.
2. Set Input Mode to Manual.
3. Click Add parameter to send.
4. Select the required parameters.
5. Enter parameter values or map values from previous workflow nodes.
6. Add optional parameters as needed.
7. Execute the node.

Supported parameter controls include strings, numbers, booleans, enumerations, arrays, and objects, depending on the selected tool's schema.

Unselected optional parameters are not included in the tool request.

### JSON Input Mode

JSON mode allows users to provide tool arguments directly as a JSON object.

1. Select an available MCP tool.
2. Set Input Mode to JSON.
3. Enter a valid JSON object matching the selected tool's input schema.
4. Execute the node.

JSON mode is recommended for advanced inputs, complex schema structures, explicit null values, and structured alternatives that cannot be represented directly through Manual mode.

### Example: Resume Parsing

Select the `extract_resume_data` tool.

In Manual mode, add Resume Text and Filename.

Alternatively, provide the following arguments in JSON mode:

```json
{
  "resume_text": "Alex Morgan\nPython Developer with 5 years of experience.\nSkills: Python, FastAPI, PostgreSQL and Docker.",
  "filename": "sample_resume.txt"
}
```

The example uses synthetic candidate information.

For document-processing tools, provide file content and filenames according to the selected tool's input schema.

Files can be obtained from supported upstream n8n nodes. Base64-encoded document content can be supplied to tools that support Base64 input.

### AI Agent Integration

The RChilli MCP node is configured to support usage as a tool within n8n AI Agent workflows.

This configuration enables supported AI Agent workflows to invoke RChilli MCP operations.

Live AI Agent integration validation is pending.

## Compatibility

The n8n integration uses the n8n community node development framework and the n8n workflow API.

Version 1.0.3 introduces node version 1.1 while retaining support for existing node version 1 configurations.

The implementation includes automated validation for:

- TypeScript compilation.
- Package build validation.
- MCP protocol initialization.
- Dynamic tool discovery and pagination.
- Searchable tool selection.
- Dynamic parameter mapping.
- Manual and JSON tool execution.
- Nullable and compatible JSON Schema types.
- Both supported authentication configurations.
- JSON and Server-Sent Events response handling.
- Authentication and protocol error sanitization.
- MCP session validation and management.
- Input argument validation.
- Backward compatibility.

### Release Validation

Version 1.0.3 has successfully passed:

- 196 automated regression tests.
- Schema mapping tests covering 34 MCP tools and 112 declared parameters.
- TypeScript compilation and production build.
- ESLint validation with zero errors.
- Production dependency vulnerability audit.
- Official n8n pre-publication security checks.

Live testing of multiple MCP tools has been performed using n8n version 2.50.15, including MyAccount OAuth2 authentication, dynamic parameter discovery, Manual input mode, and JSON input mode.

The minimum supported n8n version has not yet been established.

Live AI Agent integration, automatic OAuth token refresh, and comprehensive live validation of all authentication and tool combinations remain pending.

## Security

- OAuth2-based authentication.
- HTTPS communication with RChilli MCP.
- Customer-managed credentials.
- No embedded production credentials.
- Restricted MCP endpoint configuration.
- SSL certificate verification enabled.
- MCP session identifier validation.
- Request header validation and sanitization.
- Authentication and protocol error sanitization.
- Protection against unsafe object keys.
- JSON argument validation.
- Controlled error reporting.
- Session cleanup after operation completion.

Users are responsible for ensuring that their workflows comply with applicable data protection requirements and organizational security policies.

## Resources

- [RChilli Website](https://www.rchilli.com/)
- [RChilli Documentation](https://docs.rchilli.com/kc/index.html)
