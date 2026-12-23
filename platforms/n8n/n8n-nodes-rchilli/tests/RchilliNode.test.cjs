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
		typeVersion: options.typeVersion ?? 1,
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

		getCurrentNodeParameter(name) {
			return parameters[name];
		},

		getNodeParameter(name, itemIndex, fallback) {
			if (options.parameterError && ['toolArguments', 'jsonInput', 'parameters.value'].includes(name)) throw new Error(options.parameterError);
			const source = options.itemParameters ? options.itemParameters[itemIndex] : parameters;
			const resolved = name.split('.').reduce((value, key) => value?.[key], source);
			// Load-options API: getNodeParameter(name, fallback, options).
			if (fallback?.extractValue) return resolved?.value ?? itemIndex;
			return resolved ?? fallback;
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
						if (options.discoveryError) throw new Error(options.discoveryError);
						if (options.toolPages) {
							return rpcResponse(body.id, options.toolPages[body.params?.cursor ?? 'first']);
						}
						return rpcResponse(body.id, {
							tools: options.tools ?? mockTools,
						});

					case 'tools/call': {
						if (options.toolResult) return rpcResponse(body.id, options.toolResult);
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

	assert.deepEqual(node.description.version, [1, 1.1]);
	assert.equal(node.description.defaultVersion, 1.1);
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
				displayOptions: { show: { authentication: ['clientCredentials'] } },
			},
			{
				name: 'rchilliMcpOAuth2Api',
				required: true,
				displayOptions: { show: { authentication: ['myAccount'] } },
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

// Dual authentication regression coverage.
test('Validate authentication selector and default', () => {
 const properties = new Rchilli().description.properties;
 const auth = properties.find(p => p.name === 'authentication');
 assert.equal(auth.default, 'clientCredentials');
 assert.equal(auth.noDataExpression, true);
 assert.deepEqual(auth.options.map(o => o.value), ['clientCredentials', 'myAccount']);
 assert.deepEqual(properties.find(p => p.name === 'toolName').typeOptions.loadOptionsDependsOn, ['authentication']);
});

for (const [authentication, credential] of [[undefined, 'rchilliOAuth2Api'], ['clientCredentials', 'rchilliOAuth2Api'], ['myAccount', 'rchilliMcpOAuth2Api']]) {
 test(`Discover tools with ${authentication ?? 'legacy default'}`, async () => {
  const { context, requests } = createContext({ parameters: { authentication } });
  const result = await new Rchilli().methods.loadOptions.getTools.call(context);
  assert.equal(result.length, 2);
  assert.equal(findRequests(requests, 'tools/list').length, 1);
  assert.equal(requests.at(-1).request.method, 'DELETE');
  assert.ok(requests.every(r => r.credentialType === credential));
 });
 for (const operation of ['listTools', 'executeTool']) {
  test(`Execute ${operation} with ${authentication ?? 'legacy default'}`, async () => {
   const { context, requests } = createContext({ parameters: { authentication, operation, toolName: 'extract_resume_data', toolArguments: '{}' } });
   const result = await new Rchilli().execute.call(context);
   assert.equal(result[0].length, 1);
   if (operation === 'listTools') assert.equal(result[0][0].json.count, 2);
   else assert.equal(result[0][0].json.isError, false);
   assert.equal(findRequests(requests, operation === 'listTools' ? 'tools/list' : 'tools/call').length, 1);
   assert.equal(requests.at(-1).request.method, 'DELETE');
   assert.ok(requests.every(r => r.credentialType === credential));
  });
 }
}

for (const continueOnFail of [false, true]) {
 test(`Sanitize parameter exception with continueOnFail=${continueOnFail}`, async () => {
  const marker = 'SYNTHETIC_PRIVATE_VALUE';
  const {context} = createContext({continueOnFail, parameterError: marker});
  if (continueOnFail) {
   const result = await new Rchilli().execute.call(context);
   assert.equal(result[0][0].json.error, 'RChilli MCP operation failed.');
   assert.ok(!JSON.stringify(result).includes(marker));
  } else {
   await assert.rejects(() => new Rchilli().execute.call(context), error => {
    assert.equal(error.message, 'RChilli MCP operation failed.');
    assert.ok(!String(error.stack).includes(marker));
    return true;
   });
  }
 });
}
test('Sanitize discovery failure and attempt cleanup', async () => {
 const {context, requests} = createContext({discoveryError: 'SYNTHETIC_PRIVATE_VALUE'});
 await assert.rejects(() => new Rchilli().methods.loadOptions.getTools.call(context), /Unable to discover RChilli MCP tools/);
 assert.equal(requests.at(-1).request.method, 'DELETE');
});
test('Exclude top-level result extensions and preserve recruitment content', async () => {
 const content = [{type:'text',text:'Python Developer'}];
 const structuredContent = {skills:['Python','SQL']};
 const {context} = createContext({toolResult:{content,structuredContent,isError:false,_meta:{access_token:'SYNTHETIC_PRIVATE_VALUE'},tool:'overwritten',client_secret:'SYNTHETIC_PRIVATE_VALUE'}});
 const result = await new Rchilli().execute.call(context);
 assert.deepEqual(result[0][0].json,{tool:'extract_resume_data',content,structuredContent,isError:false});
});

test('Expose compact selector and separate input modes only in node version 1.1', () => {
	const properties = new Rchilli().description.properties;
	const get = name => properties.find(p => p.name === name);
	assert.deepEqual(get('toolName').displayOptions.show['@version'], [1]);
	assert.deepEqual(get('toolArguments').displayOptions.show['@version'], [1]);
	for (const name of ['tool', 'inputMode', 'parameters', 'jsonInput']) {
		assert.deepEqual(get(name).displayOptions.show['@version'], [1.1]);
		assert.deepEqual(get(name).displayOptions.show.operation, ['executeTool']);
	}
	assert.equal(get('tool').type, 'resourceLocator');
	assert.deepEqual(get('tool').default, {mode:'list',value:''});
	assert.equal(get('tool').modes[0].typeOptions.searchable, true);
	assert.equal(get('tool').modes[0].typeOptions.searchListMethod, 'searchTools');
	assert.equal(get('tool').modes[1].name, 'id');
	assert.equal(get('inputMode').default, 'manual');
	assert.equal(get('parameters').typeOptions.resourceMapper.resourceMapperMethod, 'getToolParameters');
	assert.deepEqual(get('parameters').typeOptions.loadOptionsDependsOn, ['authentication','tool.value']);
	assert.equal(get('parameters').typeOptions.resourceMapper.addAllFields, false);
	assert.equal(get('parameters').typeOptions.resourceMapper.mode, 'add');
	assert.equal(get('parameters').typeOptions.resourceMapper.supportAutoMap, false);
	assert.deepEqual(get('parameters').typeOptions.resourceMapper.fieldWords, {singular:'parameter',plural:'parameters'});
	assert.deepEqual(get('parameters').displayOptions.show.inputMode, ['manual']);
	assert.deepEqual(get('jsonInput').displayOptions.show.inputMode, ['json']);
});

for (const [authentication, credential] of [['clientCredentials','rchilliOAuth2Api'], ['myAccount','rchilliMcpOAuth2Api']]) {
	test('Search compact tools using ' + authentication, async () => {
		const {context, requests} = createContext({typeVersion:1.1, parameters:{authentication}});
		const result = await new Rchilli().methods.listSearch.searchTools.call(context, 'MATCHING');
		assert.deepEqual(result, {results:[{name:'score_resume_against_jd',value:'score_resume_against_jd'}]});
		assert.ok(requests.every(r => r.credentialType === credential));
		assert.equal(requests.at(-1).request.method, 'DELETE');
	});

	test('Load selected tool fields using ' + authentication, async () => {
		const tools = [{name:'skill_mapping', inputSchema:{type:'object', properties:{
			profile:{type:'string'}, limit:{type:'integer'}, includeDetails:{type:'boolean'}
		}, required:['profile']}}];
		const {context, requests} = createContext({typeVersion:1.1, parameters:{authentication,tool:{mode:'list',value:'skill_mapping'}},tools});
		const result = await new Rchilli().methods.resourceMapping.getToolParameters.call(context);
		assert.deepEqual(result.fields.map(f=>[f.id,f.type,f.required]), [
			['profile','string',true],['limit','number',false],['includeDetails','boolean',false]
		]);
		assert.ok(requests.every(r => r.credentialType === credential));
		assert.equal(requests.at(-1).request.method, 'DELETE');
	});

	for (const inputMode of ['manual','json']) {
		test('Execute v1.1 ' + inputMode + ' using ' + authentication, async () => {
			const args = {text:'Synthetic document',limit:0,enabled:false,details:{skills:['SQL']}};
			const {context, requests} = createContext({typeVersion:1.1, parameters:{
				authentication,operation:'executeTool',tool:{mode:inputMode==='manual'?'list':'id',value:'extract_resume_data'},
				inputMode,parameters:{mappingMode:'defineBelow',value:args},jsonInput:JSON.stringify(args),
				toolName:'legacy_tool',toolArguments:'{"legacy":true}'
			}});
			const result = await new Rchilli().execute.call(context);
			assert.equal(result[0][0].json.tool, 'extract_resume_data');
			assert.deepEqual(findRequests(requests,'tools/call')[0].body.params.arguments,args);
			assert.ok(requests.every(r=>r.credentialType===credential));
			assert.equal(requests.at(-1).request.method,'DELETE');
		});
	}
}

test('No selected tool returns empty fields without requests', async () => {
	const {context, requests} = createContext({typeVersion:1.1,parameters:{tool:{mode:'list',value:''}}});
	assert.deepEqual(await new Rchilli().methods.resourceMapping.getToolParameters.call(context), {fields:[]});
	assert.equal(requests.length, 0);
});

test('Unknown tool mapping fails safely and closes the session', async () => {
	const {context,requests} = createContext({typeVersion:1.1,parameters:{tool:{mode:'id',value:'SYNTHETIC_PRIVATE_VALUE'}}});
	await assert.rejects(() => new Rchilli().methods.resourceMapping.getToolParameters.call(context), /Unable to load RChilli MCP tool parameters/);
	assert.equal(requests.at(-1).request.method,'DELETE');
});

test('Complex tool mapping directs users to JSON mode', async () => {
	const tools = [{name:'complex_tool',inputSchema:{type:'object',properties:{value:{anyOf:[{type:'string'},{type:'number'}]}}}}];
	const {context,requests} = createContext({typeVersion:1.1,parameters:{tool:{mode:'list',value:'complex_tool'}},tools});
	await assert.rejects(() => new Rchilli().methods.resourceMapping.getToolParameters.call(context), /require JSON input mode/);
	assert.equal(requests.at(-1).request.method,'DELETE');
});

test('Search failures do not expose remote errors', async () => {
	const {context,requests} = createContext({typeVersion:1.1,discoveryError:'SYNTHETIC_PRIVATE_VALUE'});
	await assert.rejects(() => new Rchilli().methods.listSearch.searchTools.call(context), /Unable to discover RChilli MCP tools/);
	assert.equal(requests.at(-1).request.method,'DELETE');
});

test('Reject unsafe v1.1 arguments before executing any MCP tool', async () => {
	const {context,requests} = createContext({typeVersion:1.1,parameters:{
		operation:'executeTool',tool:{mode:'id',value:'extract_resume_data'},inputMode:'json',jsonInput:'{"constructor":{"prototype":{}}}'
	}});
	await assert.rejects(() => new Rchilli().execute.call(context), /unsafe object keys/);
	assert.equal(findRequests(requests,'tools/call').length,0);
});

test('Reject unsupported input mode instead of falling back to legacy arguments', async () => {
	const {context,requests} = createContext({typeVersion:1.1,parameters:{
		operation:'executeTool',tool:{mode:'id',value:'extract_resume_data'},inputMode:'unknown',toolArguments:'{}'
	}});
	await assert.rejects(() => new Rchilli().execute.call(context), /RChilli MCP operation failed/);
	assert.equal(findRequests(requests,'tools/call').length,0);
});

test('Execute v1.1 Manual mode for a no-parameter tool', async () => {
	const {context,requests} = createContext({typeVersion:1.1,parameters:{
		operation:'executeTool',tool:{mode:'id',value:'extract_resume_data'},inputMode:'manual',parameters:{mappingMode:'defineBelow',value:null}
	}});
	await new Rchilli().execute.call(context);
	assert.deepEqual(findRequests(requests,'tools/call')[0].body.params.arguments,{});
});

test('Search across all MCP pages within one authenticated session', async () => {
	const {context,requests}=createContext({typeVersion:1.1,parameters:{authentication:'myAccount'},toolPages:{
		first:{tools:[mockTools[0]],nextCursor:'page-two'},
		'page-two':{tools:[mockTools[1]]}
	}});
	const result=await new Rchilli().methods.listSearch.searchTools.call(context,'matching');
	assert.deepEqual(result,{results:[{name:'score_resume_against_jd',value:'score_resume_against_jd'}]});
	assert.equal(findRequests(requests,'initialize').length,1);
	assert.equal(findRequests(requests,'tools/list').length,2);
	assert.equal(requests.at(-1).request.method,'DELETE');
});

test('Reject invalid v1.1 Manual object without an MCP tool call', async () => {
	const {context,requests}=createContext({typeVersion:1.1,parameters:{
		operation:'executeTool',tool:{mode:'list',value:'extract_resume_data'},inputMode:'manual',
		parameters:{mappingMode:'defineBelow',value:['not an object']}
	}});
	await assert.rejects(()=>new Rchilli().execute.call(context),/valid JSON object/);
	assert.equal(findRequests(requests,'tools/call').length,0);
});

test('Live-catalog resume schema loads optional fields in Manual mode with MyAccount (mocked)', async () => {
	const fixture = require('./fixtures/mcp-input-schemas.json');
	const tool = fixture.find(t=>t.name==='extract_resume_data');
	const {context,requests} = createContext({typeVersion:1.1,parameters:{
		authentication:'myAccount',tool:{mode:'list',value:tool.name}
	},tools:[{name:tool.name,inputSchema:tool.inputSchema}]});
	const mapped = await new Rchilli().methods.resourceMapping.getToolParameters.call(context);
	assert.deepEqual(mapped.fields.map(f=>[f.id,f.type,f.required]),[
		['resume_text','string',false],
		['filename','string',false],
		['resume_base64','string',false],
	]);
	assert.equal(findRequests(requests,'tools/call').length,0);
	assert.ok(requests.every(r=>r.credentialType==='rchilliMcpOAuth2Api'));
	assert.equal(requests.at(-1).request.method,'DELETE');
});

test('Manual mode sends only selected optional parameters with exact MCP IDs', async () => {
	const args = {resume_text:'Synthetic resume for an example software engineer'};
	const {context,requests} = createContext({typeVersion:1.1,parameters:{
		authentication:'myAccount',operation:'executeTool',
		tool:{mode:'list',value:'extract_resume_data'},inputMode:'manual',
		parameters:{mappingMode:'defineBelow',value:args}
	}});
	await new Rchilli().execute.call(context);
	assert.deepEqual(findRequests(requests,'tools/call')[0].body.params.arguments,args);
	assert.ok(!Object.hasOwn(findRequests(requests,'tools/call')[0].body.params.arguments,'filename'));
	assert.ok(!Object.hasOwn(findRequests(requests,'tools/call')[0].body.params.arguments,'resume_base64'));
});
