/* HireFlow snapshot format 1. Shared byte-for-byte with Viewer 0.1. No network or storage. */
(function (root) {
  'use strict';
  const FORMAT = 'HireFlow-Snapshot', VERSION = 1, ITERATIONS = 600000;
  const MAX_PLAIN_BYTES = 14500000, MAX_FILE_BYTES = 20000000;
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal:true});
  const AAD = enc.encode('HireFlow-Snapshot|1|PBKDF2-SHA256|600000|AES-256-GCM');
  const statuses = new Set(['active','complete','hired','notselected','withdrawn','disqualified','other']);
  const taskStatuses = new Set(['pending','done','na']);
  const colors = ['#8B3138','#5264A6','#187F7C','#B17A24','#8350A6','#397A53','#B45470','#5A7286'];
  const standard = {scheduling:'#B17A24',background:'#5264A6',oralboard:'#8350A6'};
  const color = (s,i) => /^#[0-9a-fA-F]{6}$/.test(s?.color||'') ? s.color.toUpperCase() : (Object.hasOwn(standard,s?.id) ? standard[s.id] : colors[i%colors.length]);
  const own = (obj,keys) => !!obj && typeof obj==='object' && !Array.isArray(obj) && Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));
  const clean = (v,n,backup='') => typeof v==='string' ? v.trim().slice(0,n)||backup : backup;
  const str = (v,n,min=0) => typeof v==='string'&&v.length>=min&&v.length<=n;
  const fail = message => {throw Error(message);};
  function validate(payload) {
    if(!own(payload,['schema','version','generatedAt','namesIncluded','cycles'])||payload.schema!==FORMAT||payload.version!==VERSION||typeof payload.namesIncluded!=='boolean'||!str(payload.generatedAt,24,24)||!Number.isFinite(Date.parse(payload.generatedAt))||new Date(payload.generatedAt).toISOString()!==payload.generatedAt||!Array.isArray(payload.cycles)||payload.cycles.length>2000)fail('Unsupported or malformed snapshot.');
    let count=0;
    for(const c of payload.cycles){
      if(!own(c,['position','requisition','applicants'])||!str(c.position,90,1)||!str(c.requisition,32)||!Array.isArray(c.applicants)||(count+=c.applicants.length)>20000)fail('Invalid requisition in snapshot.');
      for(const a of c.applicants){
        if(!own(a,['name','status','currentStage','stages'])||!str(a.name,100,1)||!statuses.has(a.status)||!Array.isArray(a.stages)||a.stages.length>80||!Number.isInteger(a.currentStage)||a.currentStage<0||a.currentStage>a.stages.length)fail('Invalid applicant in snapshot.');
        for(const s of a.stages){
          if(!own(s,['title','color','tasks'])||!str(s.title,110,1)||!/^#[0-9A-F]{6}$/.test(s.color)||!Array.isArray(s.tasks)||s.tasks.length>100)fail('Invalid stage in snapshot.');
          for(const t of s.tasks)if(!own(t,['label','status'])||!str(t.label,150,1)||!taskStatuses.has(t.status))fail('Invalid sub-step in snapshot.');
        }
      }
    }
    return payload;
  }
  function project(raw,{includeNames=false,generatedAt=new Date().toISOString()}={}){
    if(!raw||!Array.isArray(raw.positions)||!Array.isArray(raw.roles)||!Array.isArray(raw.candidates))fail('A saved HireFlow database is required.');
    const active=raw.positions.filter(c=>c&&!c.archivedAt);
    const roles=new Map(raw.roles.map(r=>[r.id,r.name]));
    const byCycle=new Map(active.map(c=>[c.id,[]])), cycles=new Map(active.map(c=>[c.id,c]));
    let sequence=0;
    for(const a of raw.candidates){
      if(!byCycle.has(a?.positionId))continue;
      const cycle=cycles.get(a.positionId), template=raw.positionWorkflows?.[cycle.roleId]||raw.defaultStages||[];
      const stages=(Array.isArray(a.workflow)?a.workflow:[]).map((s,i)=>{
        const tmpl=Array.isArray(template)&&!a.customStages?.includes(s.id)?template.find(t=>t.id===s.id):null;
        return {title:clean(s.title,110,'Untitled stage'),color:color(tmpl&&/^#[0-9a-fA-F]{6}$/.test(tmpl.color)?tmpl:s,i),tasks:(Array.isArray(s.tasks)?s.tasks:[]).map(t=>({label:clean(t.label,150,'Untitled step'),status:t.na===true?'na':t.done===true?'done':'pending'}))};
      });
      const currentStage=Math.max(0,Math.min(stages.length,Number.isInteger(a.stageIndex)?a.stageIndex:0));
      const status=a.finalOutcome==='withdrawn'?'withdrawn':a.dq&&a.dq!=='active'?'disqualified':statuses.has(a.finalOutcome)&&a.finalOutcome!=='active'&&a.finalOutcome!=='complete'?a.finalOutcome:currentStage===stages.length?'complete':'active';
      byCycle.get(a.positionId).push({name:includeNames?clean(a.name,100,'Unnamed applicant'):'Applicant '+String(++sequence).padStart(3,'0'),status,currentStage,stages});
    }
    return validate({schema:FORMAT,version:VERSION,generatedAt,namesIncluded:!!includeNames,cycles:active.map(c=>({position:clean(roles.get(c.roleId),90,'Unknown position'),requisition:clean(c.requisition,32),applicants:byCycle.get(c.id)}))});
  }
  function checkPassword(password){if(typeof password!=='string'||password.length<14||password.length>128)fail('Use a snapshot passphrase of 14–128 characters.');}
  function bytesTo64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
  function from64(s){if(typeof s!=='string'||!s.length||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))fail('Malformed encrypted snapshot.');const bin=atob(s);return Uint8Array.from(bin,ch=>ch.charCodeAt(0));}
  async function key(password,salt){
    checkPassword(password);
    if(!root.crypto?.subtle)fail('Secure cryptography unavailable. Open HireFlow in its desktop app or the viewer at an approved HTTPS address.');
    const bytes=enc.encode(password);
    try{const material=await root.crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);return await root.crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}finally{bytes.fill(0);}
  }
  async function encrypt(payload,password){
    validate(payload);checkPassword(password);
    const plain=enc.encode(JSON.stringify(payload));
    if(plain.length>MAX_PLAIN_BYTES){plain.fill(0);fail('Snapshot exceeds safe size limit.');}
    const salt=root.crypto.getRandomValues(new Uint8Array(16)),iv=root.crypto.getRandomValues(new Uint8Array(12));
    try{
      const secret=await key(password,salt);
      const cipher=new Uint8Array(await root.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:AAD,tagLength:128},secret,plain));
      return JSON.stringify({format:FORMAT,version:VERSION,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt:bytesTo64(salt),iv:bytesTo64(iv),ciphertext:bytesTo64(cipher)});
    }finally{plain.fill(0);}
  }
  function parseEnvelope(raw){
    if(typeof raw!=='string'||raw.length>MAX_FILE_BYTES)fail('Snapshot file is too large or invalid.');
    let e;try{e=JSON.parse(raw);}catch{fail('Not a HireFlow encrypted snapshot.');}
    if(!own(e,['format','version','kdf','iterations','cipher','salt','iv','ciphertext'])||e.format!==FORMAT||e.version!==VERSION||e.kdf!=='PBKDF2-SHA256'||e.iterations!==ITERATIONS||e.cipher!=='AES-256-GCM')fail('Unsupported encrypted snapshot format.');
    const salt=from64(e.salt),iv=from64(e.iv),ciphertext=from64(e.ciphertext);
    if(salt.length!==16||iv.length!==12||ciphertext.length<16||ciphertext.length>MAX_PLAIN_BYTES+16)fail('Malformed encrypted snapshot.');
    return {salt,iv,ciphertext};
  }
  async function decrypt(raw,password){
    const {salt,iv,ciphertext}=parseEnvelope(raw);
    const secret=await key(password,salt);let bytes;
    try{bytes=new Uint8Array(await root.crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:AAD,tagLength:128},secret,ciphertext));}
    catch{fail('Unable to unlock snapshot. Check the passphrase or use an intact file.');}
    try{return validate(JSON.parse(dec.decode(bytes)));}catch{fail('Decrypted snapshot has an unsupported or invalid structure.');}finally{bytes.fill(0);}
  }
  const api=Object.freeze({FORMAT,VERSION,MAX_FILE_BYTES,project,validate,encrypt,decrypt,parseEnvelope});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else Object.defineProperty(root,'HireFlowSnapshot',{value:api,writable:false,configurable:false});
})(globalThis);
