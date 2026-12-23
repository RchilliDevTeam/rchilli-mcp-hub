/**
 * RChilli MCP Hub - HTTP Adapter Unit Tests
 *
 * Tests authenticated HTTP transport using mocked
 * n8n execution contexts without live API requests.
 *
 * All sensitive test values are synthetic.
 * No actual authentication credentials are used.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');

const {
	normalizeResponseHeaders,
	normalizeHttpResponse,
	createMcpTransport,
	createMcpClient,
	RCHILLI_CREDENTIAL_TYPE,
} = require('../dist/nodes/RChilli/GenericFunctions.js');

const {
	MCP_ENDPOINT,
	MCP_PROTOCOL_VERSION,
} = require('../dist/nodes/RChilli/transport/McpTypes.js');

/**
 * Creates a mocked n8n execution context.
 */
function createContext(handler) {
	const calls = [];

	const context = {
		getNode() {
			return {
				id: 'rchilli-test-node',
				name: 'RChilli Test',
				type: 'n8n-nodes-rchilli.rchilli',
				typeVersion: 1,
				position: [0, 0],
				parameters: {},
			};
		},

		helpers: {
			async httpRequestWithAuthentication(
				credentialType,
				options,
			) {
				calls.push({
					credentialType,
					options,
				});

				return handler(options);
			},
		},
	};

	return { context, calls };
}

/**
 * Creates a sample MCP request.
 */
function createRequest(overrides = {}) {
	return {
		method: 'POST',
		url: MCP_ENDPOINT,
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
		},
		body: {
			jsonrpc: '2.0',
			id: 1,
			method: 'ping',
		},
		timeout: 120000,
		...overrides,
	};
}

/**
 * TC-01: Normalize HTTP headers.
 */
test('Normalize HTTP response headers', () => {
	const result = normalizeResponseHeaders({
		'Content-Type': 'application/json',
		'Mcp-Session-Id': 'session-123',
		'Content-Length': 100,
		'Set-Cookie': ['a=1', 'b=2'],
		Invalid: { value: true },
	});

	assert.deepEqual(result, {
		'content-type': 'application/json',
		'mcp-session-id': 'session-123',
		'content-length': '100',
		'set-cookie': ['a=1', 'b=2'],
	});
});

/**
 * TC-02: Handle missing headers.
 */
test('Handle missing response headers', () => {
	assert.deepEqual(normalizeResponseHeaders(null), {});
	assert.deepEqual(normalizeResponseHeaders(undefined), {});
	assert.deepEqual(normalizeResponseHeaders([]), {});
});

/**
 * TC-03: Normalize full response.
 */
test('Normalize full HTTP response', () => {
	const response = normalizeHttpResponse({
		statusCode: 200,
		headers: {
			'Content-Type': 'application/json',
		},
		body: '{"result":{}}',
	});

	assert.equal(response.statusCode, 200);
	assert.equal(
		response.headers['content-type'],
		'application/json',
	);
	assert.equal(response.body, '{"result":{}}');
});

/**
 * TC-04: Reject invalid response.
 */
test('Reject invalid HTTP response', () => {
	for (const response of [
		null,
		{},
		{ statusCode: '200' },
		{ statusCode: 99 },
		{ statusCode: 600 },
		{ statusCode: 200.5 },
	]) {
		assert.throws(
			() => normalizeHttpResponse(response),
			/Invalid HTTP response/,
		);
	}
});

/**
 * TC-05: Handle empty response body.
 */
test('Handle empty response body', () => {
	const response = normalizeHttpResponse({
		statusCode: 202,
		headers: {},
	});

	assert.equal(response.statusCode, 202);
	assert.equal(response.body, '');
});

/**
 * TC-06: Verify authenticated POST request.
 */
test('Verify authenticated POST request', async () => {
	const { context, calls } = createContext(() => ({
		statusCode: 200,
		headers: {},
		body: '{"jsonrpc":"2.0","id":1,"result":{}}',
	}));

	const transport = createMcpTransport(context);
	const request = createRequest();

	await transport(request);

	assert.equal(calls.length, 1);

	const { credentialType, options } = calls[0];

	assert.equal(credentialType, RCHILLI_CREDENTIAL_TYPE);
	assert.equal(credentialType, 'rchilliOAuth2Api');
	assert.equal(options.method, 'POST');
	assert.equal(options.url, MCP_ENDPOINT);
	assert.equal(options.timeout, 120000);
	assert.equal(options.returnFullResponse, true);
	assert.equal(options.ignoreHttpStatusErrors, true);
	assert.equal(options.encoding, 'text');
	assert.equal(options.json, false);
	assert.equal(options.disableFollowRedirect, true);

	assert.deepEqual(
		JSON.parse(options.body),
		request.body,
	);

	assert.equal(
		options.headers.Authorization,
		undefined,
	);
});

/**
 * TC-07: Preserve buffered SSE response.
 */
test('Preserve SSE response', async () => {
	const body =
		'event: message\n' +
		'data: {"jsonrpc":"2.0","id":1,"result":{}}\n\n';

	const { context } = createContext(() => ({
		statusCode: 200,
		headers: {
			'Content-Type': 'text/event-stream',
		},
		body,
	}));

	const response = await createMcpTransport(context)(
		createRequest(),
	);

	assert.equal(response.body, body);
	assert.equal(
		response.headers['content-type'],
		'text/event-stream',
	);
});

/**
 * TC-08: Preserve HTTP error status.
 */
test('Preserve HTTP error status', async () => {
	const { context, calls } = createContext(() => ({
		statusCode: 404,
		headers: {},
		body: 'Session expired',
	}));

	const response = await createMcpTransport(context)(
		createRequest(),
	);

	assert.equal(response.statusCode, 404);
	assert.equal(response.body, 'Session expired');
	assert.equal(calls.length, 1);
});

/**
 * TC-09: Verify DELETE request.
 */
test('Verify DELETE request', async () => {
	const { context, calls } = createContext(() => ({
		statusCode: 204,
		headers: {},
	}));

	const response = await createMcpTransport(context)(
		createRequest({
			method: 'DELETE',
			body: undefined,
			headers: {
				'Mcp-Session-Id': 'session-123',
			},
		}),
	);

	assert.equal(response.statusCode, 204);
	assert.equal(calls[0].options.method, 'DELETE');
	assert.equal(calls[0].options.body, undefined);

	assert.equal(
		calls[0].options.headers['Mcp-Session-Id'],
		'session-123',
	);
});

/**
 * TC-10: Reject unauthorized endpoint.
 */
test('Reject unauthorized endpoint', async () => {
	const { context, calls } = createContext(() => ({
		statusCode: 200,
		headers: {},
		body: {},
	}));

	await assert.rejects(
		() =>
			createMcpTransport(context)(
				createRequest({
					url: 'https://example.invalid/mcp',
				}),
			),
		/Invalid RChilli MCP endpoint/,
	);

	assert.equal(calls.length, 0);
});

/**
 * TC-11: Verify sensitive information is excluded
 * from authentication errors.
 *
 * Uses a temporary synthetic value generated at runtime.
 * No actual authentication credentials are used.
 */
test('Sanitize authentication errors', async () => {
	const sensitiveValue = randomBytes(32).toString('hex');

	const { context, calls } = createContext(() => {
		throw new Error(
			`Authentication failed: ${sensitiveValue}`,
		);
	});

	await assert.rejects(
		() =>
			createMcpTransport(context)(
				createRequest(),
			),
		(error) => {
			assert.equal(
				String(error.message ?? '').includes(sensitiveValue),
				false,
				'Sensitive information exposed in error message',
			);

			assert.equal(
				JSON.stringify(error).includes(sensitiveValue),
				false,
				'Sensitive information exposed in serialized error',
			);

			assert.equal(
				String(error).includes(sensitiveValue),
				false,
				'Sensitive information exposed in error string',
			);

			assert.equal(
				String(error.stack ?? '').includes(sensitiveValue),
				false,
				'Sensitive information exposed in stack trace',
			);

			assert.equal(
				error.name === 'NodeApiError',
				true,
				'Unexpected authentication error type',
			);

			assert.equal(
				/Unable to communicate with RChilli MCP Hub/.test(
					error.message,
				),
				true,
				'Expected sanitized authentication error message',
			);

			return true;
		},
	);

	assert.equal(calls.length, 1);
});

/**
 * Creates a mocked MCP server response.
 */
function mockMcpServer(options) {
	const request = JSON.parse(options.body);

	if (request.method === 'initialize') {
		return {
			statusCode: 200,
			headers: {
				'Content-Type': 'application/json',
				'Mcp-Session-Id': 'session-123',
			},
			body: JSON.stringify({
				jsonrpc: '2.0',
				id: request.id,
				result: {
					protocolVersion: MCP_PROTOCOL_VERSION,
					capabilities: {
						tools: {},
					},
					serverInfo: {
						name: 'mock-rchilli-server',
						version: '1.0.0',
					},
				},
			}),
		};
	}

	if (request.method === 'notifications/initialized') {
		return {
			statusCode: 202,
			headers: {},
			body: '',
		};
	}

	return {
		statusCode: 200,
		headers: {
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			jsonrpc: '2.0',
			id: request.id,
			result: {},
		}),
	};
}

/**
 * TC-12: Prevent custom endpoint override.
 */
test('Prevent custom endpoint override', async () => {
	const { context, calls } =
		createContext(mockMcpServer);

	const client = createMcpClient(context, {
		endpoint: 'https://example.invalid/mcp',
	});

	await client.initialize();

	assert.ok(calls.length > 0);

	for (const call of calls) {
		assert.equal(call.options.url, MCP_ENDPOINT);
	}
});

/**
 * TC-13: Verify MCP initialization.
 */
test('Verify MCP initialization through adapter', async () => {
	const { context, calls } =
		createContext(mockMcpServer);

	const client = createMcpClient(context);

	const result = await client.initialize();

	assert.equal(
		result.protocolVersion,
		MCP_PROTOCOL_VERSION,
	);

	assert.equal(
		client.getSession().sessionId,
		'session-123',
	);

	assert.equal(
		client.getSession().initialized,
		true,
	);

	assert.equal(calls.length, 2);
});

/**
 * TC-14: Verify session header propagation.
 */
test('Verify session header propagation', async () => {
	const { context, calls } =
		createContext(mockMcpServer);

	const client = createMcpClient(context);

	await client.initialize();
	await client.ping();

	assert.equal(calls.length, 3);

	for (const call of calls.slice(1)) {
		const headers = normalizeResponseHeaders(
			call.options.headers,
		);

		assert.equal(
			headers['mcp-session-id'],
			'session-123',
		);

		assert.equal(
			headers['mcp-protocol-version'],
			MCP_PROTOCOL_VERSION,
		);
	}
});

test('Route MyAccount credential through transport', async () => {
 const { context, calls } = createContext(() => ({ statusCode: 200, headers: {}, body: '{}' }));
 await createMcpTransport(context, 'rchilliMcpOAuth2Api')(createRequest());
 assert.equal(calls.length, 1);
 assert.equal(calls[0].credentialType, 'rchilliMcpOAuth2Api');
 assert.equal(calls[0].options.url, MCP_ENDPOINT);
 assert.equal(calls[0].options.disableFollowRedirect, true);
});

test('Reject unsupported credential type before HTTP request', async () => {
 const { context, calls } = createContext(() => ({ statusCode: 200, headers: {} }));
 await assert.rejects(() => createMcpTransport(context, 'unsupported')(createRequest()), /Unsupported RChilli authentication credential type/);
 assert.equal(calls.length, 0);
});

test('Route MyAccount credential through client factory', async () => {
 const { context, calls } = createContext(mockMcpServer);
 const client = createMcpClient(context, {}, 'rchilliMcpOAuth2Api');
 await client.initialize();
 await client.ping();
 assert.equal(calls.length, 3);
 assert.ok(calls.every(c => c.credentialType === 'rchilliMcpOAuth2Api'));
});

test('Sanitize MyAccount authentication errors', async () => {
 const synthetic = randomBytes(32).toString('hex');
 const { context, calls } = createContext(() => { throw new Error(synthetic); });
 await assert.rejects(() => createMcpTransport(context, 'rchilliMcpOAuth2Api')(createRequest()), error => {
  assert.equal(error.name, 'NodeApiError');
  for (const value of [error.message, error.stack, String(error), JSON.stringify(error)]) assert.equal(String(value).includes(synthetic), false);
  return true;
 });
 assert.equal(calls.length, 1);
});

test('Transport removes unauthorized request headers', async () => {
 const { context, calls } = createContext(() => ({ statusCode: 200, headers: {}, body: '{}' }));
 for (const credential of ['rchilliOAuth2Api', 'rchilliMcpOAuth2Api']) {
  await createMcpTransport(context, credential)(createRequest({ headers: {
   Accept: 'application/json', Authorization: 'Bearer SYNTHETIC_VALUE', Cookie: 'SYNTHETIC_VALUE', 'X-API-Key': 'SYNTHETIC_VALUE', 'Proxy-Authorization': 'SYNTHETIC_VALUE',
  }}));
 }
 assert.equal(calls.length, 2);
 for (const call of calls) assert.deepEqual(call.options.headers, { Accept: 'application/json' });
});
test('Transport rejects header injection before HTTP request', async () => {
 const { context, calls } = createContext(() => ({ statusCode: 200, headers: {}, body: '{}' }));
 await assert.rejects(() => createMcpTransport(context)(createRequest({ headers: { Accept: 'application/json\r\nX-Injected: value' } })), /Invalid MCP request header/);
 assert.equal(calls.length, 0);
});
test('Ignore unsafe response header keys', () => {
 const headers = JSON.parse('{"__proto__":"synthetic","constructor":"synthetic","prototype":"synthetic","Content-Type":"application/json"}');
 assert.deepEqual(normalizeResponseHeaders(headers), { 'content-type': 'application/json' });
});

test('Reject duplicate session headers before normalization',()=>{
 assert.throws(()=>normalizeResponseHeaders({'Mcp-Session-Id':'first','mcp-session-id':'second'}), /Invalid MCP session ID/);
});
test('Reject malformed session header types',()=>{
 for(const value of [123,null,[],['first','second'],{}]) assert.throws(()=>normalizeResponseHeaders({'Mcp-Session-Id':value}), /Invalid MCP session ID/);
 assert.deepEqual(normalizeResponseHeaders({'Mcp-Session-Id':['valid']}),{'mcp-session-id':['valid']});
});
test('Reject duplicate session headers through authenticated adapter',async()=>{
 const {context,calls}=createContext(()=>({statusCode:200,headers:{'Mcp-Session-Id':'first','mcp-session-id':'second'},body:'{}'}));
 await assert.rejects(()=>createMcpTransport(context)(createRequest()), /Unable to communicate with RChilli MCP Hub/);
 assert.equal(calls.length,1);
});
