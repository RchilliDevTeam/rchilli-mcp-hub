import { test } from "node:test";
import assert from "node:assert/strict";

import {
    createMyAccountClient,
    RChilliMCPError,
    RChilliMCPClient
} from "../dist/index.js";

import {
    createClientFromEnvironment
} from "../examples/create-client.js";

test("MyAccount authentication is publicly available", () => {
    assert.equal(typeof createMyAccountClient, "function");
});

test("Reject invalid MyAccount login timeout", async () => {
    for (const loginTimeoutMs of [
        -1, 0, 99, 600001, NaN, Infinity, 100.5
    ]) {
        await assert.rejects(
            createMyAccountClient({ loginTimeoutMs }),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Handle OAuth discovery network failure", async t => {
    let browserOpened = false;

    t.mock.method(globalThis, "fetch", async () => {
        throw new Error("Mock network failure");
    });

    await assert.rejects(
        createMyAccountClient({
            openAuthorizationUrl: () => {
                browserOpened = true;
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );

    assert.equal(browserOpened, false);
});

test("Sanitize sensitive OAuth network errors", async t => {
    t.mock.method(globalThis, "fetch", async () => {
        throw new Error("sensitive-mock-value");
    });

    await assert.rejects(
        createMyAccountClient(),
        error => {
            assert.ok(error instanceof RChilliMCPError);
            assert.equal(error.code, "AUTHENTICATION_ERROR");

            assert.equal(
                error.message.includes("sensitive-mock-value"),
                false
            );

            return true;
        }
    );
});

test("Handle unavailable OAuth server", async t => {
    t.mock.method(globalThis, "fetch", async () => {
        return new Response(null, { status: 503 });
    });

    await assert.rejects(
        createMyAccountClient({
            openAuthorizationUrl: () => {
                assert.fail("Unexpected browser launch");
            }
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject unsupported authentication mode", async () => {
    await assert.rejects(
        createClientFromEnvironment({
            RCHILLI_AUTH_MODE: "invalid"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject credentials in MyAccount mode", async () => {
    await assert.rejects(
        createClientFromEnvironment({
            RCHILLI_AUTH_MODE: "myaccount",
            RCHILLI_CLIENT_ID: "mock-id"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Accept Client Credentials mode", async () => {
    const client = await createClientFromEnvironment({
        RCHILLI_AUTH_MODE: "client_credentials",
        RCHILLI_CLIENT_ID: "mock-id",
        RCHILLI_CLIENT_SECRET: "mock-secret"
    });

    assert.ok(client instanceof RChilliMCPClient);
    assert.equal(client.isConnected(), false);

    await client.close();
});

test("Reject incomplete Client Credentials", async () => {
    await assert.rejects(
        createClientFromEnvironment({
            RCHILLI_AUTH_MODE: "client_credentials",
            RCHILLI_CLIENT_ID: "mock-id"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Accept Access Token mode", async () => {
    const client = await createClientFromEnvironment({
        RCHILLI_AUTH_MODE: "access_token",
        RCHILLI_ACCESS_TOKEN: "mock-token"
    });

    assert.ok(client instanceof RChilliMCPClient);
    assert.equal(client.isConnected(), false);

    await client.close();
});

test("Reject missing Access Token", async () => {
    await assert.rejects(
        createClientFromEnvironment({
            RCHILLI_AUTH_MODE: "access_token"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});

test("Reject conflicting authentication methods", async () => {
    await assert.rejects(
        createClientFromEnvironment({
            RCHILLI_AUTH_MODE: "access_token",
            RCHILLI_ACCESS_TOKEN: "mock-token",
            RCHILLI_CLIENT_ID: "mock-id",
            RCHILLI_CLIENT_SECRET: "mock-secret"
        }),
        { code: "AUTHENTICATION_ERROR" }
    );
});