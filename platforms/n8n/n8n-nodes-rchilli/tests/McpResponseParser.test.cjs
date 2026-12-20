
/**
 * RChilli MCP Hub - Response Parser Regression Tests
 *
 * Validates JSON and SSE parsing, protocol errors,
 * and sensitive response-content protection.
 *
 * No live API requests or credentials required.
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
			assert.equal(error.message.includes(marker), false);
			assert.equal(String(error).includes(marker), false);
			assert.equal(JSON.stringify(error).includes(marker), false);
			assert.equal(error.stack.includes(marker), false);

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
		{
			statusCode: 200,
			headers: {
				'content-type': 'application/json',
			},
			body: JSON.stringify(mockResponse),
		},
		1,
	);

	assert.deepEqual(result, {
		success: true,
	});
});

// TC-09
test('Preserve JSON-RPC protocol error details', () => {
	assert.throws(
		() => parseMcpResponse(
			{
				statusCode: 200,
				headers: {
					'content-type': 'application/json',
				},
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					error: {
						code: -32602,
						message: 'Invalid parameters',
						data: {
							reason: 'Synthetic test error',
						},
					},
				}),
			},
			1,
		),
		(error) => {
			assert.ok(error instanceof McpProtocolError);
			assert.equal(error.code, -32602);
			assert.equal(error.message, 'Invalid parameters');
			assert.deepEqual(error.data, {
				reason: 'Synthetic test error',
			});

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
