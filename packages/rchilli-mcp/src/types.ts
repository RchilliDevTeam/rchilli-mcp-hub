import type {
    Tool,
    CallToolResult
} from "@modelcontextprotocol/sdk/types.js";

export type AccessTokenProvider =
    () => string | Promise<string>;

export type AuthenticationOptions =
    | {
        accessToken: string;
        accessTokenProvider?: never;
        clientId?: never;
        clientSecret?: never;
    }
    | {
        accessToken?: never;
        accessTokenProvider: AccessTokenProvider;
        clientId?: never;
        clientSecret?: never;
    }
    | {
        accessToken?: never;
        accessTokenProvider?: never;
        clientId: string;
        clientSecret: string;
    };

export type RChilliMCPClientOptions =
    AuthenticationOptions & {
        timeoutMs?: number;
    };

export type RChilliTool = Tool;

export type RChilliToolResult = CallToolResult;

export type ToolArguments = Record<string, unknown>;

export type ConnectionStatus =
    | "disconnected"
    | "connecting"
    | "connected"
    | "closing";