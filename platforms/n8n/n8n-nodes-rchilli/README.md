# n8n-nodes-rchilli

The RChilli community node enables recruitment and talent intelligence automation within n8n workflows through the RChilli MCP Hub.

RChilli provides AI-powered recruitment capabilities, including resume parsing, job description parsing, candidate matching, skill analysis, and talent intelligence.

[n8n](https://n8n.io/) is a workflow automation platform.

## Installation

Follow the [community node installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) to install the package once it is published.

Package name: `n8n-nodes-rchilli`

Availability depends on your n8n deployment and community node installation policies.

## Operations

| Operation | Description |
| --- | --- |
| List Tools | Discover available tools from the RChilli MCP Hub. |
| Execute Tool | Execute a selected MCP tool using JSON input arguments. |

## Supported Capabilities

- Resume Parsing and Enrichment
- Job Description Parsing
- Candidate Matching
- Resume and Job Description Comparison
- Skill Mapping
- Skill Gap Analysis
- Interview Question Generation
- Job Description Generation
- Talent Intelligence

Tool availability depends on your RChilli subscription and access permissions.

## Credentials

The RChilli node uses OAuth 2.0 Client Credentials authentication.

### Prerequisites

- An active RChilli account.
- Access to the RChilli MCP Hub.
- Valid OAuth2 client credentials issued by RChilli.

### Configuration

1. Add the RChilli node to your n8n workflow.
2. Create a new RChilli OAuth2 API credential.
3. Enter your Client ID and Client Secret.
4. Save the credential.
5. Select the required operation.

Authentication is managed through the n8n credential system. Users must provide their own authorized credentials.

Never include sensitive credentials directly in workflow parameters or tool arguments.

## Compatibility

The package uses the n8n community node development framework and the n8n workflow API.

TypeScript compilation, package build validation, and 60 automated unit tests have been completed successfully.

Live integration compatibility and the minimum supported n8n version have not yet been established.

## Usage

### Discover Available Tools

1. Add the RChilli node to your workflow.
2. Configure your RChilli OAuth2 credentials.
3. Select the List Tools operation.
4. Execute the node to retrieve available MCP tools.

### Execute an MCP Tool

1. Select the Execute Tool operation.
2. Select an available tool.
3. Provide the required arguments as a JSON object.
4. Execute the node.
5. Use the returned result in subsequent workflow nodes.

For document-processing tools, provide the file content and filename according to the selected tool's input schema. Files can be obtained from supported upstream n8n nodes.

## Security

- OAuth2-based authentication.
- HTTPS communication with the RChilli MCP Hub.
- Customer-managed credentials.
- No embedded production credentials.
- MCP session management.
- Authentication error sanitization.

## Resources

- [RChilli Website](https://www.rchilli.com/)
- [RChilli Documentation](https://docs.rchilli.com/kc/index.html)
- [RChilli Support](https://help.rchilli.com/hc/en-us)
- [RChilli Account Portal](https://myaccount.rchilli.com/account/login)
- [n8n Community Nodes Documentation](https://docs.n8n.io/integrations/#community-nodes)

## Version History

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

Contact: rchilli@rchilli.com
