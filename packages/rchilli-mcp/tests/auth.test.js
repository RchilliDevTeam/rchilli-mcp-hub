import { test } from "node:test";
import assert from "node:assert/strict";

import { RChilliAuth } from "../dist/auth.js";

function tokenResponse(overrides = {}) {
    return new Response(
        JSON.stringify({
            access_token: "mock-access-token",
            token_type: "Bearer",
            expires_in: 3600,
            ...overrides
        }),
        {
            status: 200,
            headers: {
                "Content-Type": "application/json"
            }
        }
    );
}

function createAuth() {
    return new RChilliAuth({
        clientId: "test-client",
        clientSecret: "test-secret"
    });
}

test("Return configured access token", async () => {
    const auth = new RChilliAuth({
        accessToken: "test-token"
    });

    assert.equal(
        await auth.getAccessToken(),
        "test-token"
    );
});

test("Return token from synchronous provider", async () => {
    const auth = new RChilliAuth({
        accessTokenProvider: () => "provider-token"
    });

    assert.equal(
        await auth.getAccessToken(),
        "provider-token"
    );
});

test("Return token from asynchronous provider", async () => {
    const auth = new RChilliAuth({
        accessTokenProvider: async () => "async-token"
    });

    assert.equal(
        await auth.getAccessToken(),
        "async-token"
    );
});

test("Reject invalid provider token", async () => {
    const auth = new RChilliAuth({
        accessTokenProvider: async () => ""
    });

    await assert.rejects(
        auth.getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Sanitize provider errors", async () => {
    const auth = new RChilliAuth({
        accessTokenProvider: async () => {
            throw new Error("sensitive-test-value");
        }
    });

    await assert.rejects(
        auth.getAccessToken(),
        error => {
            assert.equal(
                error.code,
                "AUTHENTICATION_ERROR"
            );

            assert.ok(
                !error.message.includes("sensitive-test-value")
            );

            return true;
        }
    );
});

test("Request token using Client Credentials", async t => {
    const mockedFetch = t.mock.method(
        globalThis,
        "fetch",
        async (url, options) => {
            assert.equal(
                url,
                "https://mcp.rchilli.ai/token"
            );

            assert.equal(options.method, "POST");
            assert.equal(options.redirect, "error");

            assert.equal(
                options.body.get("grant_type"),
                "client_credentials"
            );

            assert.equal(
                options.body.get("client_id"),
                "test-client"
            );

            assert.equal(
                options.body.get("client_secret"),
                "test-secret"
            );

            return tokenResponse();
        }
    );

    assert.equal(
        await createAuth().getAccessToken(),
        "mock-access-token"
    );

    assert.equal(mockedFetch.mock.callCount(), 1);
});

test("Reuse cached access token", async t => {
    const mockedFetch = t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse()
    );

    const auth = createAuth();

    await auth.getAccessToken();
    await auth.getAccessToken();

    assert.equal(mockedFetch.mock.callCount(), 1);
});

test("Share concurrent token requests", async t => {
    const mockedFetch = t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse()
    );

    const auth = createAuth();

    const tokens = await Promise.all([
        auth.getAccessToken(),
        auth.getAccessToken(),
        auth.getAccessToken()
    ]);

    assert.deepEqual(tokens, [
        "mock-access-token",
        "mock-access-token",
        "mock-access-token"
    ]);

    assert.equal(mockedFetch.mock.callCount(), 1);
});

test("Request new token after cache clear", async t => {
    const mockedFetch = t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse()
    );

    const auth = createAuth();

    await auth.getAccessToken();

    auth.clearCache();

    await auth.getAccessToken();

    assert.equal(mockedFetch.mock.callCount(), 2);
});

test("Do not cache token without expiry", async t => {
    const mockedFetch = t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse({
            expires_in: undefined
        })
    );

    const auth = createAuth();

    await auth.getAccessToken();
    await auth.getAccessToken();

    assert.equal(mockedFetch.mock.callCount(), 2);
});

test("Reject unauthorized token response", async t => {
    t.mock.method(
        globalThis,
        "fetch",
        async () => new Response(
            "Unauthorized",
            { status: 401 }
        )
    );

    await assert.rejects(
        createAuth().getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject malformed token response", async t => {
    t.mock.method(
        globalThis,
        "fetch",
        async () => new Response("invalid-json")
    );

    await assert.rejects(
        createAuth().getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject missing access token", async t => {
    t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse({
            access_token: undefined
        })
    );

    await assert.rejects(
        createAuth().getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject unsupported token type", async t => {
    t.mock.method(
        globalThis,
        "fetch",
        async () => tokenResponse({
            token_type: "Unsupported"
        })
    );

    await assert.rejects(
        createAuth().getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Sanitize network errors", async t => {
    t.mock.method(
        globalThis,
        "fetch",
        async () => {
            throw new Error("sensitive-network-details");
        }
    );

    await assert.rejects(
        createAuth().getAccessToken(),
        {
            code: "AUTHENTICATION_ERROR",
            message: "RChilli OAuth authentication failed."
        }
    );
});

test("Allow retry after failed token request", async t => {
    let attempts = 0;

    t.mock.method(
        globalThis,
        "fetch",
        async () => {
            attempts++;

            if (attempts === 1) {
                return new Response(null, { status: 503 });
            }

            return tokenResponse();
        }
    );

    const auth = createAuth();

    await assert.rejects(
        auth.getAccessToken(),
        { code: "AUTHENTICATION_ERROR" }
    );

    assert.equal(
        await auth.getAccessToken(),
        "mock-access-token"
    );

    assert.equal(attempts, 2);
});