import {TAB_NAMES} from './model.mjs';
export function appsScriptUrl(input){
  const url=new URL((input||'').trim());
  if(url.origin!=='https://script.google.com'||url.username||url.password||url.search||url.hash||!/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname)) throw new Error('Set GOOGLE_APPS_SCRIPT_URL to the deployed /exec web app URL');
  return url.href;
}
export async function getTabs({env=process.env,fetcher=fetch}={}){
  const url=appsScriptUrl(env.GOOGLE_APPS_SCRIPT_URL), secret=env.GOOGLE_APPS_SCRIPT_SECRET||'';
  if(secret.length<32) throw new Error('GOOGLE_APPS_SCRIPT_SECRET must contain at least 32 characters');
  const signal=AbortSignal.timeout(24000);
  let res=await fetcher(url,{method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:JSON.stringify({secret}),redirect:'manual',signal});
  // ContentService sends a one-time result URL. Never forward the secret to a redirect.
  if([301,302,303].includes(res.status)){
    const location=res.headers.get('location');
    const dest=new URL(location||'invalid',url);
    if(dest.origin!=='https://script.googleusercontent.com'||dest.username||dest.password) throw new Error('Unexpected Apps Script redirect; check web app access settings');
    res=await fetcher(dest.href,{method:'GET',redirect:'error',signal});
  }
  if(!res.ok) throw new Error('Apps Script HTTP error: '+res.status);
  let payload;try{payload=await res.json();}catch{throw new Error('Apps Script did not return JSON; check deployment and access settings');}
  if(payload?.ok!==true||![1,2].includes(payload.version)) {
    const known=['POST_REQUIRED','NOT_CONFIGURED','INVALID_REQUEST','UNAUTHORIZED','MASTER_TAB_MISSING','SHEET_READ_FAILED'];
    throw new Error('Apps Script rejected request: '+(known.includes(payload?.error)?payload.error:'INVALID_RESPONSE'));
  }
  const tabs={};
  for(const k of Object.keys(TAB_NAMES)){
    if(!Object.hasOwn(payload.tabs||{},k))continue;
    const matrix=payload.tabs[k];
    if(!Array.isArray(matrix)||!matrix.every(r=>Array.isArray(r)&&r.every(v=>v===null||['string','number','boolean'].includes(typeof v))))throw new Error('Invalid tab matrix: '+k);
    tabs[k]=matrix;
  }
  if(!tabs.master||!tabs.campaign)throw new Error('Both Consolidated Leads and New Campaign Calls are required');
  tabs.communicators=Array.isArray(payload.communicators)?payload.communicators.filter(v=>typeof v==='string'&&v.trim()):[];
  tabs.communicatorMetadata=payload.metadata||{validationAvailable:false,fallback:true};
  return tabs;
}
