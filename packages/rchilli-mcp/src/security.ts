import {
    MAX_ARGUMENT_DEPTH,
    MAX_ARGUMENT_BYTES
} from "./constants.js";

import { RChilliMCPError } from "./errors.js";

import type { ToolArguments } from "./types.js";

const UNSAFE_KEYS = new Set([
    "__proto__",
    "prototype",
    "constructor"
]);

function invalidArgument(message: string): never {
    throw new RChilliMCPError(
        "INVALID_ARGUMENT",
        message
    );
}

export function validateToolName(
    name: unknown
): asserts name is string {

    if (
        typeof name !== "string" ||
        !/^[a-zA-Z0-9_.-]{1,128}$/.test(name)
    ) {
        invalidArgument("Invalid MCP tool name.");
    }
}

export function validateAccessToken(
    token: unknown
): asserts token is string {

    if (
        typeof token !== "string" ||
        !/^[A-Za-z0-9._~+/-]+=*$/.test(token)
    ) {
        throw new RChilliMCPError(
            "AUTHENTICATION_ERROR",
            "A valid OAuth access token is required."
        );
    }
}

function validateValue(
    value: unknown,
    depth: number,
    visited: WeakSet<object>
): void {

    if (depth > MAX_ARGUMENT_DEPTH) {
        invalidArgument(
            "Maximum argument nesting depth exceeded."
        );
    }

    if (
        value === null ||
        typeof value === "string" ||
        typeof value === "boolean"
    ) {
        return;
    }

    if (typeof value === "number") {

        if (!Number.isFinite(value)) {
            invalidArgument("Invalid numeric argument.");
        }

        return;
    }

    if (typeof value !== "object") {
        invalidArgument("Unsupported argument value.");
    }

    if (visited.has(value)) {
        invalidArgument("Circular arguments are not supported.");
    }

    visited.add(value);

    try {

        if (Array.isArray(value)) {

            if (value.length > MAX_ARGUMENT_BYTES) {
                invalidArgument("Argument array is too large.");
            }

            const keys = Reflect.ownKeys(value);

            if (keys.length !== value.length + 1) {
                invalidArgument("Invalid argument array.");
            }

            for (let index = 0; index < value.length; index++) {

                const descriptor =
                    Object.getOwnPropertyDescriptor(value, index);

                if (!descriptor || !("value" in descriptor)) {
                    invalidArgument("Invalid array element.");
                }

                validateValue(
                    descriptor.value,
                    depth + 1,
                    visited
                );
            }

            return;
        }

        const prototype = Object.getPrototypeOf(value);

        if (
            prototype !== Object.prototype &&
            prototype !== null
        ) {
            invalidArgument(
                "Only plain JSON objects are supported."
            );
        }

        for (const key of Reflect.ownKeys(value)) {

            if (
                typeof key !== "string" ||
                UNSAFE_KEYS.has(key.toLowerCase())
            ) {
                invalidArgument("Unsafe argument property.");
            }

            const descriptor =
                Object.getOwnPropertyDescriptor(value, key);

            if (
                !descriptor ||
                !("value" in descriptor) ||
                !descriptor.enumerable
            ) {
                invalidArgument("Invalid argument property.");
            }

            validateValue(
                descriptor.value,
                depth + 1,
                visited
            );
        }

    } finally {
        visited.delete(value);
    }
}

export function validateToolArguments(
    args: unknown
): asserts args is ToolArguments {

    if (
        args === null ||
        typeof args !== "object" ||
        Array.isArray(args)
    ) {
        invalidArgument(
            "Tool arguments must be a JSON object."
        );
    }

    validateValue(args, 0, new WeakSet<object>());

    const serialized = JSON.stringify(args);

    if (
        Buffer.byteLength(serialized, "utf8") >
        MAX_ARGUMENT_BYTES
    ) {
        invalidArgument(
            "Maximum argument payload size exceeded."
        );
    }
}