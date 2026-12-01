import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
const files=['public/deck.js','public/rules.js','public/learn.js','game.js','referee.js','solo.js','hints.js','api.js'];
let worker='';
for (const file of files) worker+=(await readFile(file,'utf8')).replace(/^import .+?;\s*$/gm,'').replace(/^export /gm,'')+'\n';
worker+='export default {async fetch(request,env,ctx){const path=new URL(request.url).pathname;if(path.startsWith("/api/"))return api(request,env.DB,env.GROQ_API_KEY,{waitUntil:task=>ctx.waitUntil(task)});return env.ASSETS.fetch(request);}};\n';
await mkdir('dist/server',{recursive:true});await writeFile('dist/server/index.js',worker);
await cp('public','dist/client',{recursive:true});
