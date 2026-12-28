import { createClientFromEnvironment } from "./create-client.js";

import {
    RChilliMCPError,
    SDK_NAME,
    SDK_VERSION,
    RCHILLI_MCP_ENDPOINT
} from "../dist/index.js";

let client;
let stage = "authentication";

const allowedStages = new Set([
    "initialization",
    "callback_server_start",
    "oauth_discovery_and_registration",
    "authorization_callback",
    "authorization_code_exchange",
    "token_validation"
]);

try {
    console.log("======================================");
    console.log("RChilli MCP SDK - Live Testing");
    console.log("======================================");

    console.log("SDK:", SDK_NAME);
    console.log("Version:", SDK_VERSION);
    console.log("Endpoint:", RCHILLI_MCP_ENDPOINT);

    const mode = process.env.RCHILLI_AUTH_MODE || "myaccount";

    console.log(
        "Authentication mode:",
        ["myaccount", "client_credentials", "access_token"]
            .includes(mode) ? mode : "invalid"
    );

    console.log("\nAuthenticating...");

    const start = performance.now();

    client = await createClientFromEnvironment();

    console.log("Authentication successful.");

    console.log(
        "Authentication time:",
        `${(performance.now() - start).toFixed(2)} ms`
    );

    stage = "mcp_connection";

    console.log("\nConnecting to MCP server...");

    await client.connect();

    console.log(
        "Connection:",
        client.getConnectionStatus()
    );

    stage = "tool_discovery";

    console.log("\nDiscovering tools...");

    const tools = await client.listTools();

    console.log("Authorized tools:", tools.length);

    console.table(
        tools.map((tool, index) => ({
            No: index + 1,
            Tool: tool.name,
            Parameters: Object.keys(
                tool.inputSchema.properties ?? {}
            ).length
        }))
    );

    console.log("\nTool discovery successful.");

} catch (error) {

    console.error("\n======================================");
    console.error("RChilli MCP test failed");
    console.error("======================================");

    console.error("Execution stage:", stage);

    if (error instanceof RChilliMCPError) {

        console.error("Error code:", error.code);

        const match = error.message.match(
            /^MyAccount authentication failed at stage: ([a-z_]+)\.$/
        );

        if (match && allowedStages.has(match[1])) {
            console.error("OAuth failure stage:", match[1]);
        } else {
            console.error(
                "Details: SDK operation failed."
            );
        }

    } else {

        console.error("Error code: UNKNOWN_ERROR");
        console.error("Details: Unexpected execution failure.");

    }

    process.exitCode = 1;

} finally {

    if (client) {

        try {

            await client.close();

            console.log(
                "\nFinal connection:",
                client.getConnectionStatus()
            );

        } catch {

            console.error("Session cleanup failed.");
            process.exitCode = 1;

        }

    } else {

        console.log("\nNo MCP session established.");

    }
}