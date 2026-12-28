import { test } from "node:test";
import assert from "node:assert/strict";

import {
    RChilliMCPClient,
    RCHILLI_MCP_ENDPOINT
} from "../dist/index.js";

test("Transport sanitizes network failure", async t => {
    t.mock.method(globalThis, "fetch", async () => {
        throw new Error("sensitive-mock-network-error");
    });

    const client = new RChilliMCPClient({
        accessToken: "mock-token",
        timeoutMs: 5000
    });

    await assert.rejects(
        client.connect(),
        error => {
            assert.equal(error.code, "CONNECTION_ERROR");

            assert.equal(
                error.message.includes("sensitive-mock"),
                false
            );

            return true;
        }
    );

    assert.equal(client.isConnected(), false);
});

test("Transport handles unauthorized HTTP response", async t => {
    t.mock.method(globalThis, "fetch", async (input, init) => {
        const request = new Request(input, init);

        assert.equal(request.url, RCHILLI_MCP_ENDPOINT);

        assert.equal(
            request.headers.get("authorization"),
            "Bearer mock-token"
        );

        return new Response(null, { status: 401 });
    });

    const client = new RChilliMCPClient({
        accessToken: "mock-token",
        timeoutMs: 5000
    });

    await assert.rejects(client.connect());

    assert.equal(client.isConnected(), false);
});

test("Transport disables HTTP redirects", async t => {
    let requests = 0;

    t.mock.method(globalThis, "fetch", async (input, init) => {
        const request = new Request(input, init);

        requests++;

        assert.equal(request.url, RCHILLI_MCP_ENDPOINT);
        assert.equal(request.redirect, "error");

        throw new TypeError("Mock redirect blocked");
    });

    const client = new RChilliMCPClient({
        accessToken: "mock-token",
        timeoutMs: 5000
    });

    await assert.rejects(client.connect(), {
        code: "CONNECTION_ERROR"
    });

    assert.ok(requests >= 1);
    assert.equal(client.isConnected(), false);
});