
/**
 * RChilli MCP Hub - Protocol Type Definitions
 *
 * Defines the JSON-RPC 2.0 and MCP interfaces used
 * by the RChilli n8n community node.
 */

export const MCP_ENDPOINT = 'https://mcp.rchilli.ai/mcp';

export const MCP_PROTOCOL_VERSION = '2025-11-25';

export const SUPPORTED_MCP_PROTOCOL_VERSIONS: readonly string[] = [
    MCP_PROTOCOL_VERSION,
];

export const JSON_RPC_VERSION = '2.0' as const;

export type JsonRpcId = string | number;

export type JsonObject = Record<string, unknown>;

/**
 * JSON-RPC request.
 */
export interface JsonRpcRequest {
	jsonrpc: typeof JSON_RPC_VERSION;
	id: JsonRpcId;
	method: string;
	params?: JsonObject;
}

/**
 * JSON-RPC notification.
 */
export interface JsonRpcNotification {
	jsonrpc: typeof JSON_RPC_VERSION;
	method: string;
	params?: JsonObject;
}

/**
 * JSON-RPC error details.
 */
export interface JsonRpcError {
	code: number;
	message: string;
	data?: unknown;
}

/**
 * Successful JSON-RPC response.
 */
export interface JsonRpcSuccessResponse<T = unknown> {
	jsonrpc: typeof JSON_RPC_VERSION;
	id: JsonRpcId;
	result: T;
}

/**
 * Failed JSON-RPC response.
 */
export interface JsonRpcErrorResponse {
	jsonrpc: typeof JSON_RPC_VERSION;
	id: JsonRpcId | null;
	error: JsonRpcError;
}

/**
 * Supported JSON-RPC response types.
 */
export type JsonRpcResponse<T = unknown> =
	| JsonRpcSuccessResponse<T>
	| JsonRpcErrorResponse;

/**
 * MCP client or server information.
 */
export interface McpImplementationInfo {
	name: string;
	version: string;
	title?: string;
}

/**
 * MCP initialization request parameters.
 */
export interface McpInitializeParams extends JsonObject {
	protocolVersion: string;
	capabilities: JsonObject;
	clientInfo: McpImplementationInfo;
}

/**
 * MCP initialization response.
 */
export interface McpInitializeResult {
	protocolVersion: string;
	capabilities: JsonObject;
	serverInfo: McpImplementationInfo;
	instructions?: string;
}

/**
 * MCP tool input schema.
 */
export interface McpToolInputSchema extends JsonObject {
	type: 'object';
	properties?: Record<string, unknown>;
	required?: string[];
}

/**
 * MCP tool definition.
 */
export interface McpTool {
	name: string;
	title?: string;
	description?: string;
	inputSchema: McpToolInputSchema;
	outputSchema?: JsonObject;
	annotations?: JsonObject;
}

/**
 * MCP tools/list request parameters.
 */
export interface McpListToolsParams extends JsonObject {
	cursor?: string;
}

/**
 * MCP tools/list response.
 */
export interface McpListToolsResult {
	tools: McpTool[];
	nextCursor?: string;
}

/**
 * MCP tools/call request parameters.
 */
export interface McpCallToolParams extends JsonObject {
	name: string;
	arguments?: JsonObject;
}

/**
 * MCP tool response content.
 */
export interface McpContentBlock extends JsonObject {
	type: string;
	text?: string;
	data?: string;
	mimeType?: string;
}

/**
 * MCP tools/call response.
 */
export interface McpCallToolResult {
	content: McpContentBlock[];
	structuredContent?: JsonObject;
	isError?: boolean;
	_meta?: JsonObject;
}

/**
 * MCP session information.
 */
export interface McpSession {
	sessionId?: string;
	protocolVersion: string;
	initialized: boolean;
}

/**
 * HTTP response returned by the transport.
 */
export interface McpHttpResponse {
	statusCode: number;
	headers: Record<string, string | string[] | undefined>;
	body: unknown;
}

/**
 * MCP transport configuration.
 */
export interface McpTransportConfig {
	endpoint: string;
	timeoutMs: number;
}

/**
 * Supported MCP protocol methods.
 */
export const MCP_METHODS = {
	INITIALIZE: 'initialize',
	INITIALIZED: 'notifications/initialized',
	LIST_TOOLS: 'tools/list',
	CALL_TOOL: 'tools/call',
	PING: 'ping',
} as const;
