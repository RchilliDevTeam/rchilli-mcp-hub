
/**
 * RChilli MCP Hub - Authenticated HTTP Adapter
 *
 * Connects the MCP client with n8n's OAuth2
 * authentication and HTTP request framework.
 *
 * Supports JSON and buffered SSE responses while
 * preserving MCP session headers and HTTP status codes.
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

/**
 * Registered n8n credential name.
 */
export const RCHILLI_CREDENTIAL_TYPE = 'rchilliOAuth2Api';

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

	for (const [name, value] of Object.entries(headers)) {
		const key = name.toLowerCase();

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
 * Authorization headers and access tokens are managed
 * by the n8n OAuth2 credential framework.
 */
export function createMcpTransport(
	context: RChilliExecutionContext,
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

		const options: IHttpRequestOptions = {
			method: request.method,
			url: request.url,
			headers: {
				...request.headers,
			},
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
			const response: unknown =
				await context.helpers.httpRequestWithAuthentication.call(
					context,
					RCHILLI_CREDENTIAL_TYPE,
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
 * Each client maintains its own MCP session.
 */
export function createMcpClient(
	context: RChilliExecutionContext,
	config: Partial<McpTransportConfig> = {},
): McpClient {
	return new McpClient(
		createMcpTransport(context),
		{
			...config,
			endpoint: MCP_ENDPOINT,
		},
	);
}
