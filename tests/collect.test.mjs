import test from 'node:test';
import assert from 'node:assert/strict';
import {handler} from '../netlify/functions/collect.mjs';
const url='https://script.google.com/macros/s/test/exec';
const legacyUrl='https://script.google.com/macros/s/legacy/exec';
const payload={schemaVersion:'2.0',events:[{eventId:'a',sessionId:'s',page:'/research/home'}]};
test('proxy returns backend acknowledgement',async()=>{process.env.BOTPRINT_COLLECTOR_URL=url;const old=globalThis.fetch;globalThis.fetch=async(_url,options)=>options.method==='GET'?({ok:true,json:async()=>({ok:true,schemaVersion:'2.0',sheet:'Events_V2'})}):({ok:true,json:async()=>({ok:true,acceptedEventIds:['a'],duplicateEventIds:[]})});try{const r=await handler({httpMethod:'POST',body:JSON.stringify(payload)});assert.equal(r.statusCode,200);assert.deepEqual(JSON.parse(r.body).acceptedEventIds,['a'])}finally{globalThis.fetch=old}});
test('proxy rejects legacy collector and backend failure',async()=>{process.env.BOTPRINT_COLLECTOR_URL=legacyUrl;const old=globalThis.fetch;globalThis.fetch=async(_url,options)=>options.method==='GET'?({ok:true,json:async()=>({service:'BotPrint collector',status:'ready'})}):({ok:true,json:async()=>({ok:false,error:'schema_mismatch'})});try{const r=await handler({httpMethod:'POST',body:JSON.stringify(payload)});assert.equal(r.statusCode,502);assert.equal(JSON.parse(r.body).error,'collector_legacy_deployment')}finally{globalThis.fetch=old}delete process.env.BOTPRINT_COLLECTOR_URL;assert.equal((await handler({httpMethod:'POST',body:JSON.stringify(payload)})).statusCode,503)});
