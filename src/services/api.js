const ARCHIVE='botprint-events-v2', PENDING='botprint-pending-events-v2', ACK='botprint-acknowledged-v2';
const ENDPOINT='/api/collect';
const listeners=new Set();
let status={state:'idle',pending:0,delivered:0,failed:0,captured:0,lastError:'',lastAcknowledgement:''};
const read=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v:[]}catch{return []}};
const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const update=patch=>{status={...status,...patch,pending:read(PENDING).length};listeners.forEach(fn=>fn(status))};
export const getDeliveryStatus=()=>status;
export const subscribeDeliveryStatus=fn=>{listeners.add(fn);fn(status);return()=>listeners.delete(fn)};
export const getEvents=()=>read(ARCHIVE);
export const getPendingEvents=()=>read(PENDING);
export const getGasUrl=()=>ENDPOINT;
export function setGasUrl(){return false}
export function clearEvents(){localStorage.removeItem(ARCHIVE)}
export function getSessions(){const m=new Map();for(const e of getEvents()){if(!e?.sessionId)continue;const s=m.get(e.sessionId)||{sessionId:e.sessionId,userType:e.userType,botType:e.botType,sessionSource:e.sessionSource,events:0,lastSeen:e.timestamp};s.events++;s.lastSeen=e.timestamp;m.set(e.sessionId,s)}return [...m.values()]}
// Legacy opaque requests may have removed these IDs from pending. Requeue valid V2 archive records;
// the server deduplicates EventIDs. Never alter legacy records without an EventID.
export function recoverPending(){const p=getPendingEvents(),ids=new Set(p.map(e=>e?.eventId)),ack=new Set(read(ACK));let changed=false;for(const e of getEvents()){if(e?.schemaVersion==='2.0'&&e.eventId&&!ids.has(e.eventId)&&!ack.has(e.eventId)){p.push(e);ids.add(e.eventId);changed=true}}if(changed)write(PENDING,p);update({});return p.length}
let inflight=null,timer=null,retry=0,nextAttemptAt=0;
const schedule=(ms=1500)=>{const delay=Math.max(ms,nextAttemptAt-Date.now());if(timer)clearTimeout(timer);timer=setTimeout(()=>{timer=null;flushPending()},delay)};
async function transmit(batch){const started=performance.now(),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),22000);try{
 const response=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({schemaVersion:'2.0',events:batch}),signal:controller.signal});
 if(response.type==='opaque')throw Error('Unverifiable collector response');
 const result=await response.json();if(!response.ok||result.ok!==true)throw Error(result.error||`HTTP ${response.status}`);
 const ids=new Set([...(result.acceptedEventIds||[]),...(result.duplicateEventIds||[])]);
 if(ids.size!==batch.length||batch.some(e=>!ids.has(e.eventId)))throw Error('Incomplete collector acknowledgement');
 write(ACK,[...new Set([...read(ACK),...ids])]);write(PENDING,getPendingEvents().filter(e=>!ids.has(e.eventId)));
 retry=0;nextAttemptAt=0;update({state:'delivered',delivered:status.delivered+ids.size,lastError:'',lastAcknowledgement:new Date().toISOString()});console.info('[BotPrint collector]',{outcome:'acknowledged',latencyMs:Math.round(performance.now()-started),acceptedCount:(result.acceptedEventIds||[]).length,duplicateCount:(result.duplicateEventIds||[]).length,pendingCount:getPendingEvents().length});return true;
 }catch(e){retry=Math.min(retry+1,8);const delay=Math.min(60000,1000*2**retry)*(0.75+Math.random()*0.5);nextAttemptAt=Date.now()+delay;update({state:'failed',failed:status.failed+1,lastError:String(e.message||e)});console.warn('[BotPrint collector]',{outcome:'retry',latencyMs:Math.round(performance.now()-started),attempt:retry,pendingCount:getPendingEvents().length,error:String(e.message||e)});schedule(delay);return false}finally{clearTimeout(timeout)}}
export function flushPending(){if(inflight)return inflight;if(nextAttemptAt>Date.now()){schedule(nextAttemptAt-Date.now());return Promise.resolve(false)}const batch=getPendingEvents().slice(0,50);if(!batch.length){update({state:'idle'});return Promise.resolve(true)}update({state:'sending'});inflight=transmit(batch).finally(()=>{inflight=null;if(getPendingEvents().length&&retry===0)schedule(100)});return inflight}
export function sendEvent(event){const pending=getPendingEvents();if(pending.length>=10000){update({state:'failed',lastError:'Pending queue full; export local data before continuing'});throw Error('Pending queue full')}
 const archive=getEvents();if(!archive.some(e=>e?.eventId===event.eventId))archive.push(event);
 try{write(ARCHIVE,archive);pending.push(event);write(PENDING,pending)}catch(e){update({state:'failed',lastError:'Browser storage full; export data'});throw e}
 update({captured:status.captured+1});schedule();return event}
export function sendBatch(events){events.forEach(sendEvent);return flushPending()}
export function exportCsv(events){const cols=['eventId','sessionId','userType','botType','sessionSource','botId','coordinationGroupId','runId','schemaVersion','eventType','timestamp','receivedAt','eventSequenceNumber','elapsedMs','idleMs','page','previousPage','pageDwellTimeMs','navigationType','x','y','dx','dy','speed','acceleration','clickIntervalMs','clickCount','scrollDelta','scrollSpeed','scrollCount','interKeyIntervalMs','typingCount','keyCategory','fieldType','navigationCount','sessionDurationMs','totalMouseSamples','totalClicks','totalScrolls','totalTypingEvents','totalNavigations','value','detail'];const esc=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s};return [cols.join(','),...(Array.isArray(events)?events:[]).map(e=>cols.map(c=>esc(e?.[c])).join(','))].join('\n')}
recoverPending();addEventListener('online',()=>flushPending());setInterval(()=>{if(getPendingEvents().length)flushPending()},15000);
