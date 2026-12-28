# Changelog

## [1.0.0] - 2026-12-28

### Added

- Initial RChilli MCP SDK for JavaScript and TypeScript.
- Interactive MyAccount OAuth authentication with PKCE S256.
- Client Credentials, Access Token and Access Token Provider support.
- Dynamic MCP tool discovery, schema retrieval and execution.
- Streamable HTTP transport and session lifecycle management.
- Configurable request and authentication timeouts.
- TypeScript declaration support.
- SDK-specific proprietary software license.

### Security

- Restricted communication to authorized RChilli endpoints.
- In-memory credential and token handling.
- OAuth state and callback validation.
- Request validation and prototype pollution protection.
- HTTP redirect restrictions.
- Sanitized authentication and transport errors.

### Package Optimization

- Excluded JavaScript and TypeScript declaration source maps.
- Retained compiled JavaScript and TypeScript declarations.

### Validation

- 103 automated tests passed.
- 94.69 percent line coverage.
- 91.81 percent branch coverage.
- 98.21 percent function coverage.
- Zero production dependency vulnerabilities reported by npm audit during release preparation.
- Successful MyAccount authentication and discovery of 34 production MCP tools.
- Successful independent SDK installation and live MCP tool execution.

### Known Limitations

- Browser-only JavaScript environments are not supported.
- Automatic MyAccount token refresh and persistent login are not currently supported.
- Live Client Credentials and Access Token verification remain pending.
