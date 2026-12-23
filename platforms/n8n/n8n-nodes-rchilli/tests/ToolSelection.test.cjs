/**
 * Compact tool selection and schema mapping tests.
 * Synthetic cases and a sanitized catalog fixture; no credentials or live calls.
 */
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {searchToolOptions,getToolFields} = require('../dist/nodes/RChilli/operations/ToolSelection.js');

const tools = [
	{name:'resume_parse',title:'Resume Parsing',description:'Long description',inputSchema:{type:'object'}},
	{name:'jd_match',title:'Candidate Matching',description:'Another long description',inputSchema:{type:'object'}},
];

test('Compact tool names preserve catalog order without descriptions or schemas', () => {
	assert.deepEqual(searchToolOptions(tools),{results:[
		{name:'resume_parse',value:'resume_parse'},{name:'jd_match',value:'jd_match'}
	]});
});

test('Search exact IDs and friendly titles case-insensitively', () => {
	assert.deepEqual(searchToolOptions(tools,'  MATCHING '),{results:[{name:'jd_match',value:'jd_match'}]});
	assert.deepEqual(searchToolOptions(tools,'RESUME_PARSE'),{results:[{name:'resume_parse',value:'resume_parse'}]});
	assert.deepEqual(searchToolOptions(tools,'not_found'),{results:[]});
});

test('Map required and optional fields with supported scalar and structured types', () => {
	const schema={type:'object',required:['text'],properties:{
		text:{type:'string'},limit:{type:'integer'},score:{type:'number'},enabled:{type:'boolean'},
		when:{type:'string',format:'date-time'},details:{type:'object'},skills:{type:'array'},mode:{type:'string',enum:['basic','full']}
	}};
	const result=getToolFields(schema);
	assert.deepEqual(result.fields.map(f=>[f.id,f.type,f.required]),[
		['text','string',true],['limit','number',false],['score','number',false],['enabled','boolean',false],
		['when','dateTime',false],['details','object',false],['skills','array',false],['mode','options',false]
	]);
	assert.deepEqual(result.fields.at(-1).options,[{name:'basic',value:'basic'},{name:'full',value:'full'}]);
});

test('Do not expose schema defaults, examples, or descriptions in field metadata', () => {
	const marker='SYNTHETIC_PRIVATE_VALUE';
	const result=getToolFields({type:'object',properties:{text:{type:'string',default:marker,description:marker,title:marker,examples:[marker]}}});
	assert.equal(result.fields[0].displayName,'Text');
	assert.ok(!JSON.stringify(result).includes(marker));
});

test('Empty schema yields empty fields and optional false properties are skipped', () => {
	assert.deepEqual(getToolFields({type:'object'}),{fields:[]});
	assert.deepEqual(getToolFields({type:'object',properties:{disabled:false}}),{fields:[]});
});

test('Unsafe object keys and path-like field names require JSON mode', () => {
	for (const key of ['__proto__','constructor','prototype','nested.field','items[0]','bad<key>','bad key','bad\nkey']) {
		const properties=Object.fromEntries([[key,{type:'string'}]]);
		assert.throws(()=>getToolFields({type:'object',properties}),/require JSON input mode/);
	}
});

test('Unsupported schema variants direct users to JSON input mode', () => {
	for (const property of [
		{anyOf:[{type:'string'},{type:'number'}]}, {$ref:'#/$defs/Example'},
		{type:['string','number']}, {type:'integer',enum:[1,2]}, {type:'null'}, true,
	]) {
		assert.throws(()=>getToolFields({type:'object',properties:{value:property}}),/require JSON input mode/);
	}
	assert.throws(()=>getToolFields({type:'object',allOf:[]}),/require JSON input mode/);
	assert.throws(()=>getToolFields({type:'object',properties:[],required:[]}),/require JSON input mode/);
	assert.throws(()=>getToolFields({type:'object',required:['missing']}),/require JSON input mode/);
});

test('Map nullable fields without automatically supplying null or defaults', () => {
	const result = getToolFields({type:'object', required:['resume_text'], properties:{
		resume_text:{anyOf:[{type:'string'},{type:'null'}],default:'SYNTHETIC_PRIVATE_VALUE'},
		jd_base64:{type:['string','null']},
		enabled:{oneOf:[{type:'boolean'},{type:'null'}]},
		skills:{anyOf:[{type:'array',items:{type:'string'}},{type:'null'}]},
		details:{anyOf:[{type:'object'},{type:'null'}]},
		limit:{anyOf:[{type:'integer'},{type:'null'}]},
	}});
	assert.deepEqual(result.fields.map(f=>[f.id,f.displayName,f.type,f.required]),[
		['resume_text','Resume Text','string',true],
		['jd_base64','JD Base64','string',false],
		['enabled','Enabled','boolean',false],
		['skills','Skills','array',false],
		['details','Details','object',false],
		['limit','Limit','number',false],
	]);
	assert.ok(result.fields.every(f=>!Object.hasOwn(f,'defaultValue')));
	assert.ok(!JSON.stringify(result).includes('SYNTHETIC_PRIVATE_VALUE'));
});

test('Nullable string enums retain their real values without an automatic selection', () => {
	const result = getToolFields({type:'object',properties:{
		format:{anyOf:[{type:'string',enum:['pdf','docx']},{type:'null'}]},
		mode:{type:['string','null'],enum:['basic','full',null]},
	}});
	assert.deepEqual(result.fields.map(f=>[f.type,f.options.map(o=>o.value)]),[
		['options',['pdf','docx']],['options',['basic','full']]
	]);
	assert.ok(result.fields.every(f=>!Object.hasOwn(f,'defaultValue')));
});

test('Use the explicitly allowed string branch for structured anyOf alternatives', () => {
	const result = getToolFields({type:'object',properties:{
		maskfields:{anyOf:[{type:'string'},{type:'array',items:{type:'string'}},{type:'null'}]},
		location:{anyOf:[{type:'array'},{type:'object'},{type:'string'},{type:'null'}]},
	}});
	assert.deepEqual(result.fields.map(f=>[f.id,f.type]),[
		['maskfields','string'],['location','string'],
	]);
});

test('Reject ambiguous or constrained unions rather than dropping constraints', () => {
	for (const property of [
		{anyOf:[{type:'object'},{type:'array'},{type:'null'}]},
		{anyOf:[{type:'string'},{type:'array'}],enum:['allowed']},
		{anyOf:[{type:'string',enum:['x']},{type:'array'}]},
		{anyOf:[{type:'string'},{type:'object',$ref:'#/$defs/item'}]},
		{oneOf:[{type:'string'},{type:'array'}]},
		{anyOf:[{type:'string'},{type:'null'},{type:'null'}]},
		{anyOf:[{type:'string'},{type:'null',not:{type:'null'}}]},
		{anyOf:[{type:'string'},{type:'null'}],oneOf:[{type:'string'}]},
		{type:['null','null']},
		{type:['string','null'],enum:[null]},
	]) {
		assert.throws(()=>getToolFields({type:'object',properties:{value:property}}),/require JSON input mode/);
	}
});

const catalog = require('./fixtures/mcp-input-schemas.json');

test('Catalog fixture includes all 34 tools and 112 declared parameters', () => {
	assert.equal(catalog.length,34);
	assert.equal(new Set(catalog.map(t=>t.name)).size,34);
	assert.equal(catalog.reduce((count,t)=>count+t.expectedFields.length,0),112);
});

for (const tool of catalog) {
	test('Catalog manual fields: ' + tool.name, () => {
		const {fields} = getToolFields(tool.inputSchema);
		assert.deepEqual(fields.map(f=>[f.id,f.type,f.required]),tool.expectedFields);
		for (const field of fields) {
			assert.ok(field.displayName);
			assert.equal(field.defaultMatch,false);
			assert.equal(field.canBeUsedToMatch,false);
			assert.equal(field.display,true);
			assert.ok(!Object.hasOwn(field,'defaultValue'));
			assert.ok(!Object.hasOwn(field,'description'));
			if (field.type === 'options') {
				const property = tool.inputSchema.properties[field.id];
				const values = property.enum ?? property.anyOf.find(b=>Array.isArray(b.enum)).enum;
				assert.deepEqual(field.options.map(o=>o.value),values);
			}
		}
	});
}
