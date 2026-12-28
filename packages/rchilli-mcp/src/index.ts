/**
 * RChilli MCP SDK
 *
 * Platform-independent Model Context Protocol client.
 *
 * Copyright (c) 2026 RChilli Inc.
 */

// Core MCP client
export { RChilliMCPClient } from "./client.js";

// MyAccount OAuth2 authentication
export { createMyAccountClient } from "./myaccount.js";

export type { MyAccountOptions } from "./myaccount.js";

// SDK configuration and metadata
export {
    RCHILLI_MCP_ENDPOINT,
    SDK_NAME,
    SDK_VERSION,
    DEFAULT_TIMEOUT_MS
} from "./constants.js";

// SDK error handling
export { RChilliMCPError } from "./errors.js";

export type { RChilliErrorCode } from "./errors.js";

// Authentication and client configuration
export type {
    AccessTokenProvider,
    AuthenticationOptions,
    RChilliMCPClientOptions,
    ConnectionStatus
} from "./types.js";

// MCP tool interfaces
export type {
    RChilliTool,
    RChilliToolResult,
    ToolArguments
} from "./types.js";