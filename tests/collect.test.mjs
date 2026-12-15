import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from '../netlify/functions/collect.mjs';
const url='https://script.google.com/macros/s/test/exec';
const payload={schemaVersion:'2.0',events:[{eventId:'a',sessionId:'s',page:'/research/home'}]};
test('proxy returns backend acknowledgement',async()=>{process.env.BOTPRINT_COLLECTOR_URL=url;const old=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,acceptedEventIds:['a'],duplicateEventIds:[]})});try{const r=await handler({httpMethod:'POST',body:JSON.stringify(payload)});assert.equal(r.statusCode,200);assert.deepEqual(JSON.parse(r.body).acceptedEventIds,['a'])}finally{globalThis.fetch=old}});
test('proxy rejects backend failure and missing configuration',async()=>{process.env.BOTPRINT_COLLECTOR_URL=url;const old=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>({ok:false,error:'schema_mismatch'})});try{const r=await handler({httpMethod:'POST',body:JSON.stringify(payload)});assert.equal(r.statusCode,502)}finally{globalThis.fetch=old}delete process.env.BOTPRINT_COLLECTOR_URL;assert.equal((await handler({httpMethod:'POST',body:JSON.stringify(payload)})).statusCode,503)});
