/* Local-only read-only viewer. Never stores or sends imported records. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id), S=window.HireFlowSnapshot;
 const titles={active:'In process',complete:'Workflow complete',hired:'Hired',notselected:'Not selected',withdrawn:'Withdrawn',disqualified:'Disqualified',other:'Other disposition'};
 let encrypted=null,payload=null,selection=null,unlockGeneration=0,idleTimer=null,busy=false;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const append=(root,...children)=>{root.append(...children);return root;};
 const empty=text=>make('div','empty',text);
 const title=c=>c.position+(c.requisition?' · '+c.requisition:'');
 const labels=a=>a.stages[a.currentStage]?.title||'All stages complete';
 const progress=a=>{const tasks=a.stages.flatMap(s=>s.tasks);return {done:tasks.filter(t=>t.status!=='pending').length,total:tasks.length};};
 const stats=(list)=>{const counts=[['Applicants',list.length],['In process',list.filter(a=>a.status==='active').length],['Hired',list.filter(a=>a.status==='hired').length]];$('stats').replaceChildren(...counts.map(([label,n])=>append(make('div','stat'),make('b','',String(n)),make('span','',label))));};
 const setError=msg=>{$('importError').hidden=!msg;$('importError').textContent=msg||'';};
 function resetIdle(){clearTimeout(idleTimer);if(payload)idleTimer=setTimeout(()=>lock('Locked after inactivity.'),300000);}
 function lock(reason='Snapshot locked. Re-enter the passphrase to view it.'){
  ++unlockGeneration;payload=null;selection=null;busy=false;clearTimeout(idleTimer);$('snapshotPassword').value='';$('search').value='';$('statusFilter').value='all';
  for(const id of ['cyclesList','applicantsList','stats','applicantDetail','generatedAt','freshness','nameMode','cycleTitle'])$(id).replaceChildren();
  $('workspace').hidden=true;$('importPanel').hidden=false;$('unlockBtn').disabled=!encrypted;$('unlockBtn').textContent='Unlock snapshot';setError(reason);
 }
 $('snapshotFile').addEventListener('change',async()=>{
  ++unlockGeneration;const generation=unlockGeneration, f=$('snapshotFile').files?.[0];encrypted=null;busy=false;$('unlockBtn').disabled=true;$('unlockBtn').textContent='Unlock snapshot';$('snapshotPassword').value='';setError('');
  if(!f)return;
  if(f.size>S.MAX_FILE_BYTES){setError('Snapshot file exceeds the safe size limit.');return;}
  try{const content=await f.text();if(generation!==unlockGeneration)return;S.parseEnvelope(content);encrypted=content;$('unlockBtn').disabled=false;}
  catch{if(generation===unlockGeneration)setError('Choose a valid encrypted HireFlow snapshot.');}
 });
 async function unlock(){
  if(busy)return;if(!encrypted){setError('Choose a valid snapshot file first.');return;}
  const p=$('snapshotPassword').value;if(p.length<14||p.length>128){setError('Enter the snapshot passphrase (14–128 characters).');return;}
  const mine=++unlockGeneration;busy=true;$('unlockBtn').disabled=true;$('snapshotPassword').value='';setError('');$('unlockBtn').textContent='Unlocking…';
  try{
   const result=await S.decrypt(encrypted,p);if(mine!==unlockGeneration)return;
   payload=result;selection=null;$('importPanel').hidden=true;$('workspace').hidden=false;
   $('generatedAt').textContent=new Date(payload.generatedAt).toLocaleString();
   const age=Date.now()-Date.parse(payload.generatedAt);$('freshness').textContent=age>86400000?'Older than 24 hours · Request an updated snapshot':age< -60000?'Snapshot timestamp is in the future · Verify device time':'Imported snapshot · Not live data';
   $('nameMode').textContent=payload.namesIncluded?'Names included · Restricted information':'Names omitted · Numbered applicants';
   showCycles();resetIdle();
  }catch(err){if(mine===unlockGeneration)setError(String(err.message||err));}
  finally{if(mine===unlockGeneration){busy=false;$('unlockBtn').disabled=!encrypted;$('unlockBtn').textContent='Unlock snapshot';}}
 }
 function view(id){for(const name of ['cyclesView','applicantsView','detailView'])$(name).hidden=name!==id;$('cyclesTab').setAttribute('aria-pressed',String(id==='cyclesView'));$('applicantsTab').setAttribute('aria-pressed',String(id!=='cyclesView'));window.scrollTo(0,0);}
 function showCycles(){
  if(!payload)return;selection=null;view('cyclesView');stats(payload.cycles.flatMap(c=>c.applicants));$('cyclesList').replaceChildren();
  payload.cycles.forEach((c,i)=>{const button=make('button','cycle');button.type='button';button.dataset.cycle=String(i);const swatch=make('span','swatch'),label=append(make('div','left'),make('strong','',c.position),make('small','',c.requisition||'Requisition not assigned'),make('small','',c.applicants.length+' applicants · '+c.applicants.filter(a=>a.status==='active').length+' in process'));append(button,swatch,label,make('span','arrow','›'));button.onclick=()=>showApplicants(i,true);$('cyclesList').append(button);});
  if(!payload.cycles.length)$('cyclesList').append(empty('No active requisitions in this snapshot.'));
 }
 function showApplicants(index=null,reset=false){
  if(!payload)return;selection=index;view('applicantsView');
  if(reset){$('search').value='';$('statusFilter').value='all';}
  const c=Number.isInteger(index)?payload.cycles[index]:null;
  $('cycleTitle').textContent=c?title(c):'All applicants';
  stats(c?c.applicants:payload.cycles.flatMap(c=>c.applicants));renderApplicants();
 }
 function renderApplicants(){
  if(!payload||$('applicantsView').hidden)return;
  const query=$('search').value.trim().toLowerCase(),filter=$('statusFilter').value;
  $('applicantsList').replaceChildren();let shown=0;
  payload.cycles.forEach((c,i)=>{
   if(selection!==null&&selection!==i)return;
   c.applicants.forEach((a,j)=>{
    if(filter!=='all'&&a.status!==filter)return;
    if(query&&![a.name,c.position,c.requisition,labels(a),titles[a.status]].join(' ').toLowerCase().includes(query))return;
    const button=make('button','applicant');button.type='button';button.dataset.applicant=i+':'+j;
    const label=append(make('div','left'),make('strong','',a.name),make('small','',title(c)),make('span','status-chip '+a.status,titles[a.status]));
    const stage=make('span','stage-label'),color=make('span','color');color.style.backgroundColor=a.stages[a.currentStage]?.color||'#83C9A0';append(stage,color,make('span','',labels(a)));label.append(stage);append(button,label,make('span','arrow','›'));button.onclick=()=>showDetail(i,j);$('applicantsList').append(button);shown++;
   });
  });
  if(!shown)$('applicantsList').append(empty('No matching applicants.'));
 }
 function showDetail(i,j){
  if(!payload)return;const c=payload.cycles[i],a=c.applicants[j],{done,total}=progress(a);
  view('detailView');
  const header=append(make('div','detailhead'),make('div','overline',title(c)),make('h2','',a.name),make('span','status-chip '+a.status,titles[a.status]),make('p','',a.currentStage+' of '+a.stages.length+' stages complete · '+done+' of '+total+' sub-steps satisfied'));
  const bar=make('div','progress'),fill=make('div','fill');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Checklist progress');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');const pct=total?Math.round(done/total*100):100;bar.setAttribute('aria-valuenow',String(pct));fill.style.width=pct+'%';bar.append(fill);header.append(bar);
  const stack=make('div','stack');
  a.stages.forEach((s,k)=>{
   const stage=make('details','stage');stage.open=k===a.currentStage;const summary=make('summary',''),dot=make('span','stage-dot');dot.style.backgroundColor=s.color;
   const caption=make('span','stage-name',s.title);caption.append(make('small','stage-caption',k<a.currentStage?'Completed stage':k===a.currentStage?'Current stage':'Upcoming stage'));append(summary,dot,caption);
   const tasks=make('div','task-list');
   s.tasks.forEach(t=>append(tasks,append(make('div','task'),make('span','',t.label),make('span','task-state '+t.status,t.status==='done'?'✓ Complete':t.status==='na'?'N/A':'Pending'))));
   append(stage,summary,tasks);stack.append(stage);
  });
  $('applicantDetail').replaceChildren(header,stack);
 }
 $('unlockBtn').onclick=unlock;$('snapshotPassword').addEventListener('keydown',e=>{if(e.key==='Enter')unlock();});
 $('lockBtn').onclick=()=>lock();$('cyclesTab').onclick=showCycles;$('applicantsTab').onclick=()=>showApplicants(null,true);$('backCycles').onclick=showCycles;$('backApplicants').onclick=()=>showApplicants(selection);$('search').oninput=renderApplicants;$('statusFilter').onchange=renderApplicants;
 for(const name of ['pointerdown','keydown','touchstart'])document.addEventListener(name,resetIdle,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(payload||busy))lock('Locked when the app went to the background.');});
 window.addEventListener('pagehide',()=>{if(payload||busy)lock();});
 const offlineReady=()=>{$('offlineDot').classList.add('ready');$('offlineStatus').textContent='Offline app ready · Local processing';};
 if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(async()=>{await navigator.serviceWorker.ready;if(navigator.serviceWorker.controller)offlineReady();else navigator.serviceWorker.addEventListener('controllerchange',offlineReady,{once:true});}).catch(()=>{$('offlineStatus').textContent='Offline installation unavailable · Use approved HTTPS hosting';});
 }else $('offlineStatus').textContent='Offline installation unavailable · Use approved HTTPS hosting';
})();
