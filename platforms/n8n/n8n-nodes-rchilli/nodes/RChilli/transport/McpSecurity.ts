/**
 * RChilli MCP Hub
 * Centralized security utilities.
 *
 * Copyright (c) 2026 RChilli Inc.
 */

const UNSAFE_OBJECT_KEYS = new Set([
	'__proto__',
	'prototype',
	'constructor',
]);

const ALLOWED_REQUEST_HEADERS = new Map<string, string>([
	['content-type', 'Content-Type'],
	['accept', 'Accept'],
	['mcp-protocol-version', 'MCP-Protocol-Version'],
	['mcp-session-id', 'Mcp-Session-Id'],
]);

/**
 * Checks whether an object key is unsafe.
 */
export function isUnsafeObjectKey(key: string): boolean {
	return UNSAFE_OBJECT_KEYS.has(key.toLowerCase());
}

/**
 * Detects ASCII control characters in HTTP header values.
 *
 * Prevents CRLF injection, null characters and other
 * invalid control characters without regular expressions.
 */
function containsControlCharacters(value: string): boolean {
	for (let index = 0; index < value.length; index++) {
		const code = value.charCodeAt(index);

		if (code <= 31 || code === 127) {
			return true;
		}
	}

	return false;
}

/**
 * Restricts outgoing HTTP headers to MCP protocol headers.
 *
 * Authentication headers must be managed by n8n.
 */
export function sanitizeRequestHeaders(
	headers: Record<string, string>,
): Record<string, string> {
	const sanitized: Record<string, string> = {};

	for (const [key, value] of Object.entries(headers)) {
		const canonicalName =
			ALLOWED_REQUEST_HEADERS.get(key.toLowerCase());

		if (!canonicalName) {
			continue;
		}

		if (
			typeof value !== 'string' ||
			containsControlCharacters(value)
		) {
			throw new Error('Invalid MCP request header.');
		}

		if (
			Object.prototype.hasOwnProperty.call(
				sanitized,
				canonicalName,
			)
		) {
			throw new Error('Duplicate MCP request header.');
		}

		sanitized[canonicalName] = value;
	}

	return sanitized;
}

/**
 * Returns a controlled message for a JSON-RPC error.
 *
 * Never exposes arbitrary server error messages or data.
 */
export function getSafeProtocolErrorMessage(
	code: number,
): string {
	switch (code) {
		case -32700:
			return 'MCP request parsing failed.';

		case -32600:
			return 'Invalid MCP request.';

		case -32601:
			return 'MCP method not found.';

		case -32602:
			return 'Invalid parameters';

		case -32603:
			return 'MCP server internal error.';

		default:
			return 'RChilli MCP request failed.';
	}
}

/** Return only fixed, known diagnostics at the workflow boundary. */
export function getSafeNodeErrorMessage(error: unknown): string {
 const allowed = new Set([
  'Tool arguments contain invalid JSON.',
  'Tool arguments must be a valid JSON object.',
  'Tool arguments must be a JSON object.',
  'An MCP tool must be selected.',
  'Unsupported RChilli MCP operation.',
  'RChilli MCP tool execution failed.',
  'Unable to communicate with RChilli MCP Hub.',
  'Unsupported MCP protocol version.',
  'Invalid MCP session ID.',
  'Tool arguments contain unsupported JSON values.',
  'Tool arguments contain circular references.',
  'Tool arguments contain unsafe object keys.',
 ]);
 return error instanceof Error && allowed.has(error.message)
  ? error.message : 'RChilli MCP operation failed.';
}


/** Validate JSON data without invoking getters or custom serialization. */
export function validateJsonArguments(value: unknown): void {
 const active = new Set<object>();
 const pending: Array<{ value: unknown; exit?: boolean }> = [{ value }];
 while (pending.length) {
  const entry = pending.pop()!;
  const current = entry.value;
  if (current === null || typeof current === 'string' || typeof current === 'boolean' || (typeof current === 'number' && Number.isFinite(current))) continue;
  if (typeof current !== 'object' || current === null) throw new Error('Tool arguments contain unsupported JSON values.');
  if (entry.exit) { active.delete(current); continue; }
  if (active.has(current)) throw new Error('Tool arguments contain circular references.');
  const array = Array.isArray(current);
  const proto: unknown = Object.getPrototypeOf(current);
  if (array ? proto !== Array.prototype : proto !== Object.prototype && proto !== null) throw new Error('Tool arguments contain unsupported JSON values.');
  active.add(current);
  pending.push({ value: current, exit: true });
  const keys = Reflect.ownKeys(current);
  if (array && keys.length !== (current as unknown[]).length + 1) throw new Error('Tool arguments contain unsupported JSON values.');
  for (const key of keys) {
   if (array && key === 'length') continue;
   if (typeof key !== 'string' || isUnsafeObjectKey(key)) throw new Error('Tool arguments contain unsafe object keys.');
   if (array && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= (current as unknown[]).length)) throw new Error('Tool arguments contain unsupported JSON values.');
   const descriptor = Object.getOwnPropertyDescriptor(current, key);
   if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) throw new Error('Tool arguments contain unsupported JSON values.');
   pending.push({ value: descriptor.value });
  }
 }
}
