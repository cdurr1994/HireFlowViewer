/* Local development/test only. For iPhone install, serve these static assets from approved HTTPS. */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const FILES=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/viewer.js','viewer.js'],['/snapshot.js','snapshot.js'],['/manifest.webmanifest','manifest.webmanifest'],['/sw.js','sw.js'],['/icon.svg','icon.svg'],...['180','192','512'].map(n=>['/icon-'+n+'.png','icon-'+n+'.png'])]);
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
function server(){return http.createServer((q,r)=>{const file=FILES.get(q.url);if(q.method!=='GET'||!file){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':MIME[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(file==='index.html'?{'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'"}:{})});fs.createReadStream(path.join(__dirname,file)).pipe(r);});}
if(require.main===module)server().listen(8766,'127.0.0.1',()=>console.log('HireFlow Viewer: http://localhost:8766'));
module.exports={server};
