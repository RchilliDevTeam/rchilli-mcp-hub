
/**
 * RChilli MCP Hub - Response Parser
 *
 * Handles JSON and Server-Sent Event responses
 * received through MCP Streamable HTTP transport.
 *
 * Security:
 * - Sanitizes remote JSON-RPC error messages.
 * - Prevents exposure of remote error data.
 * - Preserves JSON-RPC error codes.
 * - Prevents exposure of malformed response content.
 *
 * Copyright (c) 2026 RChilli Inc.
 */

import { jsonParse } from 'n8n-workflow';

import {
	JSON_RPC_VERSION,
	type JsonObject,
	type JsonRpcId,
	type JsonRpcResponse,
	type JsonRpcError,
	type McpHttpResponse,
} from './McpTypes';

import {
	getSafeProtocolErrorMessage,
} from './McpSecurity';

/**
 * Represents a JSON-RPC protocol error.
 */
export class McpProtocolError extends Error {
	constructor(
		message: string,
		public readonly code?: number,
		public readonly data?: unknown,
	) {
		super(message);
		this.name = 'McpProtocolError';
	}
}

/**
 * Checks whether a value is a non-array object.
 */
function isObject(value: unknown): value is JsonObject {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value)
	);
}

/**
 * Checks whether a value is a valid JSON-RPC ID.
 */
function isValidId(value: unknown): value is JsonRpcId {
	return (
		typeof value === 'string' ||
		(typeof value === 'number' && Number.isFinite(value))
	);
}

/**
 * Retrieves an HTTP header using case-insensitive matching.
 */
export function getResponseHeader(
	headers: McpHttpResponse['headers'],
	headerName: string,
): string | undefined {
	const normalizedName = headerName.toLowerCase();

	for (const [name, value] of Object.entries(headers)) {
		if (name.toLowerCase() === normalizedName) {
			return Array.isArray(value) ? value[0] : value;
		}
	}

	return undefined;
}

/**
 * Parses JSON without exposing raw response content
 * in parsing errors.
 */
function parseJson(value: string): unknown {
	const invalidJson = Symbol('invalid-json');

	const parsed = jsonParse<unknown>(value, {
		fallbackValue: invalidJson,
	});

	if (parsed === invalidJson) {
		throw new McpProtocolError(
			'Invalid JSON received from the MCP server.',
		);
	}

	return parsed;
}

/**
 * Parses completed Server-Sent Event messages.
 *
 * Supports:
 * - LF and CRLF line endings
 * - Multiple data lines
 * - SSE comments and heartbeat events
 * - Multiple events in one response
 */
export function parseSseMessages(body: string): unknown[] {
	const messages: unknown[] = [];
	let dataLines: string[] = [];

	const flushEvent = (): void => {
		if (dataLines.length === 0) {
			return;
		}

		const payload = dataLines.join('\n');
		dataLines = [];

		if (payload.trim() === '') {
			return;
		}

		messages.push(parseJson(payload));
	};

	const normalizedBody = body
		.replace(/^\uFEFF/, '')
		.replace(/\r\n/g, '\n')
		.replace(/\r/g, '\n');

	for (const line of normalizedBody.split('\n')) {
		if (line === '') {
			flushEvent();
			continue;
		}

		if (line.startsWith(':')) {
			continue;
		}

		const separatorIndex = line.indexOf(':');

		const field =
			separatorIndex === -1
				? line
				: line.slice(0, separatorIndex);

		let value =
			separatorIndex === -1
				? ''
				: line.slice(separatorIndex + 1);

		if (value.startsWith(' ')) {
			value = value.slice(1);
		}

		if (field === 'data') {
			dataLines.push(value);
		}
	}

	return messages;
}

/**
 * Converts an HTTP response body into MCP messages.
 */
export function parseMcpMessages(
	body: unknown,
	contentType?: string,
): unknown[] {
	if (body === undefined || body === null || body === '') {
		return [];
	}

	const mediaType = contentType
		?.split(';')[0]
		.trim()
		.toLowerCase();

	if (mediaType === 'text/event-stream') {
		if (typeof body !== 'string') {
			throw new McpProtocolError(
				'Expected a text body for the MCP SSE response.',
			);
		}

		return parseSseMessages(body);
	}

	if (mediaType && mediaType !== 'application/json') {
		throw new McpProtocolError(
			'Unsupported MCP response content type.',
		);
	}

	const parsed =
		typeof body === 'string'
			? parseJson(body.replace(/^\uFEFF/, ''))
			: body;

	if (!isObject(parsed)) {
		throw new McpProtocolError(
			'Expected a JSON-RPC response object.',
		);
	}

	return [parsed];
}

/**
 * Validates the structure of a JSON-RPC error.
 */
function isJsonRpcError(
	value: unknown,
): value is JsonRpcError {
	return (
		isObject(value) &&
		typeof value.code === 'number' &&
		Number.isInteger(value.code) &&
		typeof value.message === 'string'
	);
}

/**
 * Validates a JSON-RPC response.
 */
function isJsonRpcResponse(
	value: unknown,
): value is JsonRpcResponse {
	if (!isObject(value)) {
		return false;
	}

	if (value.jsonrpc !== JSON_RPC_VERSION) {
		return false;
	}

	const hasResult = Object.prototype.hasOwnProperty.call(
		value,
		'result',
	);

	const hasError = Object.prototype.hasOwnProperty.call(
		value,
		'error',
	);

	if (hasResult === hasError) {
		return false;
	}

	if (hasError) {
		return (
			(value.id === null || isValidId(value.id)) &&
			isJsonRpcError(value.error)
		);
	}

	return isValidId(value.id);
}

/**
 * Finds the JSON-RPC response matching a request ID.
 *
 * Unrelated notifications and responses are ignored.
 */
export function findMcpResponse(
	messages: unknown[],
	requestId: JsonRpcId,
): JsonRpcResponse {
	for (const message of messages) {
		if (!isObject(message) || message.id !== requestId) {
			continue;
		}

		if (!isJsonRpcResponse(message)) {
			throw new McpProtocolError(
				'Invalid JSON-RPC response structure.',
			);
		}

		return message;
	}

	throw new McpProtocolError(
		'No matching JSON-RPC response was received.',
	);
}

/**
 * Extracts the result or raises a sanitized JSON-RPC
 * protocol error.
 *
 * Remote error messages and error data are intentionally
 * excluded because they may contain sensitive information.
 *
 * The original numeric JSON-RPC error code is preserved
 * for protocol-level error handling.
 *
 * Successful tool results remain unchanged.
 */
export function extractMcpResult(
	response: JsonRpcResponse,
): unknown {
	if ('error' in response) {
		const errorCode = response.error.code;

		throw new McpProtocolError(
			getSafeProtocolErrorMessage(errorCode),
			errorCode,
		);
	}

	return response.result;
}

/**
 * Parses an HTTP response and extracts the matching
 * JSON-RPC result.
 *
 * HTTP failures expose only the status code and never
 * include the raw response body or response headers.
 */
export function parseMcpResponse(
	response: McpHttpResponse,
	requestId: JsonRpcId,
): unknown {
	if (response.statusCode < 200 || response.statusCode >= 300) {
		throw new McpProtocolError(
			`MCP HTTP request failed with status ${response.statusCode}.`,
		);
	}

	const contentType = getResponseHeader(
		response.headers,
		'content-type',
	);

	const messages = parseMcpMessages(
		response.body,
		contentType,
	);

	const matchingResponse = findMcpResponse(
		messages,
		requestId,
	);

	return extractMcpResult(matchingResponse);
}
