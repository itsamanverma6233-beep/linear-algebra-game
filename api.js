import {DECK} from './public/deck.js';
import {giveHint} from './hints.js';
import {startSolo,soloStep} from './solo.js';
import {assessExplanation,teachConnection,storeLearning} from './referee.js';
import {syncTurnClock,finishReview,createRoom,joinRoom,act,view,requireThat} from './game.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function api(request,db,secret,services={}) {
  const url=new URL(request.url),token=request.headers.get('Authorization')?.replace(/^Bearer /,'');
  if(!/^[0-9a-f]{48}$/.test(token||''))return json({error:'Open the room again to reconnect.'},401);
  const code=url.pathname.split('/')[2]||'';
  if(!/^[A-Z2-9]{6}$/.test(code))return json({error:'Enter a six-character room code.'},400);
  const read=()=>db.prepare('SELECT * FROM rooms WHERE code = ? AND expires > ?').bind(code,Date.now()).first();
  const write=(s,revision)=>db.prepare('UPDATE rooms SET data = ?, revision = revision+1, expires = ? WHERE code = ? AND revision = ?').bind(JSON.stringify(s),Date.now()+7*24*3600000,code,revision).run();
  const meOf=s=>s.players.findIndex(p=>p.token===token);
  const respond=row=>{const s=JSON.parse(row.data);return json({state:view(s,meOf(s)),revision:row.revision});};
  try{
    let row=await read();
    if(row&&meOf(JSON.parse(row.data))>=0){
      for(let retry=0;retry<12;retry++){
        const current=JSON.parse(row.data);
        if(!syncTurnClock(current))break;
        const result=await write(current,row.revision);
        row=await read();
        if(result.meta.changes)break;
      }
    }
    if(request.method==='GET'){
      if(!row)return json({error:'This room has closed or the code is incorrect.'},404);
      if(meOf(JSON.parse(row.data))<0)return json({error:'Join this table to see the game.'},403);
      if(url.searchParams.get('since')===String(row.revision))return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
      return respond(row);
    }
    if(request.method!=='POST')return json({error:'Use a supported table action.'},405);
    const body=await request.text();requireThat(body.length<6000,'Message too long.');const a=JSON.parse(body);
    if(a.type==='create'){
      if(!row){
        const s=createRoom(code,a.name,token);s.aiRequired=true;s.players[0].lastSeen=Date.now();
        if(a.solo===true)startSolo(s,a.difficulty);
        const result=await db.prepare('INSERT OR IGNORE INTO rooms (code,revision,data,expires) VALUES (?,1,?,?)').bind(code,JSON.stringify(s),Date.now()+7*24*3600000).run();
        if(result.meta.changes)return json({state:view(s,0),revision:1});row=await read();
      }
      if(JSON.parse(row.data).players[0].token===token)return respond(row);
      return json({error:'Room code already in use. Create a table again.'},409);
    }
    if(!row)return json({error:'Room not found. Check the code with the host.'},404);
    let job=null,committed=false;
    // Short state mutations are retried against the latest revision. Vote identities
    // prevent a retry from ever applying to a different explanation.
    for(let retry=0;retry<16;retry++){
      if(retry)row=await read();const s=JSON.parse(row.data);
      if(a.type==='join')joinRoom(s,a.name,token);
      const me=meOf(s);if(me<0)return json({error:'Join this table first.'},403);
      const mergeable=['join','heartbeat','chat','practice','revealPractice','retryLesson'].includes(a.type)||(['vote','skipReviewer','referee','supportAnswer','skipSupporter'].includes(a.type)&&a.submissionId&&a.submissionId===s.pending?.uid);
      if(!mergeable&&a.revision!==row.revision)return json({error:'The table changed. Review the latest move and try again.'},409);
      if(a.submissionId&&a.submissionId!==s.pending?.uid&&['vote','skipReviewer','referee','supportAnswer','skipSupporter','challenge','revise','worked','defer'].includes(a.type))return json({error:'That submission has finished or changed. Review the current move.'},409);
      s.players[me].lastSeen=Date.now();
      // Upgrade existing rooms too: unanimous player votes never bypass the AI.
      s.aiRequired=true;
      job=null;
      if(a.type==='heartbeat'||a.type==='join'){}
      else if(a.type==='referee'){
        requireThat(s.phase==='review'&&s.pending?.stage,'No AI review is waiting.');
        requireThat(s.pending.stage!=='supporter'&&(!s.pending.supportOffer||s.pending.supportOffer.by===me),'Only the supporter can retry their explanation.');
        if(s.solo&&s.turn===1&&s.pending.ruling?.verdict==='unresolved'){
          s.pending.recheckSolo=true;delete s.pending.ruling;
        }
        requireThat(!s.pending.ruling,'This review is complete. Save an unresolved appeal for reference review.');
        if(!s.pending.reviewJob||s.pending.reviewJob.expires<Date.now()){delete s.pending.reviewJob;s.pending.stage='checking';delete s.pending.aiError;}
      }else if(a.type==='retryLesson'){
        const lesson=s.learning?.find(l=>l.uid===a.lessonId);requireThat(lesson,'This lesson is unavailable.');
        // Generate once, then merge by lesson identity below, independently of turns.
        const draft={compactLesson:true,practiceQuestion:lesson.question,id:lesson.cardId??DECK.findIndex(c=>c.name===lesson.card),links:lesson.neighbors.map((name,i)=>({id:lesson.neighborIds?.[i]??DECK.findIndex(c=>c.name===name)})),explanation:lesson.submitted};
        const teaching=await (services.teach??teachConnection)(draft,lesson,secret);
        let saved=false;
        for(let attempt=0;attempt<16;attempt++){const latest=await read(),current=JSON.parse(latest.data),target=current.learning?.find(l=>l.uid===a.lessonId);requireThat(target,'Lesson unavailable.');requireThat(!target.question||target.question===teaching.question,'The follow-up must stay unchanged during a recheck.');Object.assign(target,teaching,{unavailable:false});delete target.teachingError;if((await write(current,latest.revision)).meta.changes){saved=true;break;}}
        requireThat(saved,'The table is busy. Retry the lesson.');return respond(await read());
      }else if(a.type==='hint')await giveHint(s,me,secret);
      else if(s.solo&&!['practice','revealPractice','skipReviewer','skipTurn'].includes(a.type))await soloStep(s,a,secret);
      else act(s,me,a);
      const p=s.pending;
      if(s.phase==='review'&&p&&['checking','dispute'].includes(p.stage)&&!p.ruling&&!p.aiError&&(!p.reviewJob||p.reviewJob.expires<Date.now())){
        p.uid??=crypto.randomUUID();p.stage='checking';p.reviewJob={id:crypto.randomUUID(),expires:Date.now()+360000};
        job={uid:p.uid,id:p.reviewJob.id,p:{...structuredClone(p),compactLesson:true,resolveSolo:s.solo}};
        s.log.push('AI review started · checking the submitted explanation and every objection.');
      }
      if((await write(s,row.revision)).meta.changes){committed=true;break;}
      // Never repeat paid/network work on a stale snapshot.
      if(['hint','soloNext','retryLesson'].includes(a.type)||(s.solo&&a.type==='chat'))break;
    }
    if(!committed)return json({error:'The table is busy. Please retry.'},409);
    if(job){
      let ruling,error;
      try{ruling=await (services.assess??assessExplanation)(job.p,secret);}catch(e){error=e.name==='RuleError'?e.message:'AI review unavailable. Retry or save the appeal.';}
      let saved=false,committedRuling=false;
      for(let retry=0;retry<24;retry++){
        const latest=await read(),s=JSON.parse(latest.data),p=s.pending;
        if(p?.uid!==job.uid||p.reviewJob?.id!==job.id){saved=true;break;}
        delete p.reviewJob;
        if(error){p.stage='dispute';p.aiError=error;s.log.push('AI review needs a retry · '+error);}
        else{
          p.ruling=ruling;p.stage='dispute';
          const lesson=storeLearning(s,p,ruling);
          if(!lesson.unavailable)job.preserveLesson=true;
          s.log.push('AI decision · '+ruling.verdict+' · '+ruling.reason);
          if(ruling.verdict!=='unresolved'||p.supportOffer)finishReview(s,ruling.verdict==='verified'?p.links:[]);
        }
        if((await write(s,latest.revision)).meta.changes){saved=true;committedRuling=Boolean(ruling);break;}
      }
      requireThat(saved,'The table is busy. Retry the AI review after its timer expires.');
      // Commit the verdict and score before requesting the optional teaching example.
      if(committedRuling&&!job.preserveLesson){
        let teaching,teachingError;
        try{teaching=await (services.teach??teachConnection)(job.p,ruling,secret);}
        catch(error){teachingError=error.name==='RuleError'&&error.message.includes('usage limit')?'The AI reached its usage limit. Try again later.':'The worked example could not be checked. Try generating it again.';}
        for(let retry=0;retry<16;retry++){
          const latest=await read(),current=JSON.parse(latest.data),lesson=current.learning?.find(l=>l.uid===job.uid);
          if(!lesson?.unavailable)break;
          if(teaching)Object.assign(lesson,teaching,{unavailable:false});
          else lesson.teachingError=teachingError;
          if((await write(current,latest.revision)).meta.changes)break;
        }
      }
    }
    return respond(await read());
  }catch(e){
    if(e instanceof SyntaxError)return json({error:'Invalid request.'},400);
    if(e.name==='RuleError')return json({error:e.message},400);
    console.error('Table request failed',e.message);return json({error:'The table service is unavailable. Please try again.'},503);
  }
}
