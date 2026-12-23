/**
 * RChilli MCP Hub - Operation Unit Tests
 *
 * Tests MCP tool discovery, dropdown mapping,
 * argument validation and tool execution.
 *
 * No live API requests or credentials required.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
	listTools,
	toToolOptions,
	listToolOptions,
} = require('../dist/nodes/RChilli/operations/ListTools.js');

const {
	parseToolArguments,
	executeTool,
} = require('../dist/nodes/RChilli/operations/ExecuteTool.js');

/**
 * Mock MCP tool definitions.
 */
const mockTools = [
	{
		name: 'score_resume_against_jd',
		title: 'Resume Matching',
		description: 'Match a resume against a job description.',
		inputSchema: {
			type: 'object',
		},
	},
	{
		name: 'extract_resume_data',
		title: 'Resume Parsing',
		description: 'Extract structured resume information.',
		inputSchema: {
			type: 'object',
		},
	},
	{
		name: 'analyze_skills',
		inputSchema: {
			type: 'object',
		},
	},
];

/**
 * Creates a mocked MCP client.
 */
function createMockClient(overrides = {}) {
	const calls = [];

	const client = {
		async listAllTools() {
			calls.push({
				method: 'listAllTools',
			});

			return mockTools;
		},

		async callTool(name, args) {
			calls.push({
				method: 'callTool',
				name,
				args,
			});

			return {
				content: [
					{
						type: 'text',
						text: 'Mock execution successful',
					},
				],
				isError: false,
			};
		},

		...overrides,
	};

	return { client, calls };
}

// TC-01
test('Discover available MCP tools', async () => {
	const { client, calls } = createMockClient();

	const result = await listTools(client);

	assert.deepEqual(result, mockTools);
	assert.equal(calls.length, 1);
	assert.equal(calls[0].method, 'listAllTools');
});

// TC-02
test('Handle empty tool discovery result', async () => {
	const { client } = createMockClient({
		async listAllTools() {
			return [];
		},
	});

	assert.deepEqual(await listTools(client), []);
});

// TC-03
test('Map MCP tools to dropdown options', () => {
	const result = toToolOptions(mockTools);

	const option = result.find(
		(item) => item.value === 'extract_resume_data',
	);

	assert.equal(option.name, 'Resume Parsing');
	assert.equal(option.value, 'extract_resume_data');
	assert.equal(
		option.description,
		'Extract structured resume information.',
	);
});

// TC-04
test('Sort dropdown options alphabetically', () => {
	const result = toToolOptions(mockTools);

	assert.deepEqual(
		result.map((item) => item.name),
		[
			'analyze_skills',
			'Resume Matching',
			'Resume Parsing',
		],
	);
});

// TC-05
test('Fallback to tool name when title is missing', () => {
	const result = toToolOptions([
		{
			name: 'sample_tool',
			title: '   ',
			inputSchema: {
				type: 'object',
			},
		},
	]);

	assert.equal(result[0].name, 'sample_tool');
	assert.equal(result[0].value, 'sample_tool');
	assert.equal(result[0].description, '');
});

// TC-06
test('Discover and map tool dropdown options', async () => {
	const { client, calls } = createMockClient();

	const result = await listToolOptions(client);

	assert.deepEqual(result, toToolOptions(mockTools));
	assert.equal(calls.length, 1);
});

// TC-07
test('Parse valid JSON tool arguments', () => {
	const result = parseToolArguments(
		'{"text":"Synthetic resume","version":"1"}',
	);

	assert.deepEqual(result, {
		text: 'Synthetic resume',
		version: '1',
	});
});

// TC-08
test('Accept existing object arguments', () => {
	const input = {
		text: 'Synthetic resume',
		nested: {
			enabled: true,
		},
	};

	assert.deepEqual(parseToolArguments(input), input);
});

// TC-09
test('Handle empty tool arguments', () => {
	for (const input of [
		undefined,
		null,
		'',
		'   ',
	]) {
		assert.deepEqual(parseToolArguments(input), {});
	}
});

// TC-10
test('Reject malformed JSON arguments', () => {
	assert.throws(
		() => parseToolArguments('{"text":}'),
		/invalid JSON/,
	);
});

// TC-11
test('Reject JSON array arguments', () => {
	assert.throws(
		() => parseToolArguments('[1,2,3]'),
		/JSON object/,
	);

	assert.throws(
		() => parseToolArguments([1, 2, 3]),
		/JSON object/,
	);
});

// TC-12
test('Reject primitive tool arguments', () => {
	for (const input of [
		123,
		true,
		'123',
		'true',
		'null',
		'"sample"',
	]) {
		assert.throws(
			() => parseToolArguments(input),
			/JSON object/,
		);
	}
});

// TC-13
test('Preserve nested JSON tool arguments', () => {
	const result = parseToolArguments(
		JSON.stringify({
			candidate: {
				name: 'Test Candidate',
				skills: ['Python', 'SQL'],
			},
			options: {
				enabled: true,
			},
		}),
	);

	assert.deepEqual(
		result.candidate.skills,
		['Python', 'SQL'],
	);

	assert.equal(result.options.enabled, true);
});

// TC-14
test('Execute selected MCP tool', async () => {
	const { client, calls } = createMockClient();

	const result = await executeTool(
		client,
		'extract_resume_data',
		'{"text":"Synthetic resume"}',
	);

	assert.equal(result.isError, false);
	assert.equal(calls.length, 1);

	assert.deepEqual(calls[0], {
		method: 'callTool',
		name: 'extract_resume_data',
		args: {
			text: 'Synthetic resume',
		},
	});
});

// TC-15
test('Trim selected tool name', async () => {
	const { client, calls } = createMockClient();

	await executeTool(
		client,
		'  extract_resume_data  ',
		{},
	);

	assert.equal(
		calls[0].name,
		'extract_resume_data',
	);
});

// TC-16
test('Reject empty tool name without execution', async () => {
	const { client, calls } = createMockClient();

	await assert.rejects(
		() => executeTool(client, '   ', {}),
		/An MCP tool must be selected/,
	);

	assert.equal(calls.length, 0);
});

// TC-17
test('Reject invalid arguments without execution', async () => {
	const { client, calls } = createMockClient();

	await assert.rejects(
		() =>
			executeTool(
				client,
				'extract_resume_data',
				'{"invalid":}',
			),
		/invalid JSON/,
	);

	assert.equal(calls.length, 0);
});

// TC-18
test('Preserve tool-level errors', async () => {
	const expected = {
		content: [
			{
				type: 'text',
				text: 'Mock tool execution failed',
			},
		],
		isError: true,
	};

	const { client } = createMockClient({
		async callTool() {
			return expected;
		},
	});

	const result = await executeTool(
		client,
		'extract_resume_data',
		{},
	);

	assert.deepEqual(result, expected);
	assert.equal(result.isError, true);
});

test('Reject non-string tool name without execution', async () => {
 const {client,calls} = createMockClient();
 for (const name of [null, 123, {}, undefined]) {
  await assert.rejects(() => executeTool(client,name,{}), /An MCP tool must be selected/);
 }
 assert.equal(calls.length,0);
});


test('Reject unsafe nested argument keys before execution', async () => {
 const {client,calls}=createMockClient();
 await assert.rejects(()=>executeTool(client,'sample_tool','{"nested":[{"__proto__":{}}]}'), /unsafe object keys/);
 assert.equal(calls.length,0);
});
test('Reject circular and non-JSON arguments', () => {
 const circular={}; circular.self=circular;
 assert.throws(()=>parseToolArguments(circular), /circular references/);
 for(const value of [NaN,Infinity,undefined,1n,new Date(),()=>{},new Map(),Array(2)]) assert.throws(()=>parseToolArguments({value}), /unsupported JSON values/);
});
test('Preserve shared references and multilingual Base64 arguments', () => {
 const shared={text:'Resume: 日本語 हिन्दी',file:Buffer.from('synthetic').toString('base64')};
 const input={first:shared,second:shared,skills:['Python',null,true,2]};
 assert.deepEqual(parseToolArguments(input),input);
});
