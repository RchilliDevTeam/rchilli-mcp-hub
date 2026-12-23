
/**
 * RChilli MCP Hub - Response Parser Regression Tests
 *
 * Validates JSON and SSE parsing, protocol errors,
 * and sensitive response-content protection.
 *
 * All sensitive test values are synthetic.
 * No live API requests or credentials required.
 *
 * Copyright (c) 2026 RChilli Inc.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
	McpProtocolError,
	parseMcpMessages,
	parseSseMessages,
	parseMcpResponse,
} = require('../dist/nodes/RChilli/transport/McpResponseParser.js');

const mockResponse = {
	jsonrpc: '2.0',
	id: 1,
	result: {
		success: true,
	},
};

/**
 * Verifies that sensitive values are not exposed
 * through any standard error representation.
 */
function assertNoSensitiveExposure(error, marker) {
	for (const value of [
		error.message,
		error.stack,
		String(error),
		JSON.stringify(error),
	]) {
		assert.equal(
			String(value).includes(marker),
			false,
			'Sensitive information exposed in error',
		);
	}
}

/**
 * Creates a mocked HTTP response.
 */
function createResponse(
	payload,
	contentType = 'application/json',
	statusCode = 200,
) {
	return {
		statusCode,
		headers: {
			'content-type': contentType,
		},
		body: contentType === 'text/event-stream'
			? `data: ${JSON.stringify(payload)}\n\n`
			: JSON.stringify(payload),
	};
}

// TC-01
test('Parse valid JSON response', () => {
	const result = parseMcpMessages(
		JSON.stringify(mockResponse),
		'application/json',
	);

	assert.deepEqual(result, [mockResponse]);
});

// TC-02
test('Reject malformed JSON response', () => {
	assert.throws(
		() => parseMcpMessages(
			'{"invalid":}',
			'application/json',
		),
		{
			name: 'McpProtocolError',
			message: 'Invalid JSON received from the MCP server.',
		},
	);
});

// TC-03
test('Parse valid SSE response', () => {
	const body =
		`data: ${JSON.stringify(mockResponse)}\n\n`;

	assert.deepEqual(
		parseSseMessages(body),
		[mockResponse],
	);
});

// TC-04
test('Reject malformed SSE JSON payload', () => {
	assert.throws(
		() => parseSseMessages(
			'data: {"invalid":}\n\n',
		),
		McpProtocolError,
	);
});

// TC-05
test('Do not expose malformed response content', () => {
	const marker = 'SYNTHETIC_SENSITIVE_VALUE';

	assert.throws(
		() => parseMcpMessages(
			`{"value":"${marker}"`,
			'application/json',
		),
		(error) => {
			assert.ok(error instanceof McpProtocolError);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-06
test('Distinguish valid JSON primitives from malformed JSON', () => {
	for (const input of ['null', 'false', '0', '""']) {
		assert.throws(
			() => parseMcpMessages(
				input,
				'application/json',
			),
			{
				name: 'McpProtocolError',
				message: 'Expected a JSON-RPC response object.',
			},
		);
	}
});

// TC-07
test('Preserve valid SSE JSON primitive values', () => {
	const body =
		'data: null\n\n' +
		'data: false\n\n' +
		'data: 0\n\n' +
		'data: ""\n\n';

	assert.deepEqual(
		parseSseMessages(body),
		[null, false, 0, ''],
	);
});

// TC-08
test('Extract matching JSON-RPC result', () => {
	const result = parseMcpResponse(
		createResponse(mockResponse),
		1,
	);

	assert.deepEqual(result, {
		success: true,
	});
});

// TC-09
test('Preserve JSON-RPC error code without exposing remote data', () => {
	const marker = 'SYNTHETIC_SENSITIVE_VALUE';

	const response = createResponse({
		jsonrpc: '2.0',
		id: 1,
		error: {
			code: -32602,
			message: `${marker}_MESSAGE`,
			data: {
				reason: `${marker}_DATA`,
			},
		},
	});

	assert.throws(
		() => parseMcpResponse(response, 1),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(error.code, -32602);
			assert.equal(error.message, 'Invalid parameters');
			assert.equal(error.data, undefined);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-10
test('Reject malformed JSON through complete response parser', () => {
	assert.throws(
		() => parseMcpResponse(
			{
				statusCode: 200,
				headers: {
					'content-type': 'application/json',
				},
				body: '{"invalid":}',
			},
			1,
		),
		{
			name: 'McpProtocolError',
			message: 'Invalid JSON received from the MCP server.',
		},
	);
});

// TC-11
test('Prevent remote JSON-RPC credential exposure', () => {
	const marker = 'SYNTHETIC_PRIVATE_VALUE';

	const response = createResponse({
		jsonrpc: '2.0',
		id: 1,
		error: {
			code: -32603,
			message: `Internal failure: ${marker}`,
			data: {
				access_token: marker,
				refresh_token: marker,
				client_secret: marker,
				nested: {
					authorization: marker,
				},
			},
		},
	});

	assert.throws(
		() => parseMcpResponse(response, 1),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(error.code, -32603);
			assert.equal(
				error.message,
				'MCP server internal error.',
			);
			assert.equal(error.data, undefined);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-12
test('Prevent credential exposure through SSE protocol errors', () => {
	const marker = 'SYNTHETIC_SSE_PRIVATE_VALUE';

	const response = createResponse(
		{
			jsonrpc: '2.0',
			id: 1,
			error: {
				code: -32600,
				message: marker,
				data: {
					authorization: marker,
				},
			},
		},
		'text/event-stream',
	);

	assert.throws(
		() => parseMcpResponse(response, 1),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(error.code, -32600);
			assert.equal(
				error.message,
				'Invalid MCP request.',
			);
			assert.equal(error.data, undefined);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-13
test('Sanitize unknown JSON-RPC error codes', () => {
	const marker = 'SYNTHETIC_UNKNOWN_ERROR';

	const response = createResponse({
		jsonrpc: '2.0',
		id: 1,
		error: {
			code: -32099,
			message: `${marker}_MESSAGE`,
			data: `${marker}_DATA`,
		},
	});

	assert.throws(
		() => parseMcpResponse(response, 1),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(error.code, -32099);
			assert.equal(
				error.message,
				'RChilli MCP request failed.',
			);
			assert.equal(error.data, undefined);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-14
test('Do not expose HTTP error response body', () => {
	const marker = 'SYNTHETIC_HTTP_PRIVATE_VALUE';

	const response = createResponse(
		{
			message: marker,
			access_token: marker,
		},
		'application/json',
		401,
	);

	assert.throws(
		() => parseMcpResponse(response, 1),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(
				error.message,
				'MCP HTTP request failed with status 401.',
			);

			assertNoSensitiveExposure(error, marker);

			return true;
		},
	);
});

// TC-15
test('Preserve legitimate recruitment tool results', () => {
	const expected = {
		content: [
			{
				type: 'text',
				text: JSON.stringify({
					job_title: 'Python Developer',
					skills: [
						'Python',
						'SQL',
						'FastAPI',
					],
				}),
			},
		],
		structuredContent: {
			job_title: 'Python Developer',
			skills: [
				'Python',
				'SQL',
				'FastAPI',
			],
			experience: 5,
		},
		isError: false,
	};

	const response = createResponse({
		jsonrpc: '2.0',
		id: 1,
		result: expected,
	});

	const result = parseMcpResponse(response, 1);

	assert.deepEqual(result, expected);
});
