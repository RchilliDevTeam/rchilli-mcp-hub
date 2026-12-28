import {
    Client
} from "@modelcontextprotocol/sdk/client/index.js";

import {
    StreamableHTTPClientTransport
} from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import {
    CallToolResultSchema
} from "@modelcontextprotocol/sdk/types.js";

import {
    SDK_NAME,
    SDK_VERSION,
    DEFAULT_TIMEOUT_MS,
    MAX_TOOL_LIST_PAGES
} from "./constants.js";

import { RChilliAuth } from "./auth.js";

import { RChilliMCPError } from "./errors.js";

import {
    validateToolName,
    validateToolArguments
} from "./security.js";

import {
    createRChilliTransport
} from "./transport.js";

import type {
    RChilliMCPClientOptions,
    RChilliTool,
    RChilliToolResult,
    ToolArguments,
    ConnectionStatus
} from "./types.js";

export class RChilliMCPClient {

    readonly #auth: RChilliAuth;

    readonly #timeoutMs: number;

    #client?: Client;

    #transport?: StreamableHTTPClientTransport;

    #status: ConnectionStatus = "disconnected";

    #connectionPromise?: Promise<void>;

    constructor(options: RChilliMCPClientOptions) {

        if (!options || typeof options !== "object") {
            throw new RChilliMCPError(
                "INVALID_ARGUMENT",
                "Client options are required."
            );
        }

        const timeout =
            options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

        if (
            !Number.isSafeInteger(timeout) ||
            timeout < 1000 ||
            timeout > 600_000
        ) {
            throw new RChilliMCPError(
                "INVALID_ARGUMENT",
                "Timeout must be between 1000 and 600000 ms."
            );
        }

        this.#timeoutMs = timeout;
        this.#auth = new RChilliAuth(options);
    }

    getConnectionStatus(): ConnectionStatus {
        return this.#status;
    }

    isConnected(): boolean {
        return this.#status === "connected";
    }

    async connect(): Promise<void> {

        if (this.isConnected()) {
            return;
        }

        if (this.#status === "closing") {
            throw new RChilliMCPError(
                "CONNECTION_ERROR",
                "The MCP connection is closing."
            );
        }

        if (this.#connectionPromise) {
            return this.#connectionPromise;
        }

        this.#status = "connecting";

        this.#connectionPromise = this.#initialize();

        try {
            await this.#connectionPromise;
        } finally {
            this.#connectionPromise = undefined;
        }
    }

    async #initialize(): Promise<void> {

        try {

            await this.#auth.getAccessToken();

            const client = new Client(
                {
                    name: SDK_NAME,
                    version: SDK_VERSION
                },
                {
                    capabilities: {}
                }
            );

            const transport =
                createRChilliTransport(this.#auth);

            this.#client = client;
            this.#transport = transport;

            client.onclose = () => {

                if (this.#client === client) {

                    this.#status = "disconnected";
                    this.#client = undefined;
                    this.#transport = undefined;
                }
            };

            await client.connect(transport, {
                timeout: this.#timeoutMs
            });

            if (this.#client !== client) {
                throw new Error("Connection closed.");
            }

            this.#status = "connected";

        } catch (error) {

            try {
                await this.#client?.close();
            } catch {
                // Best-effort cleanup.
            }

            this.#client = undefined;
            this.#transport = undefined;
            this.#status = "disconnected";

            if (error instanceof RChilliMCPError) {
                throw error;
            }

            throw new RChilliMCPError(
                "CONNECTION_ERROR",
                "Unable to initialize RChilli MCP connection."
            );
        }
    }

    #requireClient(): Client {

        if (!this.isConnected() || !this.#client) {
            throw new RChilliMCPError(
                "NOT_CONNECTED",
                "Call connect() before using MCP tools."
            );
        }

        return this.#client;
    }

    async listTools(): Promise<RChilliTool[]> {

        const client = this.#requireClient();

        const tools = new Map<string, RChilliTool>();

        const visitedCursors = new Set<string>();

        let cursor: string | undefined;

        try {

            for (
                let page = 0;
                page < MAX_TOOL_LIST_PAGES;
                page++
            ) {

                const result = await client.listTools(
                    cursor ? { cursor } : {},
                    { timeout: this.#timeoutMs }
                );

                for (const tool of result.tools) {

                    if (!tools.has(tool.name)) {
                        tools.set(tool.name, tool);
                    }
                }

                if (!result.nextCursor) {
                    return Array.from(tools.values());
                }

                if (visitedCursors.has(result.nextCursor)) {
                    throw new RChilliMCPError(
                        "PROTOCOL_ERROR",
                        "Repeated MCP pagination cursor."
                    );
                }

                visitedCursors.add(result.nextCursor);

                cursor = result.nextCursor;
            }

            throw new RChilliMCPError(
                "PROTOCOL_ERROR",
                "MCP pagination limit exceeded."
            );

        } catch (error) {

            if (error instanceof RChilliMCPError) {
                throw error;
            }

            throw new RChilliMCPError(
                "PROTOCOL_ERROR",
                "Unable to retrieve RChilli MCP tools."
            );
        }
    }

    async getToolSchema(
        name: string
    ): Promise<RChilliTool["inputSchema"]> {

        validateToolName(name);

        const tools = await this.listTools();

        const tool = tools.find(
            item => item.name === name
        );

        if (!tool) {
            throw new RChilliMCPError(
                "TOOL_NOT_FOUND",
                "The requested MCP tool is not available."
            );
        }

        return tool.inputSchema;
    }

    async callTool(
        name: string,
        args: ToolArguments = {}
    ): Promise<RChilliToolResult> {

        validateToolName(name);

        validateToolArguments(args);

        const client = this.#requireClient();

        try {

            const result = await client.callTool(
                {
                    name,
                    arguments: args
                },
                CallToolResultSchema,
                {
                    timeout: this.#timeoutMs
                }
            );

            return CallToolResultSchema.parse(result);

        } catch {

            throw new RChilliMCPError(
                "TOOL_EXECUTION_ERROR",
                "RChilli MCP tool execution failed."
            );
        }
    }

    async ping(): Promise<boolean> {

        const client = this.#requireClient();

        try {

            await client.ping({
                timeout: this.#timeoutMs
            });

            return true;

        } catch {

            throw new RChilliMCPError(
                "CONNECTION_ERROR",
                "RChilli MCP connectivity check failed."
            );
        }
    }

    async close(): Promise<void> {

        if (this.#connectionPromise) {
            try {
                await this.#connectionPromise;
            } catch {
                return;
            }
        }

        if (this.#status === "closing") {
            return;
        }

        const client = this.#client;
        const transport = this.#transport;

        this.#status = "closing";

        try {

            if (transport?.sessionId) {

                try {
                    await transport.terminateSession();
                } catch {
                    // Session termination is best effort.
                }
            }

        } finally {

            try {
                await client?.close();
            } catch {
                // Local cleanup must still complete.
            } finally {

                this.#client = undefined;
                this.#transport = undefined;

                this.#auth.clearCache();

                this.#status = "disconnected";
            }
        }
    }
}