/**
 * RChilli MCP - Search and Parameter Mapping
 *
 * Constructs native n8n field descriptors from the MCP tool catalog.
 * Prevents arbitrary descriptions, schema defaults, and examples
 * from being copied into editor controls.
 *
 * Runtime arguments remain validated through ExecuteTool.
 *
 * Copyright (c) 2026 RChilli Inc.
 */

import type {
	INodeListSearchResult,
	ResourceMapperField,
	ResourceMapperFields,
} from 'n8n-workflow';

import type {
	McpTool,
	JsonObject,
} from '../transport/McpTypes';

import { isUnsafeObjectKey } from '../transport/McpSecurity';

const COMPLEX_FIELD_KEYWORDS = [
	'$ref',
	'allOf',
	'anyOf',
	'oneOf',
	'not',
	'const',
	'if',
	'then',
	'else',
] as const;

// Annotation values are never copied into the editor.
const ANNOTATION_KEYWORDS = [
	'title',
	'description',
	'default',
	'examples',
	'$comment',
	'deprecated',
	'readOnly',
	'writeOnly',
] as const;

const COMPLEX_SCHEMA_KEYWORDS = [
	'$ref',
	'allOf',
	'anyOf',
	'oneOf',
	'not',
	'if',
	'then',
	'else',
	'patternProperties',
	'dependentSchemas',
	'dependentRequired',
] as const;

/**
 * Checks whether a value is a non-array object.
 */
function isObject(value: unknown): value is JsonObject {
	return (
		typeof value === 'object' &&
		value !== null &&
		!Array.isArray(value)
	);
}

/**
 * Checks whether an object contains an own property.
 */
function hasOwnProperty(
	object: JsonObject,
	key: string,
): boolean {
	return Object.prototype.hasOwnProperty.call(object, key);
}

/**
 * Detects unsupported JSON schema keywords.
 */
function hasUnsupportedKeywords(
	schema: JsonObject,
	keywords: readonly string[],
): boolean {
	return keywords.some((key) => hasOwnProperty(schema, key));
}

/**
 * Prevents unsafe object keys and ambiguous n8n parameter paths.
 */
function isInvalidFieldName(key: string): boolean {
	return (
		!key ||
		isUnsafeObjectKey(key) ||
		!/^[A-Za-z0-9_-]+$/.test(key)
	);
}

/**
 * Format labels from stable parameter IDs, never from server-provided titles.
 * The original parameter ID is still used when sending arguments.
 */
function displayLabel(key: string): string {
	const words = key
		.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
		.split(/[_ -]+/)
		.filter(Boolean);

	return words.map((word) => {
		switch (word.toLowerCase()) {
			case 'jd': return 'JD';
			case 'id': return 'ID';
			case 'url': return 'URL';
			case 'json': return 'JSON';
			case 'hr': return 'HR';
			case 'base64': return 'Base64';
			default: return word.charAt(0).toUpperCase() + word.slice(1);
		}
	}).join(' ') || key;
}

/**
 * Returns compact searchable options while preserving
 * catalog order and exact MCP tool identifiers.
 */
export function searchToolOptions(
	tools: McpTool[],
	filter = '',
): INodeListSearchResult {
	const query = filter.trim().toLowerCase();

	const results = tools
		.filter((tool) => {
			if (!query) {
				return true;
			}

			return (
				tool.name.toLowerCase().includes(query) ||
				(
					typeof tool.title === 'string' &&
					tool.title.toLowerCase().includes(query)
				)
			);
		})
		.map((tool) => ({
			name: tool.name,
			value: tool.name,
		}));

	return { results };
}

/**
 * Controlled diagnostic for schemas that cannot
 * be safely represented using manual input fields.
 */
export class ToolMappingUnavailable extends Error {
	constructor() {
		super('This tool has parameters that require JSON input mode.');
		this.name = 'ToolMappingUnavailable';
	}
}

/**
 * Converts a supported JSON schema type into
 * its corresponding n8n resource mapper field type.
 */
function fieldType(
	schema: JsonObject,
): ResourceMapperField['type'] {
	if (hasUnsupportedKeywords(schema, COMPLEX_FIELD_KEYWORDS)) {
		throw new ToolMappingUnavailable();
	}

	switch (schema.type) {
		case 'string':
			return schema.format === 'date-time'
				? 'dateTime'
				: 'string';

		case 'integer':
		case 'number':
			return 'number';

		case 'boolean':
			return 'boolean';

		case 'array':
			return 'array';

		case 'object':
			return 'object';

		default:
			throw new ToolMappingUnavailable();
	}
}

/**
 * Tests whether a schema contains only the specified keyword and annotations.
 * This prevents a union's additional constraints from being silently discarded.
 */
function hasOnlyKeywordAndAnnotations(
	schema: JsonObject,
	keyword: string,
): boolean {
	return Object.keys(schema).every(
		(key) => key === keyword ||
			ANNOTATION_KEYWORDS.some((annotation) => annotation === key),
	);
}

/**
 * Normalizes a limited set of union forms used by the MCP tool catalog.
 *
 * - Nullable fields use their non-null form in Manual mode.
 * - anyOf containing unrestricted string and structured alternatives can
 *   use the string branch. Use JSON mode for arrays/objects in those unions.
 * - All other ambiguous or unsupported unions require JSON mode.
 *
 * No default, null, or other argument value is generated automatically.
 */
function normalizeFieldSchema(property: JsonObject): JsonObject {
	const hasAnyOf = hasOwnProperty(property, 'anyOf');
	const hasOneOf = hasOwnProperty(property, 'oneOf');

	if (!hasAnyOf && !hasOneOf) {
		if (!Array.isArray(property.type)) {
			return property;
		}

		const types: unknown[] = property.type;
		const nonNull = types.filter((type) => type !== 'null');
		if (types.length !== 2 || nonNull.length !== 1 ||
			typeof nonNull[0] !== 'string') {
			throw new ToolMappingUnavailable();
		}

		// Explicit null remains available through JSON mode.
		const normalized: JsonObject = { ...property, type: nonNull[0] };
		if (Array.isArray(property.enum)) {
			normalized.enum = property.enum.filter((value) => value !== null);
		}
		return normalized;
	}

	const keyword = hasAnyOf ? 'anyOf' : 'oneOf';
	const variants = property[keyword];

	if ((hasAnyOf && hasOneOf) ||
		!hasOnlyKeywordAndAnnotations(property, keyword) ||
		!Array.isArray(variants) ||
		variants.length < 2 ||
		variants.length > 4) {
		throw new ToolMappingUnavailable();
	}

	const branches: JsonObject[] = [];
	let nullCount = 0;

	for (const variant of variants as unknown[]) {
		if (!isObject(variant)) {
			throw new ToolMappingUnavailable();
		}
		if (variant.type === 'null') {
			if (!hasOnlyKeywordAndAnnotations(variant, 'type')) {
				throw new ToolMappingUnavailable();
			}
			nullCount++;
			continue;
		}
		// Reject complex and unknown types, even on non-selected branches.
		fieldType(variant);
		branches.push(variant);
	}

	if (nullCount > 1 || branches.length === 0) {
		throw new ToolMappingUnavailable();
	}

	if (nullCount === 1 && branches.length === 1) {
		return branches[0];
	}

	// A string is an explicitly valid representation for these anyOf
	// unions. No string-to-object conversion or branch guessing is done.
	if (hasAnyOf) {
		const distinctTypes = new Set(branches.map((branch) => branch.type));
		const stringBranch = branches.find((branch) => branch.type === 'string');
		if (stringBranch &&
			hasOnlyKeywordAndAnnotations(stringBranch, 'type') &&
			distinctTypes.size === branches.length &&
			branches.every((branch) =>
				branch.type === 'string' ||
				branch.type === 'array' ||
				branch.type === 'object',
			)) {
			return stringBranch;
		}
	}

	throw new ToolMappingUnavailable();
}

/**
 * Validates and retrieves explicitly required parameters.
 */
function getRequiredFields(
	schema: JsonObject,
	properties: JsonObject,
): string[] {
	const required =
		schema.required === undefined
			? []
			: schema.required;

	if (
		!Array.isArray(required) ||
		!required.every((key) => typeof key === 'string') ||
		required.some((key) => !hasOwnProperty(properties, key))
	) {
		throw new ToolMappingUnavailable();
	}

	return required;
}

/**
 * Configures supported string enumeration values
 * as selectable dropdown options.
 */
function applyEnumOptions(
	field: ResourceMapperField,
	property: JsonObject,
): void {
	if (property.enum === undefined) {
		return;
	}

	const values = property.enum;

	if (
		field.type !== 'string' ||
		!Array.isArray(values) ||
		values.length === 0 ||
		!values.every((value) => typeof value === 'string')
	) {
		throw new ToolMappingUnavailable();
	}

	field.type = 'options';

	field.options = values.map((value) => ({
		name: value,
		value,
	}));
}

/**
 * Maps explicitly declared MCP tool properties
 * into native n8n resource mapper fields.
 *
 * Nested objects and arrays use JSON-capable controls.
 * Unsupported schema variants require JSON input mode.
 *
 * Full schema validation remains the responsibility
 * of the remote MCP server.
 */
export function getToolFields(
	schema: unknown,
): ResourceMapperFields {
	if (!isObject(schema) || schema.type !== 'object') {
		throw new ToolMappingUnavailable();
	}

	if (hasUnsupportedKeywords(schema, COMPLEX_SCHEMA_KEYWORDS)) {
		throw new ToolMappingUnavailable();
	}

	const properties =
		schema.properties === undefined
			? {}
			: schema.properties;

	if (!isObject(properties)) {
		throw new ToolMappingUnavailable();
	}

	const required = new Set(
		getRequiredFields(schema, properties),
	);

	const fields: ResourceMapperField[] = [];

	for (const [key, property] of Object.entries(properties)) {
		if (isInvalidFieldName(key)) {
			throw new ToolMappingUnavailable();
		}

		// Optional properties explicitly prohibited by
		// the schema must not appear in the editor.
		if (property === false && !required.has(key)) {
			continue;
		}

		if (!isObject(property)) {
			throw new ToolMappingUnavailable();
		}

		const normalized = normalizeFieldSchema(property);

		const field: ResourceMapperField = {
			id: key,
			displayName: displayLabel(key),
			defaultMatch: false,
			canBeUsedToMatch: false,
			required: required.has(key),
			display: true,
			type: fieldType(normalized),
		};

		applyEnumOptions(field, normalized);

		fields.push(field);
	}

	return { fields };
}
