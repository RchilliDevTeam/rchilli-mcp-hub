/** RChilli MCP Hub - Security tests; synthetic values only. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeRequestHeaders, isUnsafeObjectKey, getSafeProtocolErrorMessage } = require('../dist/nodes/RChilli/transport/McpSecurity.js');
test('Preserve supported MCP request headers', () => {
 const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25', 'Mcp-Session-Id': 'synthetic-session' };
 assert.deepEqual(sanitizeRequestHeaders(headers), headers);
});
test('Remove unauthorized authentication headers', () => {
 assert.deepEqual(sanitizeRequestHeaders({ Authorization: 'Bearer SYNTHETIC_VALUE', Cookie: 'SYNTHETIC_VALUE', 'Proxy-Authorization': 'SYNTHETIC_VALUE', 'X-API-Key': 'SYNTHETIC_VALUE', Accept: 'application/json' }), { Accept: 'application/json' });
});
test('Normalize MCP header names case-insensitively', () => {
 assert.deepEqual(sanitizeRequestHeaders({ 'content-type': 'application/json', 'mcp-session-id': 'synthetic-session' }), { 'Content-Type': 'application/json', 'Mcp-Session-Id': 'synthetic-session' });
});
test('Reject CRLF header injection', () => {
 assert.throws(() => sanitizeRequestHeaders({ Accept: 'application/json\r\nX-Injected: value' }), /Invalid MCP request header/);
});
test('Reject ASCII control characters in headers', () => {
 for (const code of [...Array.from({ length: 32 }, (_, i) => i), 127]) assert.throws(() => sanitizeRequestHeaders({ Accept: `value${String.fromCharCode(code)}` }), /Invalid MCP request header/);
});
test('Reject non-string header values', () => {
 for (const value of [null, undefined, 123, {}, []]) assert.throws(() => sanitizeRequestHeaders({ Accept: value }), /Invalid MCP request header/);
});
test('Reject duplicate MCP request headers', () => {
 assert.throws(() => sanitizeRequestHeaders({ Accept: 'application/json', accept: 'text/event-stream' }), /Duplicate MCP request header/);
});
test('Identify unsafe object keys', () => {
 for (const key of ['__proto__', 'prototype', 'constructor', 'Constructor']) assert.equal(isUnsafeObjectKey(key), true);
});
test('Preserve legitimate object keys', () => {
 for (const key of ['candidate', 'skills', 'experience', 'education', 'job_title', 'content']) assert.equal(isUnsafeObjectKey(key), false);
});
test('Return controlled JSON-RPC error messages', () => {
 for (const [code, message] of [[-32700, 'MCP request parsing failed.'], [-32600, 'Invalid MCP request.'], [-32601, 'MCP method not found.'], [-32602, 'Invalid parameters'], [-32603, 'MCP server internal error.']]) assert.equal(getSafeProtocolErrorMessage(code), message);
});
test('Return generic message for unknown protocol errors', () => {
 assert.equal(getSafeProtocolErrorMessage(-32099), 'RChilli MCP request failed.');
});

const {validateJsonArguments,getSafeNodeErrorMessage}=require('../dist/nodes/RChilli/transport/McpSecurity.js');
test('Reject accessors without invoking them',()=>{
 let invoked=false; const input={get value(){invoked=true;return 1;}};
 assert.throws(()=>validateJsonArguments(input), /unsupported JSON values/);
 assert.equal(invoked,false);
});
test('Reject unsafe keys in nested arrays',()=>{
 for(const key of ['__proto__','constructor','prototype']) assert.throws(()=>validateJsonArguments({nested:[{[key]:1}]}), /unsafe object keys/);
});
test('Return fixed node diagnostics and suppress arbitrary errors',()=>{
 assert.equal(getSafeNodeErrorMessage(new Error('Tool arguments contain circular references.')),'Tool arguments contain circular references.');
 for(const value of [new Error('SYNTHETIC_SECRET'),{message:'SYNTHETIC_SECRET'},null]) assert.equal(getSafeNodeErrorMessage(value),'RChilli MCP operation failed.');
});
