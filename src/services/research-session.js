export const CONSENT_KEY='botprint-original-consent-v2';
export const COMPLETE_KEY='botprint-original-complete-v2';
export function openResearchSession(){
 if(sessionStorage.getItem(COMPLETE_KEY)==='yes'){
  sessionStorage.removeItem('botprint-session-id');
  sessionStorage.removeItem('botprint-active-session-v2');
  sessionStorage.removeItem(COMPLETE_KEY);
 }
 sessionStorage.setItem(CONSENT_KEY,'yes');
}
export function completeResearchSession(){
 dispatchEvent(new Event('botprint-complete'));
 sessionStorage.setItem(COMPLETE_KEY,'yes');
 sessionStorage.removeItem(CONSENT_KEY);
}
