
/**
 * RChilli MCP - OAuth2 Credentials
 *
 * Uses the n8n OAuth2 credential framework to securely
 * authenticate with the platform-independent RChilli MCP Hub.
 *
 * Supports the OAuth 2.0 Client Credentials grant type
 * for server-to-server authentication.
 */

import type { ICredentialType, INodeProperties } from 'n8n-workflow';

export class RChilliOAuth2Api implements ICredentialType {
	name = 'rchilliOAuth2Api';

	displayName = 'RChilli MCP OAuth2 API';

	icon = 'file:rchilli.png' as const;

	documentationUrl = 'https://github.com/RchilliDevTeam/rchilli-mcp-hub/tree/main/platforms/n8n';

	extends = ['oAuth2Api'];

	properties: INodeProperties[] = [
		{
			displayName: 'Grant Type',
			name: 'grantType',
			type: 'hidden',
			default: 'clientCredentials',
		},
		{
			displayName: 'Access Token URL',
			name: 'accessTokenUrl',
			type: 'hidden',
			default: 'https://mcp.rchilli.ai/token',
		},
		{
			displayName: 'Scope',
			name: 'scope',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Authentication',
			name: 'authentication',
			type: 'hidden',
			default: 'body',
		},
		{
			displayName: 'Authorization URL',
			name: 'authUrl',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Authorization URI Query Parameters',
			name: 'authQueryParameters',
			type: 'hidden',
			default: '',
		},
		{
			displayName: 'Ignore SSL Issues',
			name: 'ignoreSSLIssues',
			type: 'hidden',
			default: false,
		},
	];
}
