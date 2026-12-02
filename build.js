import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
const files=['public/deck.js','public/rules.js','public/learn.js','game.js','referee.js','solo.js','hints.js','api.js'];
let worker='';
for (const file of files) worker+=(await readFile(file,'utf8')).replace(/^import .+?;\s*$/gm,'').replace(/^export /gm,'')+'\n';
worker+=`
export default {
  async fetch(request,env,ctx) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const nvidia={key:env.NVIDIA_API_KEY,endpoint:env.NVIDIA_NIM_ENDPOINT,model:env.NVIDIA_NIM_MODEL};
    return api(request,env.DB,nvidia,{waitUntil:task=>ctx.waitUntil(task)});
  }
};
`;
await mkdir('dist/server',{recursive:true});await writeFile('dist/server/index.js',worker);
await cp('public','dist/client',{recursive:true});
