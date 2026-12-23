/**
 * RChilli MCP Hub - MCP Client
 *
 * Handles MCP initialization, protocol negotiation,
 * session management, tool discovery and tool execution.
 *
 * HTTP communication is injected by the n8n integration
 * layer to keep the transport independent of credentials.
 */

import {
	MCP_ENDPOINT,
	MCP_PROTOCOL_VERSION,
	SUPPORTED_MCP_PROTOCOL_VERSIONS,
	JSON_RPC_VERSION,
	MCP_METHODS,
	type JsonObject,
	type JsonRpcRequest,
	type JsonRpcNotification,
	type McpInitializeParams,
	type McpInitializeResult,
	type McpListToolsParams,
	type McpListToolsResult,
	type McpCallToolParams,
	type McpCallToolResult,
	type McpHttpResponse,
	type McpTransportConfig,
	type McpSession,
	type McpTool,
} from './McpTypes';

import {
	McpProtocolError,
	parseMcpResponse,
} from './McpResponseParser';

/**
 * HTTP request options passed to the injected transport.
 */
export interface McpRequestOptions {
	method: 'POST' | 'DELETE';
	url: string;
	headers: Record<string, string>;
	body?: JsonRpcRequest | JsonRpcNotification;
	timeout: number;
}

/**
 * Authenticated HTTP transport function.
 */
export type McpHttpTransport = (
	options: McpRequestOptions,
) => Promise<McpHttpResponse>;

/**
 * Default MCP transport configuration.
 */
const DEFAULT_CONFIG: McpTransportConfig = {
	endpoint: MCP_ENDPOINT,
	timeoutMs: 120000,
};

const MAX_TOOL_PAGES = 100;

/**
 * Checks whether a value is a non-array object.
 */
function isObject(value: unknown): value is JsonObject {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value)
	);
}

/**
 * Validates an MCP initialization result.
 */
function isInitializeResult(
	value: unknown,
): value is McpInitializeResult {
	return (
		isObject(value) &&
		typeof value.protocolVersion === 'string' &&
		isObject(value.capabilities) &&
		isObject(value.serverInfo) &&
		typeof value.serverInfo.name === 'string' &&
		typeof value.serverInfo.version === 'string'
	);
}

/**
 * Validates an MCP tool definition.
 */
function isTool(value: unknown): value is McpTool {
	return (
		isObject(value) &&
		typeof value.name === 'string' &&
		value.name.length > 0 &&
		isObject(value.inputSchema) &&
		value.inputSchema.type === 'object'
	);
}

/**
 * Validates an MCP tool discovery result.
 */
function isListToolsResult(
	value: unknown,
): value is McpListToolsResult {
	return (
		isObject(value) &&
		Array.isArray(value.tools) &&
		value.tools.every(isTool) &&
		(
			value.nextCursor === undefined ||
			typeof value.nextCursor === 'string'
		)
	);
}

/**
 * Validates an MCP tool execution result.
 */
function isCallToolResult(
	value: unknown,
): value is McpCallToolResult {
	return (
		isObject(value) &&
		Array.isArray(value.content) &&
		value.content.every(
			(item: unknown) =>
				isObject(item) &&
				typeof item.type === 'string',
		) &&
		(
			value.isError === undefined ||
			typeof value.isError === 'boolean'
		) &&
		(
			value.structuredContent === undefined ||
			isObject(value.structuredContent)
		)
	);
}

/**
 * Accept only a single non-empty session ID containing visible ASCII.
 * Never include the supplied value in an exception.
 */
function readSessionId(headers: McpHttpResponse['headers']): string | undefined {
	const entries = Object.entries(headers).filter(
		([name]) => name.toLowerCase() === 'mcp-session-id',
	);
	if (entries.length === 0) return undefined;
	const value = entries[0][1];
	const sessionId = Array.isArray(value) && value.length === 1 ? value[0] : value;
	if (entries.length !== 1 || typeof sessionId !== 'string' || sessionId.length === 0) {
		throw new McpProtocolError('Invalid MCP session ID.');
	}
	for (let index = 0; index < sessionId.length; index++) {
		const code = sessionId.charCodeAt(index);
		if (code < 33 || code > 126 || code === 44) {
			throw new McpProtocolError('Invalid MCP session ID.');
		}
	}
	return sessionId;
}

/**
 * RChilli MCP client.
 *
 * Create a separate instance for each authenticated
 * execution context. Do not share sessions across users.
 */
export class McpClient {
	private readonly config: McpTransportConfig;

	private requestId = 0;

	private session: McpSession = {
		protocolVersion: MCP_PROTOCOL_VERSION,
		initialized: false,
	};

	private initializePromise?: Promise<McpInitializeResult>;

	private initializeResult?: McpInitializeResult;

	constructor(
		private readonly transport: McpHttpTransport,
		config: Partial<McpTransportConfig> = {},
	) {
		this.config = {
			...DEFAULT_CONFIG,
			...config,
		};

		if (
			!Number.isFinite(this.config.timeoutMs) ||
			this.config.timeoutMs <= 0
		) {
			throw new McpProtocolError(
				'Invalid MCP request timeout.',
			);
		}
	}

	/**
	 * Generates a unique request ID within this client.
	 */
	private nextRequestId(): number {
		this.requestId += 1;
		return this.requestId;
	}

	/**
	 * Builds MCP HTTP headers.
	 *
	 * Authorization is handled by the injected transport.
	 */
	private buildHeaders(
		includeProtocolVersion = true,
	): Record<string, string> {
		const headers: Record<string, string> = {
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
		};

		if (includeProtocolVersion) {
			headers['MCP-Protocol-Version'] =
				this.session.protocolVersion;
		}

		if (this.session.sessionId) {
			headers['Mcp-Session-Id'] =
				this.session.sessionId;
		}

		return headers;
	}

	/**
	 * Clears the local MCP session state.
	 */
	private resetSession(): void {
		this.session = {
			protocolVersion: MCP_PROTOCOL_VERSION,
			initialized: false,
		};

		this.initializeResult = undefined;
	}

	/**
	 * Validates the HTTP response status.
	 *
	 * Expired sessions are invalidated locally.
	 * Requests are not automatically replayed.
	 */
	private validateHttpResponse(
		response: McpHttpResponse,
	): void {
		if (
			response.statusCode === 404 &&
			this.session.sessionId
		) {
			this.resetSession();

			throw new McpProtocolError(
				'MCP session expired or was not found. ' +
				'Initialize a new session before retrying.',
			);
		}

		if (
			response.statusCode < 200 ||
			response.statusCode >= 300
		) {
			throw new McpProtocolError(
				`MCP HTTP request failed with status ${response.statusCode}.`,
			);
		}
	}

	/**
	 * Sends a JSON-RPC request.
	 */
	private async sendRequest(
		method: string,
		params?: JsonObject,
	): Promise<unknown> {
		const id = this.nextRequestId();

		const request: JsonRpcRequest = {
			jsonrpc: JSON_RPC_VERSION,
			id,
			method,
		};

		if (params !== undefined) {
			request.params = params;
		}

		const response = await this.transport({
			method: 'POST',
			url: this.config.endpoint,
			headers: this.buildHeaders(
				method !== MCP_METHODS.INITIALIZE,
			),
			body: request,
			timeout: this.config.timeoutMs,
		});

		this.validateHttpResponse(response);

		const result = parseMcpResponse(response, id);

		if (method === MCP_METHODS.INITIALIZE) {
			const sessionId = readSessionId(response.headers);

			if (sessionId !== undefined) {
				this.session.sessionId = sessionId;
			}
		}

		return result;
	}

	/**
	 * Sends a JSON-RPC notification without a request ID.
	 */
	private async sendNotification(
		method: string,
		params?: JsonObject,
	): Promise<void> {
		const notification: JsonRpcNotification = {
			jsonrpc: JSON_RPC_VERSION,
			method,
		};

		if (params !== undefined) {
			notification.params = params;
		}

		const response = await this.transport({
			method: 'POST',
			url: this.config.endpoint,
			headers: this.buildHeaders(),
			body: notification,
			timeout: this.config.timeoutMs,
		});

		this.validateHttpResponse(response);

		if (response.statusCode !== 202) {
			throw new McpProtocolError(
				'Unexpected MCP notification response status.',
			);
		}
	}

	/**
	 * Performs the MCP initialization handshake.
	 */
	private async performInitialization():
		Promise<McpInitializeResult> {
		const params: McpInitializeParams = {
			protocolVersion: MCP_PROTOCOL_VERSION,
			capabilities: {},
			clientInfo: {
				name: 'n8n-nodes-rchilli',
				version: '1.0.0',
			},
		};

		const result = await this.sendRequest(
			MCP_METHODS.INITIALIZE,
			params,
		);

		if (!isInitializeResult(result)) {
			throw new McpProtocolError(
				'Invalid MCP initialization response.',
			);
		}

		if (
			!SUPPORTED_MCP_PROTOCOL_VERSIONS.includes(
				result.protocolVersion,
			)
		) {
			throw new McpProtocolError(
				'Unsupported MCP protocol version.',
			);
		}

		this.session.protocolVersion =
			result.protocolVersion;

		let notificationSucceeded = false;
		try {
			await this.sendNotification(MCP_METHODS.INITIALIZED);
			notificationSucceeded = true;
		} finally {
			if (!notificationSucceeded && this.session.sessionId) {
				try {
					await this.transport({
						method: 'DELETE',
						url: this.config.endpoint,
						headers: this.buildHeaders(),
						timeout: this.config.timeoutMs,
					});
				} catch {
					// Best-effort cleanup must not mask the original failure.
				}
			}
		}

		this.session.initialized = true;
		this.initializeResult = result;

		return result;
	}

	/**
	 * Initializes the MCP session.
	 *
	 * Concurrent initialization calls reuse the same
	 * initialization promise.
	 */
	public async initialize():
		Promise<McpInitializeResult> {
		if (
			this.session.initialized &&
			this.initializeResult
		) {
			return this.initializeResult;
		}

		if (this.initializePromise) {
			return this.initializePromise;
		}

		this.initializePromise =
			this.performInitialization();

		try {
			return await this.initializePromise;
		} finally {
			this.initializePromise = undefined;

			if (!this.session.initialized) {
				this.resetSession();
			}
		}
	}

	/**
	 * Ensures that the MCP session is initialized.
	 */
	private async ensureInitialized(): Promise<void> {
		if (!this.session.initialized) {
			await this.initialize();
		}
	}

	/**
	 * Verifies that the server supports MCP tools.
	 */
	private ensureToolsCapability(): void {
		if (
			!this.initializeResult ||
			!isObject(
				this.initializeResult.capabilities.tools,
			)
		) {
			throw new McpProtocolError(
				'The MCP server does not advertise tool support.',
			);
		}
	}

	/**
	 * Retrieves one page of available MCP tools.
	 */
	public async listTools(
		cursor?: string,
	): Promise<McpListToolsResult> {
		await this.ensureInitialized();

		this.ensureToolsCapability();

		const params: McpListToolsParams = {};

		if (cursor !== undefined) {
			params.cursor = cursor;
		}

		const result = await this.sendRequest(
			MCP_METHODS.LIST_TOOLS,
			params,
		);

		if (!isListToolsResult(result)) {
			throw new McpProtocolError(
				'Invalid MCP tools/list response.',
			);
		}

		return result;
	}

	/**
	 * Retrieves all available MCP tools using pagination.
	 *
	 * Prevents repeated cursors and excessive pagination.
	 */
	public async listAllTools(): Promise<McpTool[]> {
		const tools = new Map<string, McpTool>();
		const seenCursors = new Set<string>();

		let cursor: string | undefined;

		for (
			let page = 0;
			page < MAX_TOOL_PAGES;
			page++
		) {
			const result = await this.listTools(cursor);

			for (const tool of result.tools) {
				tools.set(tool.name, tool);
			}

			if (result.nextCursor === undefined) {
				return Array.from(tools.values());
			}

			if (seenCursors.has(result.nextCursor)) {
				throw new McpProtocolError(
					'Repeated MCP pagination cursor detected.',
				);
			}

			seenCursors.add(result.nextCursor);
			cursor = result.nextCursor;
		}

		throw new McpProtocolError(
			'MCP tool pagination limit exceeded.',
		);
	}

	/**
	 * Executes a tool exposed by the MCP server.
	 *
	 * Tool calls are not automatically retried because
	 * they may consume credits or modify external data.
	 */
	public async callTool(
		name: string,
		toolArguments: JsonObject = {},
	): Promise<McpCallToolResult> {
		if (
			typeof name !== 'string' ||
			name.trim() === ''
		) {
			throw new McpProtocolError(
				'MCP tool name is required.',
			);
		}

		if (!isObject(toolArguments)) {
			throw new McpProtocolError(
				'MCP tool arguments must be a JSON object.',
			);
		}

		await this.ensureInitialized();

		this.ensureToolsCapability();

		const params: McpCallToolParams = {
			name,
			arguments: toolArguments,
		};

		const result = await this.sendRequest(
			MCP_METHODS.CALL_TOOL,
			params,
		);

		if (!isCallToolResult(result)) {
			throw new McpProtocolError(
				'Invalid MCP tools/call response.',
			);
		}

		// Preserve tool-level errors for the operation layer.
		return result;
	}

	/**
	 * Checks MCP server connectivity.
	 */
	public async ping(): Promise<boolean> {
		await this.ensureInitialized();

		const result = await this.sendRequest(
			MCP_METHODS.PING,
		);

		if (!isObject(result)) {
			throw new McpProtocolError(
				'Invalid MCP ping response.',
			);
		}

		return true;
	}

	/**
	 * Returns a copy of the current session state.
	 */
	public getSession(): McpSession {
		return {
			...this.session,
		};
	}

	/**
	 * Terminates the MCP session where supported.
	 *
	 * HTTP 405 indicates that explicit session
	 * termination is not supported by the server.
	 */
	public async close(): Promise<void> {
		if (this.initializePromise) {
			await this.initializePromise;
		}

		if (!this.session.sessionId) {
			this.resetSession();
			return;
		}

		try {
			const response = await this.transport({
				method: 'DELETE',
				url: this.config.endpoint,
				headers: this.buildHeaders(),
				timeout: this.config.timeoutMs,
			});

			if (
				response.statusCode !== 405 &&
				response.statusCode !== 404
			) {
				this.validateHttpResponse(response);
			}
		} finally {
			this.resetSession();
		}
	}
}
