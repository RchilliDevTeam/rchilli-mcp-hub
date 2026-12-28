import { test } from "node:test";
import assert from "node:assert/strict";

import {
    RChilliMCPClient,
    RChilliMCPError,
    RCHILLI_MCP_ENDPOINT,
    SDK_NAME,
    SDK_VERSION
} from "../dist/index.js";

function createClient() {
    return new RChilliMCPClient({
        accessToken: "test-token"
    });
}

test("SDK metadata is correct", () => {
    assert.equal(SDK_NAME, "rchilli-mcp");
    assert.equal(SDK_VERSION, "1.0.0");

    assert.equal(
        RCHILLI_MCP_ENDPOINT,
        "https://mcp.rchilli.ai/mcp"
    );
});

test("Client initializes in disconnected state", () => {
    const client = createClient();

    assert.equal(
        client.getConnectionStatus(),
        "disconnected"
    );

    assert.equal(client.isConnected(), false);
});

test("Reject missing client options", () => {
    assert.throws(
        () => new RChilliMCPClient(),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject missing authentication", () => {
    assert.throws(
        () => new RChilliMCPClient({}),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject multiple authentication methods", () => {
    assert.throws(
        () => new RChilliMCPClient({
            accessToken: "test-token",
            clientId: "test-id",
            clientSecret: "test-secret"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject missing client secret", () => {
    assert.throws(
        () => new RChilliMCPClient({
            clientId: "test-id"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject missing client ID", () => {
    assert.throws(
        () => new RChilliMCPClient({
            clientSecret: "test-secret"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject empty access token", () => {
    assert.throws(
        () => new RChilliMCPClient({
            accessToken: ""
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject invalid timeout values", () => {
    for (const timeoutMs of [
        -1, 0, 999, 600001, NaN, Infinity, 1500.5
    ]) {
        assert.throws(
            () => new RChilliMCPClient({
                accessToken: "test-token",
                timeoutMs
            }),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Accept valid timeout values", () => {
    for (const timeoutMs of [1000, 120000, 600000]) {
        assert.doesNotThrow(
            () => new RChilliMCPClient({
                accessToken: "test-token",
                timeoutMs
            })
        );
    }
});

test("Reject invalid token provider", () => {
    assert.throws(
        () => new RChilliMCPClient({
            accessTokenProvider: "invalid"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Accept access token provider", () => {
    assert.doesNotThrow(
        () => new RChilliMCPClient({
            accessTokenProvider: async () => "test-token"
        })
    );
});

test("Accept Client Credentials configuration", () => {
    assert.doesNotThrow(
        () => new RChilliMCPClient({
            clientId: "test-id",
            clientSecret: "test-secret"
        })
    );
});

test("Reject listTools before connection", async () => {
    await assert.rejects(
        createClient().listTools(),
        { code: "NOT_CONNECTED" }
    );
});

test("Reject callTool before connection", async () => {
    await assert.rejects(
        createClient().callTool("generate_jd", {}),
        { code: "NOT_CONNECTED" }
    );
});

test("Reject getToolSchema before connection", async () => {
    await assert.rejects(
        createClient().getToolSchema("generate_jd"),
        { code: "NOT_CONNECTED" }
    );
});

test("Reject ping before connection", async () => {
    await assert.rejects(
        createClient().ping(),
        { code: "NOT_CONNECTED" }
    );
});

test("Reject invalid tool name", async () => {
    await assert.rejects(
        createClient().callTool("invalid tool name", {}),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject invalid tool arguments", async () => {
    await assert.rejects(
        createClient().callTool("generate_jd", null),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Close disconnected client safely", async () => {
    const client = createClient();

    await client.close();

    assert.equal(
        client.getConnectionStatus(),
        "disconnected"
    );
});

test("Repeated close is safe", async () => {
    const client = createClient();

    await client.close();
    await client.close();

    assert.equal(client.isConnected(), false);
});

test("Custom error exposes expected properties", () => {
    const error = new RChilliMCPError(
        "CONNECTION_ERROR",
        "Connection failed."
    );

    assert.ok(error instanceof Error);
    assert.equal(error.name, "RChilliMCPError");
    assert.equal(error.code, "CONNECTION_ERROR");
    assert.equal(error.message, "Connection failed.");
});