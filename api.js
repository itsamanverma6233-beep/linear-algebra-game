import {giveHint} from './hints.js';
import {startSolo,soloStep} from './solo.js';
import {judge} from './referee.js';
import {finishReview,createRoom,joinRoom,act,view,requireThat} from './game.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function api(request,db,secret) {
  const url=new URL(request.url);
  const token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if (!/^[0-9a-f]{48}$/.test(token||'')) return json({error:'Open the room again to reconnect.'},401);
  const code=url.pathname.split('/')[2]||'';
  if (!/^[A-Z2-9]{6}$/.test(code)) return json({error:'Enter a six-character room code.'},400);
  const now=Date.now(),expires=now+7*24*3600000;
  const read=()=>db.prepare('SELECT * FROM rooms WHERE code = ? AND expires > ?').bind(code,now).first();
  try {
    let row=await read();
    if (request.method==='GET') {
      if (!row) return json({error:'This room has closed or the code is incorrect.'},404);
      const s=JSON.parse(row.data),me=s.players.findIndex(p=>p.token===token);
      if (me<0) return json({error:'Join this table to see the game.'},403);
      if (url.searchParams.get('since')===String(row.revision)) return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
      return json({state:view(s,me),revision:row.revision});
    }
    if (request.method!=='POST') return json({error:'Use a supported table action.'},405);
    const body=await request.text();requireThat(body.length<6000,'Message too long.');
    const a=JSON.parse(body);
    if (a.type==='create') {
      await db.prepare('DELETE FROM rooms WHERE expires < ?').bind(now).run();
      if (!row) {
        const s=createRoom(code,a.name,token);
        if(a.solo===true)startSolo(s,a.difficulty);
        const result=await db.prepare('INSERT OR IGNORE INTO rooms (code,revision,data,expires) VALUES (?,1,?,?)').bind(code,JSON.stringify(s),expires).run();
        if (result.meta.changes) return json({state:view(s,0),revision:1});
        row=await read();
      }
      const s=JSON.parse(row.data);
      if(s.players[0].token===token) return json({state:view(s,0),revision:row.revision});
      return json({error:'Room code already in use. Create a table again.'},409);
    }
    if (!row) return json({error:'Room not found. Check the code with the host.'},404);
    const s=JSON.parse(row.data);
    if (a.type==='join') joinRoom(s,a.name,token);
    const me=s.players.findIndex(p=>p.token===token);
    if (me<0) return json({error:'Join this table first.'},403);
    if (a.type!=='join') {
      if (a.revision!==row.revision) return json({error:'The table changed. Review the latest move and try again.'},409);
      if(a.type==='hint'){await giveHint(s,me,secret);
      }else if(s.solo){
        requireThat(me===0,'Only the learner can play this match.');
        await soloStep(s,a,secret);
      }else if(a.type==='referee'){
        const ruling=await judge(s,me,secret);
        s.pending.ruling=ruling;s.log.push('Groq referee · '+ruling.verdict+' · '+ruling.reason);
        if(ruling.verdict==='verified')finishReview(s,s.pending.links);
        else if(ruling.verdict==='incorrect')finishReview(s,[]);
      }else {
        act(s,me,a);
        if(s.phase==='review'&&s.pending.stage==='dispute'&&!s.pending.ruling){
          try{
            const ruling=await judge(s,s.pending.challenge?.by??s.turn,secret);
            s.pending.ruling=ruling;s.log.push('AI decision · '+ruling.verdict+' · '+ruling.reason);
            if(ruling.verdict!=='unresolved')finishReview(s,ruling.verdict==='verified'?s.pending.links:[]);
          }catch{ s.pending.aiError='AI review unavailable. Retry the referee or save this appeal.';s.log.push(s.pending.aiError);}
        }
      }
    }
    const result=await db.prepare('UPDATE rooms SET data = ?, revision = revision+1, expires = ? WHERE code = ? AND revision = ?').bind(JSON.stringify(s),expires,code,row.revision).run();
    if (!result.meta.changes) return json({error:'Another player updated the table. Please try again.'},409);
    return json({state:view(s,me),revision:row.revision+1});
  } catch(e) {
    if(e instanceof SyntaxError) return json({error:'Invalid request.'},400);
    if (e.name==='RuleError') return json({error:e.message},400);
    console.error('Table request failed',e.message);return json({error:'The table service is unavailable. Please try again.'},503);
  }
}
