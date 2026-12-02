import http from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {api} from './api.js';

const root=new URL('./public/',import.meta.url);
const local=new URL('./.local/',import.meta.url);
await mkdir(local,{recursive:true});
const sqlite=new DatabaseSync(fileURLToPath(new URL('rooms.db',local)));
sqlite.exec((await readFile(new URL('./drizzle/0000_game_rooms.sql',import.meta.url),'utf8')).replace('CREATE TABLE','CREATE TABLE IF NOT EXISTS'));
const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})};}};}};
const mime={pdf:'application/pdf',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',png:'image/png',svg:'image/svg+xml'};
const port=Number(process.env.PORT||4173);
const nvidia={key:process.env.NVIDIA_API_KEY,endpoint:process.env.NVIDIA_NIM_ENDPOINT,model:process.env.NVIDIA_NIM_MODEL};
http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/connection.json') {
      const lan=Object.values(networkInterfaces()).flat().find(n=>n.family==='IPv4'&&!n.internal);
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({origin:lan?'http://'+lan.address+':'+port:null}));return;
    }
    if(url.pathname.startsWith('/api/')) {
      const parts=[];let size=0;
      for await(const part of req) {size+=part.length;if(size>8192){res.writeHead(413).end();return;}parts.push(part);}
      const result=await api(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(parts):undefined}),db,nvidia,{waitUntil:task=>{void task;}});
      res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;
    }
    const path=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.includes('..')) {res.writeHead(404).end();return;}
    const file=await readFile(new URL(path,root));
    res.writeHead(200,{'Content-Type':mime[path.split('.').at(-1)]||'application/octet-stream'}).end(file);
  } catch {res.writeHead(404).end('Page not found');}
}).listen(port,'0.0.0.0',()=>{
  console.log('Local game: http://localhost:'+port);
  for(const address of Object.values(networkInterfaces()).flat()) if(address.family==='IPv4'&&!address.internal) console.log('Players on the same Wi-Fi: http://'+address.address+':'+port);
});
