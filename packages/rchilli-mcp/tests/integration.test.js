import { test } from "node:test";
import assert from "node:assert/strict";

import {
    RChilliMCPClient,
    RCHILLI_MCP_ENDPOINT
} from "../dist/index.js";

const TOOL = {
    name: "generate_jd",
    description: "Generate a job description",
    inputSchema: {
        type: "object",
        properties: {
            job_title: {
                type: "string"
            }
        }
    }
};

function jsonResponse(id, result) {
    return new Response(
        JSON.stringify({
            jsonrpc: "2.0",
            id,
            result
        }),
        {
            status: 200,
            headers: {
                "Content-Type": "application/json",
                "Mcp-Session-Id": "mock-session"
            }
        }
    );
}

function mockMcpServer(t, options = {}) {
    const requests = [];

    t.mock.method(
        globalThis,
        "fetch",
        async (input, init) => {
            const request = new Request(input, init);

            assert.equal(
                request.url,
                RCHILLI_MCP_ENDPOINT
            );

            assert.equal(
                request.headers.get("authorization"),
                "Bearer test-token"
            );

            assert.equal(request.redirect, "error");

            if (request.method === "GET") {
                return new Response(
                    null,
                    { status: 405 }
                );
            }

            if (request.method === "DELETE") {
                requests.push("DELETE");

                return new Response(
                    null,
                    { status: 200 }
                );
            }

            const message = await request.json();

            requests.push(message.method);

            if (message.method === "initialize") {
                return jsonResponse(message.id, {
                    protocolVersion: "2025-11-25",
                    capabilities: {
                        tools: {}
                    },
                    serverInfo: {
                        name: "Mock RChilli MCP",
                        version: "1.0.0"
                    }
                });
            }

            if (
                message.method ===
                "notifications/initialized"
            ) {
                return new Response(
                    null,
                    { status: 202 }
                );
            }

            if (message.method === "tools/list") {
                if (options.listTools) {
                    return jsonResponse(
                        message.id,
                        options.listTools(message.params)
                    );
                }

                return jsonResponse(message.id, {
                    tools: [TOOL]
                });
            }

            if (message.method === "tools/call") {
                if (options.toolError) {
                    return jsonResponse(message.id, {
                        content: [{
                            type: "text",
                            text: "Tool execution failed"
                        }],
                        isError: true
                    });
                }

                return jsonResponse(message.id, {
                    content: [{
                        type: "text",
                        text: "Mock job description"
                    }],
                    structuredContent: {
                        job_title:
                            message.params.arguments.job_title
                    },
                    isError: false
                });
            }

            if (message.method === "ping") {
                return jsonResponse(message.id, {});
            }

            return new Response(
                null,
                { status: 400 }
            );
        }
    );

    return requests;
}

function createClient() {
    return new RChilliMCPClient({
        accessToken: "test-token",
        timeoutMs: 5000
    });
}

test("Connect and discover MCP tools", async t => {
    const requests = mockMcpServer(t);
    const client = createClient();

    try {
        await client.connect();

        assert.equal(client.isConnected(), true);

        const tools = await client.listTools();

        assert.equal(tools.length, 1);
        assert.equal(tools[0].name, "generate_jd");

        assert.ok(requests.includes("initialize"));
        assert.ok(requests.includes("tools/list"));

    } finally {
        await client.close();
    }

    assert.equal(client.isConnected(), false);
});

test("Retrieve tool input schema", async t => {
    mockMcpServer(t);

    const client = createClient();

    try {
        await client.connect();

        const schema = await client.getToolSchema(
            "generate_jd"
        );

        assert.deepEqual(schema, TOOL.inputSchema);

    } finally {
        await client.close();
    }
});

test("Reject unavailable tool schema", async t => {
    mockMcpServer(t);

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(
            client.getToolSchema("unknown_tool"),
            { code: "TOOL_NOT_FOUND" }
        );

    } finally {
        await client.close();
    }
});

test("Execute tool and preserve structured content", async t => {
    mockMcpServer(t);

    const client = createClient();

    try {
        await client.connect();

        const result = await client.callTool(
            "generate_jd",
            {
                job_title: "Software Engineer"
            }
        );

        assert.equal(result.isError, false);

        assert.equal(
            result.structuredContent.job_title,
            "Software Engineer"
        );

    } finally {
        await client.close();
    }
});

test("Preserve tool-level error result", async t => {
    mockMcpServer(t, {
        toolError: true
    });

    const client = createClient();

    try {
        await client.connect();

        const result = await client.callTool(
            "generate_jd",
            {}
        );

        assert.equal(result.isError, true);

    } finally {
        await client.close();
    }
});

test("Retrieve paginated tools without duplicates", async t => {
    mockMcpServer(t, {
        listTools: params => {
            if (!params?.cursor) {
                return {
                    tools: [TOOL],
                    nextCursor: "page-2"
                };
            }

            return {
                tools: [
                    TOOL,
                    {
                        ...TOOL,
                        name: "extract_resume_data"
                    }
                ]
            };
        }
    });

    const client = createClient();

    try {
        await client.connect();

        const tools = await client.listTools();

        assert.equal(tools.length, 2);

    } finally {
        await client.close();
    }
});

test("Reject repeated pagination cursor", async t => {
    mockMcpServer(t, {
        listTools: () => ({
            tools: [TOOL],
            nextCursor: "repeated-cursor"
        })
    });

    const client = createClient();

    try {
        await client.connect();

        await assert.rejects(
            client.listTools(),
            { code: "PROTOCOL_ERROR" }
        );

    } finally {
        await client.close();
    }
});

test("Verify MCP connectivity using ping", async t => {
    mockMcpServer(t);

    const client = createClient();

    try {
        await client.connect();

        assert.equal(await client.ping(), true);

    } finally {
        await client.close();
    }
});

test("Share concurrent connection initialization", async t => {
    const requests = mockMcpServer(t);
    const client = createClient();

    try {
        await Promise.all([
            client.connect(),
            client.connect(),
            client.connect()
        ]);

        assert.equal(
            requests.filter(
                method => method === "initialize"
            ).length,
            1
        );

    } finally {
        await client.close();
    }
});

test("Terminate MCP session on close", async t => {
    const requests = mockMcpServer(t);
    const client = createClient();

    try {
        await client.connect();
    } finally {
        await client.close();
    }

    assert.ok(requests.includes("DELETE"));
    assert.equal(client.isConnected(), false);
});