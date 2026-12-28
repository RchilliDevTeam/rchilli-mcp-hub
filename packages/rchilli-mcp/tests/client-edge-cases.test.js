import { test } from "node:test";
import assert from "node:assert/strict";

import {
    RChilliMCPClient,
    RCHILLI_MCP_ENDPOINT
} from "../dist/index.js";

import {
    MAX_TOOL_LIST_PAGES
} from "../dist/constants.js";

function createClient() {
    return new RChilliMCPClient({
        accessToken: "mock-token",
        timeoutMs: 5000
    });
}

function response(id, result) {
    return new Response(JSON.stringify({
        jsonrpc: "2.0",
        id,
        result
    }), {
        status: 200,
        headers: {
            "Content-Type": "application/json",
            "Mcp-Session-Id": "mock-session"
        }
    });
}

function mockServer(t, options = {}) {
    let page = 0;
    const calls = [];

    t.mock.method(globalThis, "fetch", async (input, init) => {
        const request = new Request(input, init);

        assert.equal(request.url, RCHILLI_MCP_ENDPOINT);

        if (request.method === "GET") {
            return new Response(null, { status: 405 });
        }

        if (request.method === "DELETE") {
            calls.push("DELETE");

            if (options.failDelete) {
                throw new Error("Mock termination failure");
            }

            return new Response(null, { status: 200 });
        }

        const message = await request.json();

        calls.push(message.method);

        if (options.failMethod === message.method) {
            return new Response(null, {
                status: options.status ?? 500
            });
        }

        switch (message.method) {
            case "initialize":
                return response(message.id, {
                    protocolVersion: "2025-11-25",
                    capabilities: { tools: {} },
                    serverInfo: {
                        name: "Mock MCP",
                        version: "1.0.0"
                    }
                });

            case "notifications/initialized":
                return new Response(null, { status: 202 });

            case "tools/list":
                page++;

                return response(message.id, {
                    tools: [],
                    ...(options.paginate
                        ? { nextCursor: `page-${page}` }
                        : {})
                });

            case "ping":
                return response(message.id, {});

            default:
                return new Response(null, { status: 400 });
        }
    });

    return calls;
}

test("Repeated connect does not initialize again", async t => {
    const calls = mockServer(t);
    const client = createClient();

    try {
        await client.connect();
        await client.connect();

        assert.equal(
            calls.filter(method => method === "initialize").length,
            1
        );
    } finally {
        await client.close();
    }
});

test("Handle MCP initialization failure", async t => {
    mockServer(t, {
        failMethod: "initialize"
    });

    const client = createClient();

    await assert.rejects(client.connect(), {
        code: "CONNECTION_ERROR"
    });

    assert.equal(client.getConnectionStatus(), "disconnected");
});

test("Handle authentication provider failure", async () => {
    const client = new RChilliMCPClient({
        accessTokenProvider: () => {
            throw new Error("Mock authentication failure");
        }
    });

    await assert.rejects(client.connect(), {
        code: "AUTHENTICATION_ERROR"
    });

    assert.equal(client.isConnected(), false);
});

test("Handle tools/list failure", async t => {
    mockServer(t, {
        failMethod: "tools/list"
    });

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(client.listTools(), {
            code: "PROTOCOL_ERROR"
        });
    } finally {
        await client.close();
    }
});

test("Handle tools/call failure", async t => {
    mockServer(t, {
        failMethod: "tools/call"
    });

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(
            client.callTool("generate_jd", {}),
            { code: "TOOL_EXECUTION_ERROR" }
        );
    } finally {
        await client.close();
    }
});

test("Handle MCP ping failure", async t => {
    mockServer(t, {
        failMethod: "ping"
    });

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(client.ping(), {
            code: "CONNECTION_ERROR"
        });
    } finally {
        await client.close();
    }
});

test("Enforce maximum pagination limit", async t => {
    const calls = mockServer(t, {
        paginate: true
    });

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(client.listTools(), {
            code: "PROTOCOL_ERROR"
        });

        assert.equal(
            calls.filter(method => method === "tools/list").length,
            MAX_TOOL_LIST_PAGES
        );
    } finally {
        await client.close();
    }
});

test("Close session despite termination failure", async t => {
    mockServer(t, {
        failDelete: true
    });

    const client = createClient();

    await client.connect();
    await client.close();

    assert.equal(client.getConnectionStatus(), "disconnected");
});

test("Close while connection is initializing", async t => {
    mockServer(t);

    const client = createClient();

    await Promise.all([
        client.connect(),
        client.close()
    ]);

    assert.equal(client.isConnected(), false);
});

test("Handle concurrent close operations", async t => {
    mockServer(t);

    const client = createClient();

    await client.connect();

    await Promise.all([
        client.close(),
        client.close(),
        client.close()
    ]);

    assert.equal(client.getConnectionStatus(), "disconnected");
});