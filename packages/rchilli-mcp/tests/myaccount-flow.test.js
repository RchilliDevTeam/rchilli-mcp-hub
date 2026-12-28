import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { get } from "node:http";

import {
    createMyAccountClient,
    RChilliMCPClient
} from "../dist/index.js";

const ORIGIN = "https://mcp.rchilli.ai";
const ENDPOINT = `${ORIGIN}/mcp`;

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json"
        }
    });
}

function callbackRequest(url) {
    return new Promise((resolve, reject) => {
        const request = get(url, response => {
            response.resume();
            response.on("end", () => {
                resolve(response.statusCode);
            });
        });

        request.setTimeout(2000, () => {
            request.destroy(new Error("Callback timeout"));
        });

        request.on("error", reject);
    });
}

function mockOAuth(t, options = {}) {
    const requests = [];
    let redirectUri;
    let challenge;

    t.mock.method(globalThis, "fetch", async (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);

        requests.push(url.pathname);

        assert.equal(url.origin, ORIGIN);
        assert.equal(request.redirect, "error");

        if (url.pathname.startsWith(
            "/.well-known/oauth-protected-resource"
        )) {
            return json({
                resource: ENDPOINT,
                authorization_servers: [ORIGIN],
                bearer_methods_supported: ["header"]
            });
        }

        if (url.pathname.startsWith(
            "/.well-known/oauth-authorization-server"
        )) {
            return json({
                issuer: ORIGIN,
                authorization_endpoint: `${ORIGIN}/authorize`,
                token_endpoint: `${ORIGIN}/token`,
                registration_endpoint: `${ORIGIN}/register`,
                grant_types_supported: [
                    "authorization_code",
                    "refresh_token"
                ],
                response_types_supported: ["code"],
                code_challenge_methods_supported: ["S256"],
                token_endpoint_auth_methods_supported: ["none"],
                ...options.metadata
            });
        }

        if (url.pathname === "/register") {
            const body = await request.json();

            redirectUri = body.redirect_uris[0];

            assert.equal(
                body.token_endpoint_auth_method,
                "none"
            );

            assert.ok(
                redirectUri.startsWith("http://127.0.0.1:")
            );

            return json({
                ...body,
                client_id: "mock-client-id"
            }, 201);
        }

        if (url.pathname === "/token") {
            const body = new URLSearchParams(
                await request.text()
            );

            assert.equal(
                body.get("grant_type"),
                "authorization_code"
            );

            assert.equal(
                body.get("code"),
                "mock-authorization-code"
            );

            assert.equal(
                body.get("redirect_uri"),
                redirectUri
            );

            const actualChallenge = createHash("sha256")
                .update(body.get("code_verifier"))
                .digest("base64url");

            assert.equal(actualChallenge, challenge);

            if (options.tokenError) {
                return json({
                    error: "invalid_grant"
                }, 400);
            }

            return json({
                access_token: "mock-access-token",
                token_type: "Bearer",
                expires_in: 3600,
                ...options.tokens
            });
        }

        if (url.pathname === "/mcp") {
            assert.equal(
                request.headers.get("authorization"),
                "Bearer mock-access-token"
            );

            if (request.method === "GET") {
                return new Response(null, { status: 405 });
            }

            if (request.method === "DELETE") {
                return new Response(null, { status: 200 });
            }

            const message = await request.json();

            if (message.method === "notifications/initialized") {
                return new Response(null, { status: 202 });
            }

            const result = message.method === "initialize"
                ? {
                    protocolVersion: "2025-11-25",
                    capabilities: { tools: {} },
                    serverInfo: {
                        name: "Mock MCP",
                        version: "1.0.0"
                    }
                }
                : message.method === "tools/list"
                    ? { tools: [] }
                    : {};

            return json({
                jsonrpc: "2.0",
                id: message.id,
                result
            });
        }

        return new Response(null, { status: 404 });
    });

    async function authorize(url, customize) {
        assert.equal(url.origin, ORIGIN);
        assert.equal(url.pathname, "/authorize");

        assert.equal(
            url.searchParams.get("code_challenge_method"),
            "S256"
        );

        challenge = url.searchParams.get("code_challenge");

        assert.ok(challenge);

        const callback = new URL(
            url.searchParams.get("redirect_uri")
        );

        callback.searchParams.set(
            "state",
            url.searchParams.get("state")
        );

        callback.searchParams.set(
            "code",
            "mock-authorization-code"
        );

        if (customize) {
            customize(callback);
        }

        return callbackRequest(callback);
    }

    return { requests, authorize };
}

test("Complete MyAccount OAuth and MCP connection", async t => {
    const mock = mockOAuth(t);

    const client = await createMyAccountClient({
        loginTimeoutMs: 5000,
        timeoutMs: 5000,
        openAuthorizationUrl: async url => {
            assert.equal(await mock.authorize(url), 200);
        }
    });

    assert.ok(client instanceof RChilliMCPClient);

    try {
        await client.connect();
        assert.equal(client.isConnected(), true);
        assert.deepEqual(await client.listTools(), []);
        assert.ok(mock.requests.includes("/register"));
        assert.ok(mock.requests.includes("/token"));
    } finally {
        await client.close();
    }

    assert.equal(client.isConnected(), false);
});

test("Reject invalid OAuth state and accept valid callback", async t => {
    const mock = mockOAuth(t);

    const client = await createMyAccountClient({
        loginTimeoutMs: 5000,
        openAuthorizationUrl: async url => {
            const status = await mock.authorize(url, callback => {
                callback.searchParams.set("state", "invalid");
            });

            assert.equal(status, 400);
            assert.equal(await mock.authorize(url), 200);
        }
    });

    await client.close();
});

test("Reject duplicate authorization code", async t => {
    const mock = mockOAuth(t);

    const client = await createMyAccountClient({
        loginTimeoutMs: 5000,
        openAuthorizationUrl: async url => {
            const status = await mock.authorize(url, callback => {
                callback.searchParams.append("code", "duplicate");
            });

            assert.equal(status, 400);
            assert.equal(await mock.authorize(url), 200);
        }
    });

    await client.close();
});

test("Reject duplicate OAuth state", async t => {
    const mock = mockOAuth(t);

    const client = await createMyAccountClient({
        loginTimeoutMs: 5000,
        openAuthorizationUrl: async url => {
            const status = await mock.authorize(url, callback => {
                callback.searchParams.append("state", "duplicate");
            });

            assert.equal(status, 400);
            assert.equal(await mock.authorize(url), 200);
        }
    });

    await client.close();
});

test("Handle authorization denied by user", async t => {
    const mock = mockOAuth(t);

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 5000,
            openAuthorizationUrl: async url => {
                await mock.authorize(url, callback => {
                    callback.searchParams.delete("code");
                    callback.searchParams.set(
                        "error",
                        "access_denied"
                    );
                });
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );

    assert.equal(mock.requests.includes("/token"), false);
});

test("Reject untrusted OAuth token endpoint", async t => {
    mockOAuth(t, {
        metadata: {
            token_endpoint: "https://example.invalid/token"
        }
    });

    await assert.rejects(
        createMyAccountClient({
            openAuthorizationUrl: () => {
                assert.fail("Browser must not open");
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject OAuth server without S256 support", async t => {
    mockOAuth(t, {
        metadata: {
            code_challenge_methods_supported: ["plain"]
        }
    });

    await assert.rejects(
        createMyAccountClient({
            openAuthorizationUrl: () => {
                assert.fail("Browser must not open");
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Handle browser launch failure", async t => {
    mockOAuth(t);

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 5000,
            openAuthorizationUrl: () => {
                throw new Error("Mock browser failure");
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Handle OAuth login timeout", async t => {
    mockOAuth(t);

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 100,
            openAuthorizationUrl: () => {}
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Handle authorization code exchange failure", async t => {
    const mock = mockOAuth(t, {
        tokenError: true
    });

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 5000,
            openAuthorizationUrl: async url => {
                await mock.authorize(url);
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject unsupported OAuth token type", async t => {
    const mock = mockOAuth(t, {
        tokens: {
            token_type: "Unsupported"
        }
    });

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 5000,
            openAuthorizationUrl: async url => {
                await mock.authorize(url);
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject invalid OAuth token expiry", async t => {
    const mock = mockOAuth(t, {
        tokens: {
            expires_in: 0
        }
    });

    await assert.rejects(
        createMyAccountClient({
            loginTimeoutMs: 5000,
            openAuthorizationUrl: async url => {
                await mock.authorize(url);
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});