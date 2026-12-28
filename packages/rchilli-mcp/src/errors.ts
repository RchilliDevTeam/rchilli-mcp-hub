export type RChilliErrorCode =
    | "AUTHENTICATION_ERROR"
    | "CONNECTION_ERROR"
    | "NOT_CONNECTED"
    | "INVALID_ARGUMENT"
    | "TOOL_NOT_FOUND"
    | "TOOL_EXECUTION_ERROR"
    | "PROTOCOL_ERROR"
    | "SESSION_ERROR"
    | "TIMEOUT_ERROR";

export class RChilliMCPError extends Error {

    public readonly code: RChilliErrorCode;

    constructor(
        code: RChilliErrorCode,
        message: string
    ) {
        super(message);

        this.name = "RChilliMCPError";
        this.code = code;
    }
}