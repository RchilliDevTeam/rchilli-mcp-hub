/**
 * RChilli MCP - MyAccount OAuth2 Credentials
 *
 * Supports automatic OAuth client registration and
 * browser-based authentication using RChilli MyAccount.
 *
 * OAuth discovery, client registration, authorization,
 * and token management are handled by n8n.
 */

import type {
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class RChilliMcpOAuth2Api implements ICredentialType {
	name = 'rchilliMcpOAuth2Api';

	displayName = 'RChilli MyAccount OAuth2 API';

	icon = 'file:rchilli.png' as const;

	documentationUrl =
		'https://github.com/RchilliDevTeam/rchilli-mcp-hub/tree/main/platforms/n8n';

	extends = ['oAuth2Api'];

	properties: INodeProperties[] = [
		{
			displayName: 'Register Client Automatically',
			name: 'useDynamicClientRegistration',
			type: 'hidden',
			default: true,
		},
		{
			displayName: 'Server URL',
			name: 'serverUrl',
			type: 'hidden',
			default: 'https://mcp.rchilli.ai/mcp',
		},
		{
			displayName: 'Resource URL',
			name: 'resourceUrl',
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