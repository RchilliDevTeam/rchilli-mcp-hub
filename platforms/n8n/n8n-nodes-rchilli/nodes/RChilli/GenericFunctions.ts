/**
 * RChilli MCP Hub - Authenticated HTTP Adapter
 *
 * Connects the MCP client with n8n's OAuth2
 * authentication and HTTP request framework.
 *
 * Supports:
 * - MyAccount OAuth2 authentication
 * - Client Credentials authentication
 * - JSON and buffered SSE responses
 * - MCP session headers and HTTP status codes
 *
 * Authentication credentials and tokens are managed
 * by the n8n OAuth2 credential framework.
 */

import type {
	IExecuteFunctions,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
} from 'n8n-workflow';

import {
	NodeApiError,
	NodeOperationError,
} from 'n8n-workflow';

import {
	McpClient,
	type McpHttpTransport,
	type McpRequestOptions,
} from './transport/McpClient';

import {
	MCP_ENDPOINT,
	type McpHttpResponse,
	type McpTransportConfig,
} from './transport/McpTypes';

import { sanitizeRequestHeaders, isUnsafeObjectKey } from './transport/McpSecurity';

/**
 * Existing Client Credentials authentication.
 *
 * Retained as the default for backward compatibility.
 */
export const RCHILLI_CREDENTIAL_TYPE = 'rchilliOAuth2Api';

/**
 * MyAccount OAuth2 authentication.
 *
 * Supports automatic OAuth client registration
 * and browser-based account authorization.
 */
export const RCHILLI_MYACCOUNT_CREDENTIAL_TYPE =
	'rchilliMcpOAuth2Api';

/**
 * Supported RChilli authentication credential types.
 */
export type RChilliCredentialType =
	| typeof RCHILLI_CREDENTIAL_TYPE
	| typeof RCHILLI_MYACCOUNT_CREDENTIAL_TYPE;

/**
 * Supported n8n execution contexts.
 */
export type RChilliExecutionContext =
	| IExecuteFunctions
	| ILoadOptionsFunctions;

/**
 * Checks whether a value is a non-array object.
 */
function isObject(
	value: unknown,
): value is Record<string, unknown> {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value)
	);
}

/**
 * Normalizes HTTP response headers.
 */
export function normalizeResponseHeaders(
	headers: unknown,
): McpHttpResponse['headers'] {
	const normalized: McpHttpResponse['headers'] = {};

	if (!isObject(headers)) {
		return normalized;
	}

	let sessionHeaderSeen = false;
	for (const [name, value] of Object.entries(headers)) {
		const key = name.toLowerCase();
        if (key === 'mcp-session-id') {
            if (sessionHeaderSeen) throw new Error('Invalid MCP session ID.');
            sessionHeaderSeen = true;
            if (typeof value !== 'string' && !(Array.isArray(value) && value.length === 1 && typeof value[0] === 'string')) throw new Error('Invalid MCP session ID.');
        }

		if (isUnsafeObjectKey(key)) {
			continue;
		}

		if (typeof value === 'string') {
			normalized[key] = value;
		} else if (typeof value === 'number') {
			normalized[key] = String(value);
		} else if (
			Array.isArray(value) &&
			value.every(
				(item: unknown) => typeof item === 'string',
			)
		) {
			normalized[key] = value as string[];
		}
	}

	return normalized;
}

/**
 * Converts n8n's full HTTP response into
 * the MCP transport response format.
 */
export function normalizeHttpResponse(
	response: unknown,
): McpHttpResponse {
	if (
		!isObject(response) ||
		typeof response.statusCode !== 'number' ||
		!Number.isInteger(response.statusCode) ||
		response.statusCode < 100 ||
		response.statusCode > 599
	) {
		throw new Error(
			'Invalid HTTP response received from RChilli MCP Hub.',
		);
	}

	return {
		statusCode: response.statusCode,
		headers: normalizeResponseHeaders(response.headers),
		body: response.body ?? '',
	};
}

/**
 * Creates an authenticated MCP HTTP transport.
 *
 * Supports both MyAccount OAuth2 and Client Credentials.
 *
 * Authorization headers and access tokens are managed
 * by the n8n OAuth2 credential framework.
 *
 * Existing Client Credentials authentication remains
 * the default for backward compatibility.
 */
export function createMcpTransport(
	context: RChilliExecutionContext,
	credentialType: RChilliCredentialType =
		RCHILLI_CREDENTIAL_TYPE,
): McpHttpTransport {
	return async (
		request: McpRequestOptions,
	): Promise<McpHttpResponse> => {
		// Prevent credentials from being sent to
		// an unexpected or user-controlled endpoint.
		if (request.url !== MCP_ENDPOINT) {
			throw new NodeOperationError(
				context.getNode(),
				'Invalid RChilli MCP endpoint.',
			);
		}

		// Restrict authentication to supported
		// RChilli credential types.
		if (
			credentialType !== RCHILLI_CREDENTIAL_TYPE &&
			credentialType !== RCHILLI_MYACCOUNT_CREDENTIAL_TYPE
		) {
			throw new NodeOperationError(
				context.getNode(),
				'Unsupported RChilli authentication credential type.',
			);
		}

		const options: IHttpRequestOptions = {
			method: request.method,
			url: request.url,
			headers: sanitizeRequestHeaders(request.headers),
			timeout: request.timeout,
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
			encoding: 'text',
			json: false,
			disableFollowRedirect: true,
		};

		if (request.body !== undefined) {
			options.body = JSON.stringify(request.body);
		}

		try {
			// Delegate authentication and token management
			// to n8n's OAuth2 credential framework.
			const response: unknown =
				await context.helpers.httpRequestWithAuthentication.call(
					context,
					credentialType,
					options,
				);

			return normalizeHttpResponse(response);
		} catch {
			// Do not expose raw HTTP errors that may
			// contain credentials or authorization headers.
			throw new NodeApiError(
				context.getNode(),
				{
					message:
						'Authenticated request to RChilli MCP Hub failed.',
				},
				{
					message:
						'Unable to communicate with RChilli MCP Hub.',
					description:
						'Verify OAuth2 credentials, network connectivity, and MCP server availability.',
				},
			);
		}
	};
}

/**
 * Creates an authenticated MCP client for the
 * current n8n execution context.
 *
 * Supports both registered RChilli credential types.
 *
 * Each client maintains its own MCP session.
 *
 * The MCP endpoint is fixed to prevent credentials
 * from being transmitted to unauthorized endpoints.
 */
export function createMcpClient(
	context: RChilliExecutionContext,
	config: Partial<McpTransportConfig> = {},
	credentialType: RChilliCredentialType =
		RCHILLI_CREDENTIAL_TYPE,
): McpClient {
	return new McpClient(
		createMcpTransport(context, credentialType),
		{
			...config,
			endpoint: MCP_ENDPOINT,
		},
	);
}
