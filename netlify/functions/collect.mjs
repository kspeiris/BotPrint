const MAX_BYTES=180000;
export async function handler(event){
 const json=(statusCode,body)=>({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(body)});
 if(event.httpMethod!=='POST')return json(405,{ok:false,error:'method_not_allowed'});
 const target=process.env.BOTPRINT_COLLECTOR_URL;
 if(!target||!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(target))return json(503,{ok:false,error:'collector_not_configured'});
 if((event.body||'').length>MAX_BYTES)return json(413,{ok:false,error:'payload_too_large'});
 let payload;try{payload=JSON.parse(event.body||'{}')}catch{return json(400,{ok:false,error:'invalid_json'})}
 const events=payload.events;if(payload.schemaVersion!=='2.0'||!Array.isArray(events)||!events.length||events.length>50||events.some(e=>!e||typeof e.eventId!=='string'||typeof e.sessionId!=='string'||typeof e.page!=='string'))return json(400,{ok:false,error:'invalid_batch'});
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const response=await fetch(target,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),redirect:'follow',signal:controller.signal});const result=await response.json();if(!response.ok||result.ok!==true)return json(502,{ok:false,error:result.error||'collector_rejected'});return json(200,result)}
 catch(e){return json(502,{ok:false,error:e.name==='AbortError'?'collector_timeout':'collector_unreachable'})}
 finally{clearTimeout(timer)}
}
