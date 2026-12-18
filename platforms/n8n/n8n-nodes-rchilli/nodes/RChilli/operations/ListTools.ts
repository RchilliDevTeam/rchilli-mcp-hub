
/**
 * RChilli MCP Hub - List Tools Operation
 *
 * Discovers available MCP tools dynamically
 * using the authenticated MCP client.
 */

import type { INodePropertyOptions } from 'n8n-workflow';

import type { McpClient } from '../transport/McpClient';

import type { McpTool } from '../transport/McpTypes';

/**
 * Retrieves all available MCP tools.
 *
 * Pagination and duplicate handling are managed
 * by the MCP client.
 */
export async function listTools(
	client: McpClient,
): Promise<McpTool[]> {
	return client.listAllTools();
}

/**
 * Converts MCP tools into n8n dropdown options.
 */
export function toToolOptions(
	tools: McpTool[],
): INodePropertyOptions[] {
	return tools
		.map((tool) => ({
			name: tool.title?.trim() || tool.name,
			value: tool.name,
			description: tool.description || '',
		}))
		.sort(
			(a, b) =>
				a.name.localeCompare(b.name) ||
				a.value.localeCompare(b.value),
		);
}

/**
 * Retrieves available tools as n8n dropdown options.
 */
export async function listToolOptions(
	client: McpClient,
): Promise<INodePropertyOptions[]> {
	const tools = await listTools(client);

	return toToolOptions(tools);
}
