
/**
 * RChilli MCP Hub - Execute Tool Operation
 *
 * Validates tool arguments and executes a selected
 * MCP tool through the authenticated MCP client.
 */

import type { McpClient } from '../transport/McpClient';

import type {
	JsonObject,
	McpCallToolResult,
} from '../transport/McpTypes';

/**
 * Checks whether a value is a non-array object.
 */
function isObject(
	value: unknown,
): value is JsonObject {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value)
	);
}

/**
 * Parses tool arguments supplied as JSON.
 */
export function parseToolArguments(
	input: unknown,
): JsonObject {
	if (
		input === undefined ||
		input === null ||
		input === ''
	) {
		return {};
	}

	if (isObject(input)) {
		return input;
	}

	if (typeof input !== 'string') {
		throw new Error(
			'Tool arguments must be a valid JSON object.',
		);
	}

	if (input.trim() === '') {
		return {};
	}

	let parsed: unknown;

	try {
		parsed = JSON.parse(input);
	} catch {
		// eslint-disable-next-line @n8n/community-nodes/require-node-api-error
		throw new Error(
			'Tool arguments contain invalid JSON.',
		);
	}

	if (!isObject(parsed)) {
		throw new Error(
			'Tool arguments must be a JSON object.',
		);
	}

	return parsed;
}

/**
 * Executes an MCP tool.
 *
 * Tool-level errors are preserved for handling
 * by the main n8n node.
 */
export async function executeTool(
	client: McpClient,
	toolName: string,
	input: unknown,
): Promise<McpCallToolResult> {
	const name = toolName.trim();

	if (!name) {
		throw new Error(
			'An MCP tool must be selected.',
		);
	}

	const args = parseToolArguments(input);

	return client.callTool(name, args);
}
