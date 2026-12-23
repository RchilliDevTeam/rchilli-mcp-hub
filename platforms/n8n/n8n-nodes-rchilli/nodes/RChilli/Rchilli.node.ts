/**
 * RChilli MCP - n8n Integration
 *
 * Provides access to RChilli's platform-independent recruitment
 * and talent intelligence capabilities through the
 * Model Context Protocol (MCP).
 *
 * Supports dynamic MCP tool discovery and execution
 * using authenticated Streamable HTTP transport.
 */

import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeListSearchResult,
	ResourceMapperFields,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';

import {
	NodeConnectionTypes,
	NodeOperationError,
} from 'n8n-workflow';

import {
	createMcpClient,
	RCHILLI_CREDENTIAL_TYPE,
	RCHILLI_MYACCOUNT_CREDENTIAL_TYPE,
	type RChilliCredentialType,
} from './GenericFunctions';

import {
	listTools,
	listToolOptions,
} from './operations/ListTools';

import { executeTool } from './operations/ExecuteTool';
import {
	searchToolOptions,
	getToolFields,
	ToolMappingUnavailable,
} from './operations/ToolSelection';
import { getSafeNodeErrorMessage } from './transport/McpSecurity';

/**
 * Resolve the selected authentication method.
 * Missing values retain compatibility with existing workflows.
 */
function resolveCredentialType(
	authentication: unknown,
): RChilliCredentialType {
	if (authentication === 'myAccount') {
		return RCHILLI_MYACCOUNT_CREDENTIAL_TYPE;
	}

	return RCHILLI_CREDENTIAL_TYPE;
}

export class Rchilli implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'RChilli MCP',
		name: 'rchilli',

		icon: {
			light: 'file:rchilli.svg',
			dark: 'file:rchilli.dark.svg',
		},

		group: ['transform'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		usableAsTool: true,

		subtitle: '={{$parameter["operation"]}}',

		description:
			'Access AI-powered recruitment and talent intelligence capabilities through RChilli MCP',

		defaults: {
			name: 'RChilli MCP',
		},

		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],

		credentials: [
			{
				name: RCHILLI_CREDENTIAL_TYPE,
				required: true,
				displayOptions: {
					show: {
						authentication: ['clientCredentials'],
					},
				},
			},
			{
				name: RCHILLI_MYACCOUNT_CREDENTIAL_TYPE,
				required: true,
				displayOptions: {
					show: {
						authentication: ['myAccount'],
					},
				},
			},
		],

		properties: [
			{
				displayName: 'Authentication',
				name: 'authentication',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Client Credentials',
						value: 'clientCredentials',
					},
					{
						name: 'MyAccount OAuth2',
						value: 'myAccount',
					},
				],
				default: 'clientCredentials',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,

				options: [
					{
						name: 'Execute Tool',
						value: 'executeTool',
						action: 'Execute an MCP tool',
						description:
							'Execute a selected RChilli MCP tool using its supported input parameters',
					},
					{
						name: 'List Tools',
						value: 'listTools',
						action: 'List available MCP tools',
						description:
							'Discover available tools and their input schemas from RChilli MCP',
					},
				],

				default: 'executeTool',
			},

			{
				displayName: 'Tool Name or ID',
				name: 'toolName',
				type: 'options',

				typeOptions: {
					loadOptionsMethod: 'getTools',
					loadOptionsDependsOn: ['authentication'],
				},

				displayOptions: {
					show: {
						operation: ['executeTool'],
						'@version': [1],
					},
				},

				default: '',
				required: true,

				description:
					'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},

			{
				displayName: 'Tool Arguments',
				name: 'toolArguments',
				type: 'json',

				displayOptions: {
					show: {
						operation: ['executeTool'],
						'@version': [1],
					},
				},

				default: '{}',
				required: true,

				description:
					'Provide JSON arguments matching the selected RChilli MCP tool input schema',
			},
			{
				displayName: 'Tool',
				name: 'tool',
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				description: 'Search for an available RChilli MCP tool or enter its exact ID',
				typeOptions: {
					loadOptionsDependsOn: ['authentication'],
				},
				displayOptions: {
					show: { operation: ['executeTool'], '@version': [1.1] },
				},
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'searchTools',
							searchable: true,
						},
					},
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
					},
				],
			},
			{
				displayName: 'Input Mode',
				name: 'inputMode',
				type: 'options',
				default: 'manual',
				required: true,
				noDataExpression: true,
				options: [
					{
						name: 'Manual',
						value: 'manual',
						description: 'Fill in the selected tool parameters',
					},
					{
						name: 'JSON',
						value: 'json',
						description: 'Enter a JSON object, including complex tool arguments',
					},
				],
				displayOptions: {
					show: { operation: ['executeTool'], '@version': [1.1] },
				},
			},
			{
				displayName: 'Parameters',
				name: 'parameters',
				type: 'resourceMapper',
				default: { mappingMode: 'defineBelow', value: null },
				noDataExpression: true,
				required: true,
				typeOptions: {
					loadOptionsDependsOn: ['authentication', 'tool.value'],
					resourceMapper: {
						resourceMapperMethod: 'getToolParameters',
						addAllFields: false,
						hideNoDataError: false,
						supportAutoMap: false,
						mode: 'add',
						fieldWords: { singular: 'parameter', plural: 'parameters' },
					},
				},
				displayOptions: {
					show: {
						operation: ['executeTool'],
						'@version': [1.1],
						inputMode: ['manual'],
					},
				},
			},
			{
				displayName: 'Tool Arguments (JSON)',
				name: 'jsonInput',
				type: 'json',
				default: '{}',
				required: true,
				validateType: 'object',
				typeOptions: { rows: 5 },
				description: 'Provide arguments matching the selected tool input schema',
				displayOptions: {
					show: {
						operation: ['executeTool'],
						'@version': [1.1],
						inputMode: ['json'],
					},
				},
			},
		],
	};

	/**
	* Dynamically discovers available tools
	* from the RChilli MCP Hub.
	*/
	methods = {
		loadOptions: {
			async getTools(
				this: ILoadOptionsFunctions,
			): Promise<INodePropertyOptions[]> {
				const credentialType = resolveCredentialType(
					this.getCurrentNodeParameter('authentication'),
				);
				const client = createMcpClient(this, {}, credentialType);

				try {
					return await listToolOptions(client);
				} catch {
					throw new NodeOperationError(this.getNode(), 'Unable to discover RChilli MCP tools.');
				} finally {
					// Session cleanup must not replace
					// the original operation result.
					await client.close().catch(() => undefined);
				}
			},
		},
		listSearch: {
			async searchTools(
				this: ILoadOptionsFunctions,
				filter?: string,
			): Promise<INodeListSearchResult> {
				let client: ReturnType<typeof createMcpClient> | undefined;
				try {
					const credentialType = resolveCredentialType(
						this.getCurrentNodeParameter('authentication'),
					);
					client = createMcpClient(this, {}, credentialType);
					// Fetch all MCP pages within one authenticated session.
					// Do not reuse a server cursor across editor requests.
					return searchToolOptions(await listTools(client), filter);
				} catch {
					throw new NodeOperationError(this.getNode(), 'Unable to discover RChilli MCP tools.');
				} finally {
					await client?.close().catch(() => undefined);
				}
			},
		},
		resourceMapping: {
			async getToolParameters(
				this: ILoadOptionsFunctions,
			): Promise<ResourceMapperFields> {
				let client: ReturnType<typeof createMcpClient> | undefined;
				try {
					const toolId = this.getNodeParameter('tool', 0, { extractValue: true });
					if (typeof toolId !== 'string' || !toolId.trim()) {
						return { fields: [] };
					}
					const credentialType = resolveCredentialType(
						this.getCurrentNodeParameter('authentication'),
					);
					client = createMcpClient(this, {}, credentialType);
					const tool = (await listTools(client)).find((entry) => entry.name === toolId.trim());
					if (!tool) {
						throw new NodeOperationError(
							this.getNode(),
							'Selected RChilli MCP tool is not available.',
						);
					}
					return getToolFields(tool.inputSchema);
				} catch (error) {
					// Only controlled diagnostics may reach the editor.
					const message = error instanceof ToolMappingUnavailable
						? 'This tool has parameters that require JSON input mode.'
						: 'Unable to load RChilli MCP tool parameters.';
					throw new NodeOperationError(this.getNode(), message);
				} finally {
					await client?.close().catch(() => undefined);
				}
			},
		},
	};

	/**
	* Executes the selected RChilli MCP operation
	* for each input item.
	*/
	async execute(
		this: IExecuteFunctions,
	): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();

		const returnData: INodeExecutionData[] = [];

		if (items.length === 0) {
			return [returnData];
		}

		const credentialType = resolveCredentialType(
			this.getNodeParameter('authentication', 0, 'clientCredentials'),
		);
		const client = createMcpClient(this, {}, credentialType);

		try {
			for (
				let itemIndex = 0;
				itemIndex < items.length;
				itemIndex++
			) {
				try {
					const operation = this.getNodeParameter(
						'operation',
						itemIndex,
					) as string;

					let output: IDataObject;

					switch (operation) {
						case 'listTools': {
							const tools = await listTools(client);

							output = {
								tools,
								count: tools.length,
							} as unknown as IDataObject;

							break;
						}

						case 'executeTool': {
							const isNewVersion = this.getNode().typeVersion >= 1.1;
							const toolName = this.getNodeParameter(
								isNewVersion ? 'tool.value' : 'toolName',
								itemIndex,
							) as string;

							let toolArguments: unknown;
							if (isNewVersion) {
								const inputMode = this.getNodeParameter('inputMode', itemIndex, 'manual');
								if (inputMode === 'manual') {
									toolArguments = this.getNodeParameter('parameters.value', itemIndex, null);
								} else if (inputMode === 'json') {
									toolArguments = this.getNodeParameter('jsonInput', itemIndex);
								} else {
									throw new NodeOperationError(
										this.getNode(),
										'Unsupported RChilli MCP input mode.',
										{ itemIndex },
									);
								}
							} else {
								toolArguments = this.getNodeParameter('toolArguments', itemIndex);
							}

							const result = await executeTool(
								client,
								toolName,
								toolArguments,
							);

							if (result.isError) {
								throw new NodeOperationError(
									this.getNode(),
									'RChilli MCP tool execution failed.',
									{ itemIndex },
								);
							}

							output = {
								tool: toolName,
								content: result.content,
								...(result.structuredContent === undefined ? {} : { structuredContent: result.structuredContent }),
								...(result.isError === undefined ? {} : { isError: result.isError }),
							} as unknown as IDataObject;

							break;
						}

						default:
							throw new NodeOperationError(
								this.getNode(),
								'Unsupported RChilli MCP operation.',
								{ itemIndex },
							);
					}

					returnData.push({
						json: output,
						pairedItem: {
							item: itemIndex,
						},
					});
				} catch (error) {
					const message = getSafeNodeErrorMessage(error);

					if (this.continueOnFail()) {
						returnData.push({
							json: {
								error: message,
							},
							pairedItem: {
								item: itemIndex,
							},
						});

						continue;
					}

					throw new NodeOperationError(
						this.getNode(),
						message,
						{ itemIndex },
					);
				}
			}
		} finally {
			// Always attempt to terminate the MCP session.
			// Cleanup failures must not trigger tool replay.
			await client.close().catch(() => undefined);
		}

		return [returnData];
	}
}
