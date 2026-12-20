const MAX_BYTES=180000;
const HEALTH_CACHE_MS=60*60*1000;
let healthCache={target:'',checkedAt:0};
async function assertV2Collector(target,signal){
 if(healthCache.target===target&&Date.now()-healthCache.checkedAt<HEALTH_CACHE_MS)return;
 const response=await fetch(target,{method:'GET',redirect:'follow',signal});let health;
 try{health=await response.json()}catch{throw Error('collector_health_invalid')}
 if(!response.ok||health?.ok!==true||health?.schemaVersion!=='2.0'||health?.sheet!=='Events_V2')throw Error('collector_legacy_deployment');
 healthCache={target,checkedAt:Date.now()};
}
export async function handler(event){
 const json=(statusCode,body)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(body)});
 if(event.httpMethod!=='POST')return json(405,{ok:false,error:'method_not_allowed'});
 const target=process.env.BOTPRINT_COLLECTOR_URL;
 if(!target||!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(target))return json(503,{ok:false,error:'collector_not_configured'});
 if((event.body||'').length>MAX_BYTES)return json(413,{ok:false,error:'payload_too_large'});
 let payload;try{payload=JSON.parse(event.body||'{}')}catch{return json(400,{ok:false,error:'invalid_json'})}
 const events=payload.events;if(payload.schemaVersion!=='2.0'||!Array.isArray(events)||!events.length||events.length>50||events.some(e=>!e||typeof e.eventId!=='string'||typeof e.sessionId!=='string'||typeof e.page!=='string'))return json(400,{ok:false,error:'invalid_batch'});
 const started=Date.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),24000);
 try{await assertV2Collector(target,controller.signal);const response=await fetch(target,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),redirect:'follow',signal:controller.signal});let result;try{result=await response.json()}catch{return json(502,{ok:false,error:'collector_invalid_response'})}if(!response.ok||result.ok!==true)return json(502,{ok:false,error:result.error||'collector_rejected'});const accepted=Array.isArray(result.acceptedEventIds)?result.acceptedEventIds:[],duplicates=Array.isArray(result.duplicateEventIds)?result.duplicateEventIds:[],ids=new Set([...accepted,...duplicates]);if(ids.size!==events.length||events.some(e=>!ids.has(e.eventId)))return json(502,{ok:false,error:'incomplete_collector_acknowledgement'});console.info('[BotPrint collector]',{outcome:'acknowledged',latencyMs:Date.now()-started,acceptedCount:accepted.length,duplicateCount:duplicates.length});return json(200,result)}
 catch(e){if(e.message==='collector_legacy_deployment'||e.message==='collector_health_invalid')return json(502,{ok:false,error:e.message,message:'Deploy the current google-apps-script/Code.gs as a new Apps Script version.'});return json(502,{ok:false,error:e.name==='AbortError'?'collector_timeout':'collector_unreachable'})}
 finally{clearTimeout(timer)}
}
