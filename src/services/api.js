const STORAGE_KEY = 'botprint-events-v2';
const PENDING_KEY = 'botprint-pending-events-v2';
const GAS_KEY = 'botprint-gas-url';
const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbz9Cq_vuw_TH-VLNK7V0n2JoGb1WzZt-nIhiqH_iW0AiPUOOOKS5RAyFytpckg_53C5UA/exec';
const listeners = new Set();
let deliveryStatus = { state: 'idle', pending: 0, delivered: 0, failed: 0, lastError: '' };
const notify = patch => { deliveryStatus={...deliveryStatus,...patch,pending:getPendingEvents().length}; listeners.forEach(fn=>fn(deliveryStatus)); };
export const getDeliveryStatus = () => deliveryStatus;
export const subscribeDeliveryStatus = fn => { listeners.add(fn); fn(deliveryStatus); return () => listeners.delete(fn); };
const read = (key, fallback=[]) => { try { const value=JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); return Array.isArray(value)?value:fallback; } catch { return fallback; } };
export const getEvents = () => read(STORAGE_KEY);
export const getPendingEvents = () => read(PENDING_KEY);
export function saveEvent(event) { const all=getEvents(); if(!all.some(e=>e.eventId===event.eventId)) all.push(event); localStorage.setItem(STORAGE_KEY,JSON.stringify(all.slice(-20000))); return event; }
const queue = event => { const p=getPendingEvents(); if(!p.some(e=>e.eventId===event.eventId)) p.push(event); localStorage.setItem(PENDING_KEY,JSON.stringify(p.slice(-10000))); };
const removePending = ids => localStorage.setItem(PENDING_KEY,JSON.stringify(getPendingEvents().filter(e=>!ids.includes(e.eventId))));
export function clearEvents(){localStorage.removeItem(STORAGE_KEY)}
export function getSessions(){const map=new Map();for(const e of getEvents()){if(!map.has(e.sessionId))map.set(e.sessionId,{sessionId:e.sessionId,userType:e.userType,botType:e.botType,sessionSource:e.sessionSource,events:0,lastSeen:e.timestamp});const s=map.get(e.sessionId);s.events++;s.lastSeen=e.timestamp;}return [...map.values()]}
export function setGasUrl(url){localStorage.setItem(GAS_KEY,url.trim())}
export function getGasUrl(){return localStorage.getItem(GAS_KEY)||import.meta.env.VITE_BOTPRINT_COLLECTOR_URL||DEFAULT_GAS_URL}
async function postBatch(events){const url=getGasUrl();if(!url){notify({state:'not_configured'});return false}if(!events.length){notify({state:'idle'});return true}const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);notify({state:'sending'});try{const response=await fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({schemaVersion:'2.0',events}),signal:controller.signal,keepalive:true});removePending(events.map(e=>e.eventId));const verified=response.type!=='opaque';notify({state:verified?'delivered':'sent_unverified',delivered:deliveryStatus.delivered+events.length,lastError:verified?'':'Browser could not verify Apps Script acknowledgement'});return true}catch(e){console.warn('[BotPrint] delivery failed; events retained locally',e.message);notify({state:'failed',failed:deliveryStatus.failed+events.length,lastError:e.message});return false}finally{clearTimeout(timer)}}
export async function flushPending(){const p=getPendingEvents();notify({pending:p.length});if(p.length)return postBatch(p.slice(0,100));notify({state:'idle'});return true}
export async function sendEvent(event){saveEvent(event);queue(event);return flushPending()}
export async function sendBatch(events){events.forEach(e=>{saveEvent(e);queue(e)});return flushPending()}
export function exportCsv(events){const cols=['eventId','sessionId','userType','botType','sessionSource','botId','coordinationGroupId','runId','schemaVersion','eventType','timestamp','receivedAt','eventSequenceNumber','elapsedMs','idleMs','page','previousPage','pageDwellTimeMs','navigationType','x','y','dx','dy','speed','acceleration','clickIntervalMs','clickCount','scrollDelta','scrollSpeed','scrollCount','interKeyIntervalMs','typingCount','keyCategory','fieldType','navigationCount','sessionDurationMs','totalMouseSamples','totalClicks','totalScrolls','totalTypingEvents','totalNavigations','value','detail'];const esc=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s};return [cols.join(','),...events.map(e=>cols.map(c=>esc(e[c])).join(','))].join('\n')}
