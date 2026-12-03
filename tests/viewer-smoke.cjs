'use strict';
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{server}=require('../serve.cjs'),S=require('../snapshot.js');
const pass='Fictional snapshot passphrase 2468';
async function main(){
 const file=path.resolve(process.argv[2]||'demo.hfsnapshot'), envelope=await fs.readFile(file,'utf8'),payload=await S.decrypt(envelope,pass);
 assert.equal(payload.cycles[0].applicants[0].name,'Synthetic Applicant');
 const app=server();await new Promise(r=>app.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.address().port+'/';
 try{
 for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
  const browser=await engine.launch({headless:true});try{
   const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});const page=await context.newPage();page.setDefaultTimeout(20000);
   const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(url))external.push(r.url());});
   await page.goto(url);await page.getByText('Offline app ready',{exact:false}).waitFor();await context.setOffline(true);await page.reload();await page.getByText('Offline app ready',{exact:false}).waitFor();
   const fileInput=page.locator('#snapshotFile'),btn=page.locator('#unlockBtn'),password=page.locator('#snapshotPassword');
   await fileInput.setInputFiles(file);await page.waitForFunction(()=>!document.getElementById('unlockBtn').disabled);
   await password.fill('wrong fictional passphrase');await btn.click();await page.getByText('Unable to unlock snapshot.',{exact:false}).waitFor();assert.equal(await page.locator('#workspace').isVisible(),false);
   const tampered=JSON.parse(envelope);tampered.ciphertext=(tampered.ciphertext[0]==='A'?'B':'A')+tampered.ciphertext.slice(1);
   await fileInput.setInputFiles({name:'tampered.hfsnapshot',mimeType:'application/octet-stream',buffer:Buffer.from(JSON.stringify(tampered))});await password.fill(pass);await btn.click();await page.getByText('Unable to unlock snapshot.',{exact:false}).waitFor();
   await fileInput.setInputFiles(file);await password.fill(pass);await btn.click();await page.locator('#workspace').waitFor();
   assert.equal(await page.locator('.cycle').count(),payload.cycles.length);assert.doesNotMatch(await page.locator('body').innerText(),/SECRET|fictional@example.invalid/);
   await page.locator('.cycle').first().click();await page.locator('.applicant').filter({hasText:'Synthetic Applicant'}).waitFor();await page.locator('#search').fill('no matching person');await page.getByText('No matching applicants.').waitFor();await page.locator('#search').fill('Synthetic');await page.locator('#statusFilter').selectOption(payload.cycles[0].applicants[0].status);
   await page.locator('.applicant').filter({hasText:'Synthetic Applicant'}).click();assert.equal(await page.locator('#detailView h2').innerText(),'Synthetic Applicant');assert.equal(await page.locator('.stage').count(),payload.cycles[0].applicants[0].stages.length);
   assert.equal(await page.locator('#detailView input,#detailView textarea,#detailView select').count(),0);assert.equal(await page.locator('.task-state.done').count(),payload.cycles[0].applicants[0].stages.flatMap(s=>s.tasks).filter(t=>t.status==='done').length);
   assert.ok(await page.evaluate(async()=>{const list=await caches.keys();if(localStorage.length||sessionStorage.length||!list.length)return false;for(const k of list){const c=await caches.open(k);for(const r of await c.keys())if(!/\/(?:|index\.html|style\.css|viewer\.js|snapshot\.js|manifest\.webmanifest|icon\.svg|icon-(?:180|192|512)\.png)$/.test(new URL(r.url).pathname))return false;}return true;}));
   await page.locator('#lockBtn').click();assert.equal(await page.locator('#workspace').isVisible(),false);assert.doesNotMatch(await page.locator('body').textContent(),/Synthetic Applicant|R-TEST-001/);await password.fill(pass);await btn.click();await page.locator('#workspace').waitFor();
   await page.reload();await page.locator('#importPanel').waitFor();assert.equal(await page.locator('#workspace').isVisible(),false);assert.equal(await fileInput.inputValue(),'');assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
   console.log('PASS '+name+': actual encrypted export, offline reload, wrong passphrase, tamper rejection, search, read-only stages/tasks, lock, non-persistence and no external requests');
  }finally{await browser.close();}
 }
 }finally{await new Promise(r=>app.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
