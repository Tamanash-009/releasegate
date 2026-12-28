import {createServer} from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
const root=await realpath(new URL(process.argv.includes('--dist')?'../dist/':'../',import.meta.url).pathname);
const allowed=new Set(['index.html','app.js','styles.css','manifest.webmanifest','sw.js','lib/checks.mjs','icons/logo.svg','icons/icon-192.png','icons/icon-512.png']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
  try{
    const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
    if(!allowed.has(name)){res.writeHead(404);return res.end('Not found')}
    const f=path.join(root,name);const data=await readFile(f);
    res.writeHead(200,{'Content-Type':types[path.extname(f)],'X-Content-Type-Options':'nosniff'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found')}
});
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('ReleaseGate http://127.0.0.1:'+server.address().port));
