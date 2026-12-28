import { test } from "node:test";
import assert from "node:assert/strict";

import {
    validateToolName,
    validateAccessToken,
    validateToolArguments
} from "../dist/security.js";

import {
    MAX_ARGUMENT_DEPTH,
    MAX_ARGUMENT_BYTES
} from "../dist/constants.js";

test("Accept valid MCP tool names", () => {
    for (const name of [
        "generate_jd",
        "extract_resume_data",
        "score_jd_against_resume",
        "manage_rchilli_agents",
        "tool-v1",
        "tool.v2"
    ]) {
        assert.doesNotThrow(
            () => validateToolName(name)
        );
    }
});

test("Reject invalid MCP tool names", () => {
    for (const name of [
        "",
        null,
        undefined,
        123,
        "invalid name",
        "../tool",
        "tool\nname",
        "a".repeat(129)
    ]) {
        assert.throws(
            () => validateToolName(name),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Accept valid bearer tokens", () => {
    for (const token of [
        "test-token",
        "abc.def.ghi",
        "abc123",
        "abc+/=="
    ]) {
        assert.doesNotThrow(
            () => validateAccessToken(token)
        );
    }
});

test("Reject invalid bearer tokens", () => {
    for (const token of [
        "",
        null,
        undefined,
        "token with spaces",
        "token\r\nInjected: value",
        "Bearer token"
    ]) {
        assert.throws(
            () => validateAccessToken(token),
            { code: "AUTHENTICATION_ERROR" }
        );
    }
});

test("Accept empty arguments", () => {
    assert.doesNotThrow(
        () => validateToolArguments({})
    );
});

test("Accept valid nested JSON arguments", () => {
    assert.doesNotThrow(() =>
        validateToolArguments({
            job_title: "Software Engineer",
            experience: 5,
            active: true,
            optional: null,
            skills: ["Java", "Python"],
            details: {
                location: "India"
            }
        })
    );
});

test("Reject invalid root arguments", () => {
    for (const value of [
        null,
        undefined,
        [],
        "text",
        123,
        true
    ]) {
        assert.throws(
            () => validateToolArguments(value),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Reject prototype pollution properties", () => {
    for (const value of [
        '{"__proto__":{"polluted":true}}',
        '{"constructor":{"prototype":{}}}',
        '{"prototype":{}}',
        '{"nested":{"__PROTO__":{}}}'
    ]) {
        assert.throws(
            () => validateToolArguments(JSON.parse(value)),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Reject circular references", () => {
    const value = {};
    value.self = value;

    assert.throws(
        () => validateToolArguments(value),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Accept shared non-circular references", () => {
    const shared = { skill: "Java" };

    assert.doesNotThrow(() =>
        validateToolArguments({
            first: shared,
            second: shared
        })
    );
});

test("Reject non-finite numbers", () => {
    for (const value of [NaN, Infinity, -Infinity]) {
        assert.throws(
            () => validateToolArguments({ value }),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Reject unsupported JavaScript values", () => {
    for (const value of [
        undefined,
        123n,
        Symbol("test"),
        () => true,
        new Date(),
        new Map(),
        new Set()
    ]) {
        assert.throws(
            () => validateToolArguments({ value }),
            { code: "INVALID_ARGUMENT" }
        );
    }
});

test("Reject sparse arrays", () => {
    const values = new Array(3);
    values[1] = "Java";

    assert.throws(
        () => validateToolArguments({ values }),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject array properties", () => {
    const values = ["Java"];
    values.extra = "unexpected";

    assert.throws(
        () => validateToolArguments({ values }),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject getters without executing them", () => {
    let executed = false;

    const value = {
        get secret() {
            executed = true;
            return "secret";
        }
    };

    assert.throws(
        () => validateToolArguments(value),
        { code: "INVALID_ARGUMENT" }
    );

    assert.equal(executed, false);
});

test("Reject symbol properties", () => {
    const value = {
        [Symbol("test")]: "unexpected"
    };

    assert.throws(
        () => validateToolArguments(value),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject excessive nesting depth", () => {
    const root = {};
    let current = root;

    for (let i = 0; i <= MAX_ARGUMENT_DEPTH; i++) {
        current.child = {};
        current = current.child;
    }

    assert.throws(
        () => validateToolArguments(root),
        { code: "INVALID_ARGUMENT" }
    );
});

test("Reject oversized serialized payload", () => {
    const value = {
        content: "a".repeat(MAX_ARGUMENT_BYTES)
    };

    assert.throws(
        () => validateToolArguments(value),
        { code: "INVALID_ARGUMENT" }
    );
});