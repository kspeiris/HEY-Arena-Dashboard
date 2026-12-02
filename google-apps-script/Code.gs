/** HEY Arena read-only bridge. Configure Script Properties before deploying. */
const TABS = {master:'Consolidated Leads',campaign:'New Campaign Calls'};
const FIELDS = new Set(['communicator','current stage','contact number','wa contact','2. contact number (whatsapp enabled) :','brand name','vendor/brand name','3. brand name :','vendor name','1. contact person name :','cuisine / business type','segment','cuisine/ food variant','1. cuisine type :','lead source','call status','lead stage','meeting outcome','interest level','attempts','call date','called date','follow-up date','next follow-up date','next step','latest update','meeting date & time','meeting date','meeting time','follow-up 1 date','follow-up 2 date']);
function json_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { return json_({ok:false,error:'POST_REQUIRED'}); }
function matches_(a,b) {
  if(typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i)^b.charCodeAt(i); return diff===0;
}
// Equivalent to Sheets API unformatted serial dates, preserving spreadsheet wall time.
function cell_(value,tz) {
  if(!(value instanceof Date)) return value;
  const p=Utilities.formatDate(value,tz,'yyyy-MM-dd HH:mm:ss.SSS').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})\.(\d{3})$/);
  if(!p) return '';
  return Date.UTC(+p[1],+p[2]-1,+p[3],+p[4],+p[5],+p[6],+p[7])/86400000+25569;
}
function communicatorOptions_(sheet, headerIndex) {
  const out = [], seen = {};
  const add = value => { const s=String(value == null ? '' : value).trim(); if(s && !seen[s.toLowerCase()]) { seen[s.toLowerCase()]=true; out.push(s); } };
  const rules = sheet.getRange(1, headerIndex + 1, Math.max(1, sheet.getLastRow()), 1).getDataValidations();
  rules.forEach(row => row.forEach(rule => {
    if(!rule) return;
    const criteria = rule.getCriteriaType(), args = rule.getCriteriaValues() || [];
    if(String(criteria) === 'VALUE_IN_LIST' && args[0]) args[0].forEach(add);
    if(String(criteria) === 'VALUE_IN_RANGE' && args[0]) args[0].getDisplayValues().forEach(r => r.forEach(add));
  }));
  return out;
}
function doPost(e) {
  try {
    const props=PropertiesService.getScriptProperties();
    const secret=props.getProperty('GOOGLE_APPS_SCRIPT_SECRET')||'';
    if(secret.length<32) return json_({ok:false,error:'NOT_CONFIGURED'});
    let req; try { req=JSON.parse(e && e.postData && e.postData.contents || '{}'); } catch (_) {return json_({ok:false,error:'INVALID_REQUEST'});}
    if(!req || !matches_(req.secret,secret)) return json_({ok:false,error:'UNAUTHORIZED'});
    const id=props.getProperty('SPREADSHEET_ID')||'';
    if(!/^[\w-]{15,}$/.test(id)) return json_({ok:false,error:'NOT_CONFIGURED'});
    const overrides=JSON.parse(props.getProperty('SHEET_TABS_JSON')||'{}');
    const book=SpreadsheetApp.openById(id), tz=book.getSpreadsheetTimeZone(), sheets=book.getSheets(), tabs={}, communicators=[], metadata={validationAvailable:true};
    for(const k of Object.keys(TABS)) {
      const name=typeof overrides[k]==='string'?overrides[k]:TABS[k];
      const sheet=sheets.find(s=>s.getName()===name)||sheets.find(s=>s.getName().trim()===name.trim());
      if(!sheet) continue;
      const nr=sheet.getLastRow(), nc=sheet.getLastColumn();
      if(!nr||!nc) {tabs[k]=[]; continue;}
      
      const grid=sheet.getRange(1,1,nr,nc).getValues();
      const communicatorIndex=grid[0].findIndex(h=>String(h).trim().toLowerCase()==='communicator');
      if(communicatorIndex>=0) { try { communicatorOptions_(sheet, communicatorIndex).forEach(v=>{if(communicators.indexOf(v)<0)communicators.push(v);}); } catch (_) { metadata.validationAvailable=false; } }
      const indexes=grid[0].map((h,i)=>FIELDS.has(String(h).trim().toLowerCase().replace(/\s+/g,' '))?i:-1).filter(i=>i>=0);
      // Preserve source row numbers, but omit unused fields such as detailed KYC answers.
      tabs[k]=grid.map(row=>indexes.map(i=>cell_(row[i],tz)));
    }
    if(!Object.prototype.hasOwnProperty.call(tabs,'master')||!Object.prototype.hasOwnProperty.call(tabs,'campaign')) return json_({ok:false,error:'MASTER_TAB_MISSING'});
    if(!communicators.length) { metadata.fallback=true; Object.keys(tabs).forEach(k=>{const rows=tabs[k]; if(rows.length){const i=rows[0].findIndex(h=>String(h).trim().toLowerCase()==='communicator'); if(i>=0)rows.slice(1).forEach(r=>{const v=String(r[i]||'').trim();if(v&&communicators.indexOf(v)<0)communicators.push(v);});}}); }
    return json_({ok:true,version:2,tabs,communicators,metadata});
  } catch (_) { return json_({ok:false,error:'SHEET_READ_FAILED'}); }
}
// Run once from the editor to authorize spreadsheet access. No data or secrets are logged.
function verifySetup() {
  const p=PropertiesService.getScriptProperties();
  if((p.getProperty('GOOGLE_APPS_SCRIPT_SECRET')||'').length<32) throw new Error('Configure GOOGLE_APPS_SCRIPT_SECRET first');
  const id=p.getProperty('SPREADSHEET_ID');
  if(!id) throw new Error('Configure SPREADSHEET_ID first');
  const book=SpreadsheetApp.openById(id);
  const overrides=JSON.parse(p.getProperty('SHEET_TABS_JSON')||'{}');
  for(const k of Object.keys(TABS)){const name=overrides[k]||TABS[k];const sheet=book.getSheets().find(s=>s.getName().trim()===name.trim());if(!sheet)throw new Error('Missing required tab: '+name);const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0];if(!headers.some(h=>String(h).trim().toLowerCase()==='communicator'))throw new Error('Missing Communicator column in '+name);}
  console.log('Spreadsheet access verified. Both required tabs and Communicator columns found.');
}
