/**
 * RChilli MCP Hub - MCP Client Unit Tests
 *
 * Uses mocked HTTP responses.
 * No production API requests or credentials required.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
	McpClient,
} = require('../dist/nodes/RChilli/transport/McpClient.js');

const {
	MCP_PROTOCOL_VERSION,
} = require('../dist/nodes/RChilli/transport/McpTypes.js');

function createMockTransport() {
	const requests = [];

	const transport = async (options) => {
		requests.push(options);

		if (options.method === 'DELETE') {
			return {
				statusCode: 200,
				headers: {},
				body: '',
			};
		}

		const request = options.body;

		const respond = (result, headers = {}) => ({
			statusCode: 200,
			headers: {
				'content-type': 'application/json',
				...headers,
			},
			body: {
				jsonrpc: '2.0',
				id: request.id,
				result,
			},
		});

		switch (request.method) {
			case 'initialize':
				return respond(
					{
						protocolVersion: MCP_PROTOCOL_VERSION,
						capabilities: {
							tools: {},
						},
						serverInfo: {
							name: 'RChilli Mock Server',
							version: '1.0.0',
						},
					},
					{
						'Mcp-Session-Id': 'mock-session-123',
					},
				);

			case 'notifications/initialized':
				return {
					statusCode: 202,
					headers: {},
					body: '',
				};

			case 'tools/list':
				if (request.params?.cursor === 'page-2') {
					return respond({
						tools: [
							{
								name: 'mock_match_tool',
								inputSchema: {
									type: 'object',
								},
							},
						],
					});
				}

				return respond({
					tools: [
						{
							name: 'mock_resume_tool',
							inputSchema: {
								type: 'object',
							},
						},
					],
					nextCursor: 'page-2',
				});

			case 'tools/call':
				return respond({
					content: [
						{
							type: 'text',
							text: 'Mock tool execution successful',
						},
					],
					isError: false,
				});

			case 'ping':
				return respond({});

			default:
				throw new Error(
					`Unexpected method: ${request.method}`,
				);
		}
	};

	return { transport, requests };
}

test('MCP initialization and session management', async () => {
	const { transport, requests } = createMockTransport();
	const client = new McpClient(transport);

	const result = await client.initialize();

	assert.equal(
		result.protocolVersion,
		MCP_PROTOCOL_VERSION,
	);

	assert.equal(
		client.getSession().initialized,
		true,
	);

	assert.equal(
		client.getSession().sessionId,
		'mock-session-123',
	);

	assert.equal(requests.length, 2);

	assert.equal(
		requests[1].headers['Mcp-Session-Id'],
		'mock-session-123',
	);

	assert.equal(
		requests[1].body.method,
		'notifications/initialized',
	);

	assert.equal(
		requests[1].body.id,
		undefined,
	);
});

test('MCP tool discovery with pagination', async () => {
	const { transport } = createMockTransport();
	const client = new McpClient(transport);

	const tools = await client.listAllTools();

	assert.equal(tools.length, 2);

	assert.equal(
		tools[0].name,
		'mock_resume_tool',
	);

	assert.equal(
		tools[1].name,
		'mock_match_tool',
	);
});

test('MCP tool execution', async () => {
	const { transport, requests } = createMockTransport();
	const client = new McpClient(transport);

	const result = await client.callTool(
		'mock_resume_tool',
		{
			text: 'Synthetic resume data',
		},
	);

	assert.equal(result.isError, false);

	assert.equal(
		result.content[0].text,
		'Mock tool execution successful',
	);

	const toolRequest = requests.find(
		(request) =>
			request.body?.method === 'tools/call',
	);

	assert.equal(
		toolRequest.body.params.name,
		'mock_resume_tool',
	);

	assert.equal(
		toolRequest.body.params.arguments.text,
		'Synthetic resume data',
	);
});

test('MCP ping', async () => {
	const { transport } = createMockTransport();
	const client = new McpClient(transport);

	assert.equal(await client.ping(), true);
});

test('MCP session termination', async () => {
	const { transport, requests } = createMockTransport();
	const client = new McpClient(transport);

	await client.initialize();
	await client.close();

	assert.equal(
		client.getSession().initialized,
		false,
	);

	assert.equal(
		client.getSession().sessionId,
		undefined,
	);

	assert.equal(
		requests[requests.length - 1].method,
		'DELETE',
	);
});

test('Reject empty tool name', async () => {
	const { transport, requests } = createMockTransport();
	const client = new McpClient(transport);

	await assert.rejects(
		() => client.callTool(''),
		/MCP tool name is required/,
	);

	assert.equal(requests.length, 0);
});

test('Reuse concurrent initialization', async () => {
	const { transport, requests } = createMockTransport();
	const client = new McpClient(transport);

	await Promise.all([
		client.initialize(),
		client.initialize(),
		client.initialize(),
	]);

	const initializeRequests = requests.filter(
		(request) =>
			request.body?.method === 'initialize',
	);

	assert.equal(initializeRequests.length, 1);
});

test('Reject unsupported protocol version', async () => {
	const { transport } = createMockTransport();

	const client = new McpClient(async (options) => {
		const response = await transport(options);

		if (options.body?.method === 'initialize') {
			response.body.result.protocolVersion =
				'unsupported-version';
		}

		return response;
	});

	await assert.rejects(
		() => client.initialize(),
		/Unsupported MCP protocol version/,
	);

	assert.equal(
		client.getSession().initialized,
		false,
	);
});

test('Invalidate expired MCP session without replay', async () => {
	const { transport } = createMockTransport();
	let toolCalls = 0;

	const client = new McpClient(async (options) => {
		if (options.body?.method === 'tools/call') {
			toolCalls++;

			return {
				statusCode: 404,
				headers: {},
				body: '',
			};
		}

		return transport(options);
	});

	await assert.rejects(
		() => client.callTool('mock_resume_tool'),
		/MCP session expired/,
	);

	assert.equal(toolCalls, 1);

	assert.equal(
		client.getSession().initialized,
		false,
	);
});

test('Preserve MCP tool-level errors', async () => {
	const { transport } = createMockTransport();

	const client = new McpClient(async (options) => {
		const response = await transport(options);

		if (options.body?.method === 'tools/call') {
			response.body.result = {
				content: [
					{
						type: 'text',
						text: 'Mock tool error',
					},
				],
				isError: true,
			};
		}

		return response;
	});

	const result = await client.callTool('mock_resume_tool');

	assert.equal(result.isError, true);
});

test('Negotiate literal MCP protocol 2025-11-25 and propagate headers', async () => {
 const { transport, requests } = createMockTransport();
 const client = new McpClient(async options => {
  const response = await transport(options);
  if (options.body?.method === 'initialize') response.body.result.protocolVersion = '2025-11-25';
  return response;
 });
 const result = await client.initialize();
 assert.equal(requests[0].body.params.protocolVersion, '2025-11-25');
 assert.equal(result.protocolVersion, '2025-11-25');
 await client.ping();
 await client.close();
 assert.equal(requests.length, 4);
 for (const request of requests.slice(1)) {
  const headers = Object.fromEntries(Object.entries(request.headers).map(([k,v]) => [k.toLowerCase(), v]));
  assert.equal(headers['mcp-protocol-version'], '2025-11-25');
 }
});

// Security regression tests (synthetic values only).
test('Do not expose unsupported protocol version', async () => {
 const { transport, requests } = createMockTransport();
 const marker = 'SYNTHETIC_PRIVATE_PROTOCOL';
 const client = new McpClient(async options => {
  const response = await transport(options);
  response.body.result.protocolVersion = marker;
  return response;
 });
 await assert.rejects(() => client.initialize(), error => {
  assert.equal(error.message, 'Unsupported MCP protocol version.');
  for (const value of [error.message, error.stack, JSON.stringify(error)]) assert.ok(!String(value).includes(marker));
  return true;
 });
 assert.equal(requests.length, 1);
 assert.equal(client.getSession().sessionId, undefined);
});

for (const [label, headers] of [
 ['empty', {'Mcp-Session-Id': ''}],
 ['CRLF', {'Mcp-Session-Id': 'SYNTHETIC_PRIVATE\r\nvalue'}],
 ['space', {'Mcp-Session-Id': 'invalid session'}],
 ['non-ASCII', {'Mcp-Session-Id': 'invalid\u00e9'}],
 ['multiple values', {'Mcp-Session-Id': ['one', 'two']}],
 ['duplicate names', {'Mcp-Session-Id': 'one', 'mcp-session-id': 'two'}],
 ['combined values', {'Mcp-Session-Id': 'one,two'}],
]) {
 test(`Reject ${label} session ID before notification`, async () => {
  const { transport, requests } = createMockTransport();
  const client = new McpClient(async options => {
   const response = await transport(options);
   response.headers = {'content-type': 'application/json', ...headers};
   return response;
  });
  await assert.rejects(() => client.initialize(), {message: 'Invalid MCP session ID.'});
  assert.equal(requests.length, 1);
  assert.equal(client.getSession().sessionId, undefined);
  assert.equal(client.getSession().initialized, false);
 });
}

test('Allow stateless MCP initialization', async () => {
 const { transport, requests } = createMockTransport();
 const client = new McpClient(async options => {
  const response = await transport(options);
  delete response.headers['Mcp-Session-Id'];
  return response;
 });
 await client.initialize();
 await client.close();
 assert.equal(requests.length, 2);
 assert.equal(requests[1].headers['Mcp-Session-Id'], undefined);
});

test('Accept a single session header array value', async () => {
 const { transport, requests } = createMockTransport();
 const client = new McpClient(async options => {
  const response = await transport(options);
  if (options.body?.method === 'initialize') response.headers['Mcp-Session-Id'] = ['mock-session-123'];
  return response;
 });
 await client.initialize();
 assert.equal(requests[1].headers['Mcp-Session-Id'], 'mock-session-123');
});

test('Attempt cleanup after failed initialized notification without masking failure', async () => {
 const { transport, requests } = createMockTransport();
 const client = new McpClient(async options => {
  const response = await transport(options);
  if (options.body?.method === 'notifications/initialized') return {...response, statusCode: 500};
  if (options.method === 'DELETE') throw new Error('Synthetic cleanup failure');
  return response;
 });
 await assert.rejects(() => client.initialize(), /MCP HTTP request failed with status 500/);
 assert.equal(requests.length, 3);
 assert.equal(requests[2].method, 'DELETE');
 assert.equal(client.getSession().sessionId, undefined);
 assert.equal(client.getSession().initialized, false);
});

test('Clear local session when explicit termination fails', async () => {
 const { transport } = createMockTransport();
 const client = new McpClient(async options => {
  const response = await transport(options);
  return options.method === 'DELETE' ? {...response, statusCode: 500} : response;
 });
 await client.initialize();
 await assert.rejects(() => client.close(), /MCP HTTP request failed with status 500/);
 assert.equal(client.getSession().sessionId, undefined);
 assert.equal(client.getSession().initialized, false);
});
