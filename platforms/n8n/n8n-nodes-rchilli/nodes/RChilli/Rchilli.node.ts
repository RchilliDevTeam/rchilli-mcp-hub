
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
} from './GenericFunctions';

import {
	listTools,
	listToolOptions,
} from './operations/ListTools';

import { executeTool } from './operations/ExecuteTool';

export class Rchilli implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'RChilli MCP',
		name: 'rchilli',

		icon: {
			light: 'file:rchilli.svg',
			dark: 'file:rchilli.dark.svg',
		},

		group: ['transform'],
		version: 1,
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
			},
		],

		properties: [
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
				},

				displayOptions: {
					show: {
						operation: ['executeTool'],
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
					},
				},

				default: '{}',
				required: true,

				description:
					'Provide JSON arguments matching the selected RChilli MCP tool input schema',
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
				const client = createMcpClient(this);

				try {
					return await listToolOptions(client);
				} finally {
					// Session cleanup must not replace
					// the original operation result.
					await client.close().catch(() => undefined);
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

		const client = createMcpClient(this);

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
							const toolName = this.getNodeParameter(
								'toolName',
								itemIndex,
							) as string;

							const toolArguments =
								this.getNodeParameter(
									'toolArguments',
									itemIndex,
								);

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
								...result,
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
					const message =
						error instanceof Error
							? error.message
							: 'RChilli MCP operation failed.';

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
