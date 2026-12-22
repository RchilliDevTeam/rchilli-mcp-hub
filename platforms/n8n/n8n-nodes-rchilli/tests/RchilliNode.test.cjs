
/**
 * RChilli MCP Hub - Main Node Unit Tests
 *
 * Tests node configuration, dynamic tool discovery,
 * execution, error handling and session management.
 *
 * All HTTP requests are mocked.
 * No live credentials or API credits are required.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
	Rchilli,
} = require('../dist/nodes/RChilli/Rchilli.node.js');

const {
	MCP_PROTOCOL_VERSION,
} = require('../dist/nodes/RChilli/transport/McpTypes.js');

const mockTools = [
	{
		name: 'extract_resume_data',
		title: 'Resume Parsing',
		description: 'Extract resume information.',
		inputSchema: {
			type: 'object',
		},
	},
	{
		name: 'score_resume_against_jd',
		title: 'Resume Matching',
		description: 'Match resume against job description.',
		inputSchema: {
			type: 'object',
		},
	},
];

/**
 * Creates a mock n8n execution context.
 */
function createContext(options = {}) {
	const requests = [];

	const items = options.items ?? [
		{ json: {} },
	];

	const parameters = options.parameters ?? {
		operation: 'executeTool',
		toolName: 'extract_resume_data',
		toolArguments: '{}',
	};

	const node = {
		id: 'test-rchilli-node',
		name: 'RChilli',
		type: 'n8n-nodes-rchilli.rchilli',
		typeVersion: 1,
		position: [0, 0],
		parameters,
	};

	function rpcResponse(id, result, headers = {}) {
		return {
			statusCode: 200,
			headers: {
				'content-type': 'application/json',
				...headers,
			},
			body: JSON.stringify({
				jsonrpc: '2.0',
				id,
				result,
			}),
		};
	}

	const context = {
		getNode() {
			return node;
		},

		getInputData() {
			return items;
		},

		getNodeParameter(name, itemIndex) {
			if (options.itemParameters) {
				return options.itemParameters[itemIndex][name];
			}

			return parameters[name];
		},

		continueOnFail() {
			return options.continueOnFail ?? false;
		},

		helpers: {
			async httpRequestWithAuthentication(
				credentialType,
				request,
			) {
				const body = request.body
					? JSON.parse(request.body)
					: undefined;

				requests.push({
					credentialType,
					request,
					body,
				});

				if (request.method === 'DELETE') {
					if (options.cleanupFailure) {
						throw new Error(
							'Mock session cleanup failure',
						);
					}

					return {
						statusCode: 200,
						headers: {},
						body: '',
					};
				}

				switch (body?.method) {
					case 'initialize':
						return rpcResponse(
							body.id,
							{
								protocolVersion:
									MCP_PROTOCOL_VERSION,
								capabilities: {
									tools: {},
								},
								serverInfo: {
									name: 'mock-rchilli-server',
									version: '1.0.0',
								},
							},
							{
								'mcp-session-id':
									'mock-session-123',
							},
						);

					case 'notifications/initialized':
						return {
							statusCode: 202,
							headers: {},
							body: '',
						};

					case 'tools/list':
						return rpcResponse(body.id, {
							tools: mockTools,
						});

					case 'tools/call': {
						const args =
							body.params.arguments ?? {};

						const isError =
							options.toolError === true ||
							args.fail === true;

						return rpcResponse(body.id, {
							content: [
								{
									type: 'text',
									text: isError
										? 'Mock tool failed'
										: 'Mock tool succeeded',
								},
							],
							isError,
						});
					}

					default:
						throw new Error(
							'Unexpected mock MCP request',
						);
				}
			},
		},
	};

	return {
		context,
		requests,
	};
}

/**
 * Returns recorded requests for a specific MCP method.
 */
function findRequests(requests, method) {
	return requests.filter(
		(entry) => entry.body?.method === method,
	);
}

// TC-01
test('Validate main node identity', () => {
	const node = new Rchilli();

	assert.equal(
		node.description.displayName,
		'RChilli MCP',
	);

	assert.equal(
		node.description.name,
		'rchilli',
	);

	assert.equal(
		node.description.version,
		1,
	);
});

// TC-02
test('Validate node connections', () => {
	const node = new Rchilli();

	assert.deepEqual(
		node.description.inputs,
		['main'],
	);

	assert.deepEqual(
		node.description.outputs,
		['main'],
	);
});

// TC-03
test('Validate OAuth2 credential configuration', () => {
	const node = new Rchilli();

	assert.deepEqual(
		node.description.credentials,
		[
			{
				name: 'rchilliOAuth2Api',
				required: true,
			},
		],
	);
});

// TC-04
test('Validate supported node operations', () => {
	const node = new Rchilli();

	const operation =
		node.description.properties.find(
			(property) =>
				property.name === 'operation',
		);

	assert.deepEqual(
		operation.options.map(
			(option) => option.value,
		),
		['executeTool', 'listTools'],
	);
});

// TC-05
test('Validate dynamic tool configuration', () => {
	const node = new Rchilli();

	const tool =
		node.description.properties.find(
			(property) =>
				property.name === 'toolName',
		);

	assert.equal(
		tool.typeOptions.loadOptionsMethod,
		'getTools',
	);

	assert.equal(tool.required, true);
});

// TC-06
test('Validate JSON argument configuration', () => {
	const node = new Rchilli();

	const args =
		node.description.properties.find(
			(property) =>
				property.name === 'toolArguments',
		);

	assert.equal(args.type, 'json');
	assert.equal(args.default, '{}');
	assert.equal(args.required, true);
});

// TC-07
test('Load dynamic MCP tool options', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext();

	const result =
		await node.methods.loadOptions.getTools.call(
			context,
		);

	assert.equal(result.length, 2);

	assert.equal(
		result[0].name,
		'Resume Matching',
	);

	assert.equal(
		result[1].value,
		'extract_resume_data',
	);

	assert.equal(
		findRequests(requests, 'tools/list').length,
		1,
	);

	assert.equal(
		requests.at(-1).request.method,
		'DELETE',
	);
});

// TC-08
test('Execute List Tools operation', async () => {
	const node = new Rchilli();

	const { context } = createContext({
		parameters: {
			operation: 'listTools',
		},
	});

	const result =
		await node.execute.call(context);

	assert.equal(result[0].length, 1);
	assert.equal(result[0][0].json.count, 2);

	assert.deepEqual(
		result[0][0].json.tools,
		mockTools,
	);
});

// TC-09
test('Execute selected MCP tool', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			parameters: {
				operation: 'executeTool',
				toolName: 'extract_resume_data',
				toolArguments:
					'{"text":"Synthetic resume"}',
			},
		});

	const result =
		await node.execute.call(context);

	assert.equal(
		result[0][0].json.tool,
		'extract_resume_data',
	);

	assert.equal(
		result[0][0].json.isError,
		false,
	);

	const calls =
		findRequests(requests, 'tools/call');

	assert.equal(calls.length, 1);

	assert.deepEqual(
		calls[0].body.params.arguments,
		{
			text: 'Synthetic resume',
		},
	);
});

// TC-10
test('Process multiple input items', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			items: [
				{ json: { id: 1 } },
				{ json: { id: 2 } },
			],
		});

	const result =
		await node.execute.call(context);

	assert.equal(result[0].length, 2);

	assert.deepEqual(
		result[0].map(
			(item) => item.pairedItem.item,
		),
		[0, 1],
	);

	assert.equal(
		findRequests(requests, 'tools/call').length,
		2,
	);

	assert.equal(
		findRequests(requests, 'initialize').length,
		1,
	);
});

// TC-11
test('Handle empty input without HTTP requests', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			items: [],
		});

	const result =
		await node.execute.call(context);

	assert.deepEqual(result, [[]]);
	assert.equal(requests.length, 0);
});

// TC-12
test('Reject invalid JSON before MCP execution', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			parameters: {
				operation: 'executeTool',
				toolName: 'extract_resume_data',
				toolArguments: '{"invalid":}',
			},
		});

	await assert.rejects(
		() => node.execute.call(context),
		/invalid JSON/,
	);

	assert.equal(
		findRequests(requests, 'tools/call').length,
		0,
	);
});

// TC-13
test('Reject unsupported node operation', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			parameters: {
				operation: 'unsupported',
			},
		});

	await assert.rejects(
		() => node.execute.call(context),
		/Unsupported RChilli MCP operation/,
	);

	assert.equal(requests.length, 0);
});

// TC-14
test('Handle MCP tool-level failure', async () => {
	const node = new Rchilli();

	const { context } = createContext({
		toolError: true,
	});

	await assert.rejects(
		() => node.execute.call(context),
		/RChilli MCP tool execution failed/,
	);
});

// TC-15
test('Continue processing after item failure', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			continueOnFail: true,

			items: [
				{ json: { id: 1 } },
				{ json: { id: 2 } },
			],

			itemParameters: [
				{
					operation: 'executeTool',
					toolName: 'extract_resume_data',
					toolArguments: '{"fail":true}',
				},
				{
					operation: 'executeTool',
					toolName: 'extract_resume_data',
					toolArguments: '{}',
				},
			],
		});

	const result =
		await node.execute.call(context);

	assert.equal(result[0].length, 2);

	assert.match(
		result[0][0].json.error,
		/RChilli MCP tool execution failed/,
	);

	assert.equal(
		result[0][1].json.isError,
		false,
	);

	assert.equal(
		findRequests(requests, 'tools/call').length,
		2,
	);
});

// TC-16
test('Terminate session after successful execution', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext();

	await node.execute.call(context);

	const cleanup = requests.at(-1);

	assert.equal(
		cleanup.request.method,
		'DELETE',
	);

	assert.equal(
		cleanup.request.headers['Mcp-Session-Id'],
		'mock-session-123',
	);
});

// TC-17
test('Terminate session after execution failure', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			toolError: true,
		});

	await assert.rejects(
		() => node.execute.call(context),
	);

	assert.equal(
		requests.at(-1).request.method,
		'DELETE',
	);
});

// TC-18
test('Preserve successful result when cleanup fails', async () => {
	const node = new Rchilli();

	const { context, requests } =
		createContext({
			cleanupFailure: true,
		});

	const result =
		await node.execute.call(context);

	assert.equal(
		result[0][0].json.isError,
		false,
	);

	assert.equal(
		findRequests(requests, 'tools/call').length,
		1,
	);
});
