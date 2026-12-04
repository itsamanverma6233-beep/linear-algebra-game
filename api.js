import {DECK} from './public/deck.js';
import {giveHint} from './hints.js';
import {startSolo,soloStep} from './solo.js';
import {assessExplanation,teachConnection,tutorJson} from './referee.js';
import {syncTurnClock,finishReview,storeLearning,peerReviewTotals,settlePeerAI,createRoom,joinRoom,act,view,requireThat} from './game.js';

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
  const queueLesson=async(draft,ruling,id,uid)=>{
    const generate=async()=>{
      let teaching,error;
      try{teaching=await (services.teach??teachConnection)(draft,ruling,secret);}
      catch(e){error=e;}
      for(let retry=0;retry<16;retry++){
        const latest=await read();if(!latest)return;
        const current=JSON.parse(latest.data),lesson=current.learning?.find(l=>l.uid===uid);
        if(lesson?.teachingJob?.id!==id)return;
        delete lesson.teachingJob;
        delete lesson.teachingRetryAt;
        if(teaching&&(!lesson.question||lesson.question===teaching.question))Object.assign(lesson,teaching,{unavailable:false});
        else {
          lesson.teachingError=error?.retryAt?error.message:'The worked example is unavailable. You can try again.';
          lesson.teachingRetryAt=error?.retryAt;
        }
        if((await write(current,latest.revision)).meta.changes)return;
      }
    };
    if(services.waitUntil)services.waitUntil(generate().catch(()=>console.error('Could not save the worked example')));
    else await generate();
  };
  const lessonDraft=lesson=>({
    compactLesson:true,practiceQuestion:lesson.question,id:lesson.cardId??DECK.findIndex(c=>c.name===lesson.card),
    links:(lesson.acceptedNeighborIds??lesson.neighborIds??lesson.neighbors.map(name=>DECK.findIndex(c=>c.name===name))).map(id=>({id})),
    explanation:lesson.submitted
  });
  const claimAcceptedLesson=s=>{
    if(!(typeof secret==='string'?secret:secret?.key))return null;
    const lesson=s.learning?.findLast(l=>l.pointsAwarded!==undefined&&!l.example&&!l.teachingError&&(!l.teachingJob||l.teachingJob.expires<=Date.now()));
    if(!lesson)return null;
    const id=crypto.randomUUID();
    lesson.teachingJob={id,expires:Date.now()+120000};
    return {draft:lessonDraft(lesson),lesson,id};
  };
  const dispatchLesson=job=>queueLesson(job.draft,job.lesson,job.id,job.lesson.uid);
  const claimReview=s=>{
    const p=s.pending,now=Date.now();
    if(s.phase!=='review'||!p||!['checking','dispute'].includes(p.stage)||p.ruling||p.aiError||p.reviewJob?.expires>now)return null;
    if(s.peerReview&&(!p.aiDeadline||p.aiDeadline<=now))return null;
    p.uid??=crypto.randomUUID();p.stage='checking';p.reviewJob={id:crypto.randomUUID(),expires:s.peerReview?p.aiDeadline:now+360000};
    s.log.push('AI review started · checking the submitted explanation and objections.');
    return {uid:p.uid,id:p.reviewJob.id,peer:s.peerReview,p:{...structuredClone(p),compactLesson:true,...(s.peerReview?{voteTotals:peerReviewTotals(p)}:{})}};
  };
  const runReview=async job=>{
      let ruling,error,retryAt,providerUnavailable;
      try{
        const ask=job.peer?(messages,key,send,options)=>tutorJson(messages,key,send,options,job.p.aiDeadline):undefined;
        ruling=await (services.assess??assessExplanation)(job.p,secret,ask);
      }catch(e){error=e.name==='RuleError'?e.message:'AI review unavailable. Retry or save the appeal.';retryAt=e.retryAt;providerUnavailable=e.providerUnavailable;}
      let saved=false,committedRuling=false,acceptedLesson;
      for(let retry=0;retry<24;retry++){
        const latest=await read(),s=JSON.parse(latest.data),p=s.pending;
        if(p?.uid!==job.uid||p.reviewJob?.id!==job.id){saved=true;break;}
        delete p.reviewJob;
        if(s.peerReview)settlePeerAI(s,Date.now()<p.aiDeadline?ruling:undefined,{retryable:providerUnavailable,retryAt});
        else if(error){p.stage='dispute';p.aiError=error;p.aiRetryAt=retryAt;s.log.push('AI review needs a retry · '+error);}
        else{
          p.ruling=ruling;p.stage='dispute';
          const lesson=storeLearning(s,p,ruling);
          if(lesson.builtIn||!lesson.unavailable||lesson.teachingJob?.expires>Date.now())job.preserveLesson=true;
          else {
            job.preserveLesson=false;
            lesson.teachingJob={id:job.id,expires:Date.now()+120000};
            delete lesson.teachingError;
          }
          s.log.push('AI decision · '+ruling.verdict+' · '+ruling.reason);
          if(ruling.verdict!=='unresolved'||p.supportOffer)finishReview(s,ruling.verdict==='verified'?p.links:[]);
        }
        const candidate=s.peerReview?claimAcceptedLesson(s):null;
        if((await write(s,latest.revision)).meta.changes){
          saved=true;committedRuling=!s.peerReview&&Boolean(ruling);acceptedLesson=candidate;break;
        }
      }
      requireThat(saved,'The table is busy. Retry the AI review after its timer expires.');
      // Commit the verdict and score before requesting the optional teaching example.
      if(committedRuling&&!job.preserveLesson)await queueLesson(job.p,ruling,job.id,job.uid);
      if(acceptedLesson)await dispatchLesson(acceptedLesson);
  };
  const dispatchReview=async job=>{
    if(job.peer&&services.waitUntil)services.waitUntil(runReview(job).catch(()=>console.error('Could not save the AI review')));
    else await runReview(job);
  };
  try{
    let row=await read();
    if(row&&meOf(JSON.parse(row.data))>=0){
      for(let retry=0;retry<12;retry++){
        const current=JSON.parse(row.data);
        const changed=syncTurnClock(current);
        const timerJob=current.peerReview?claimReview(current):null;
        const acceptedLesson=claimAcceptedLesson(current);
        if(!changed&&!timerJob&&!acceptedLesson)break;
        const result=await write(current,row.revision);
        row=await read();
        if(result.meta.changes){
          if(timerJob)await dispatchReview(timerJob);
          if(acceptedLesson)await dispatchLesson(acceptedLesson);
          row=await read();break;
        }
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
        const s=createRoom(code,a.name,token);s.aiRequired=true;s.peerReview=a.solo!==true;s.players[0].lastSeen=Date.now();
        if(a.solo===true)startSolo(s,a.difficulty);
        const result=await db.prepare('INSERT OR IGNORE INTO rooms (code,revision,data,expires) VALUES (?,1,?,?)').bind(code,JSON.stringify(s),Date.now()+7*24*3600000).run();
        if(result.meta.changes)return json({state:view(s,0),revision:1});row=await read();
      }
      if(JSON.parse(row.data).players[0].token===token)return respond(row);
      return json({error:'Room code already in use. Create a table again.'},409);
    }
    if(!row)return json({error:'Room not found. Check the code with the host.'},404);
    let job=null,acceptedLesson=null,committed=false,aiContext;
    const aiResponses=new Map();
    const askOnce=(messages,key,send,options)=>{
      // A concurrent update may require saving again. Reuse the provider response.
      const prompt=a.type==='chat'?'question':JSON.stringify(messages);
      if(!aiResponses.has(prompt))aiResponses.set(prompt,(services.ask??tutorJson)(messages,key,send,options));
      return aiResponses.get(prompt);
    };
    const boundActions=['vote','skipReviewer','referee','tableDecision','appealMove','supportAnswer','skipSupporter','challenge','revise','retryPeerAI','closeAIReview','worked','defer'];
    // Short state mutations are retried against the latest revision. Vote identities
    // prevent a retry from ever applying to a different explanation.
    for(let retry=0;retry<16;retry++){
      if(retry)row=await read();const s=JSON.parse(row.data);
      if(a.type==='join')joinRoom(s,a.name,token);
      const me=meOf(s);if(me<0)return json({error:'Join this table first.'},403);
      // Chat, presence and worked examples can update a room while a player writes.
      // Each seat has exactly one turn per round. act() rechecks the hand and grid.
      const sameTurn=['play','pass','hint'].includes(a.type)&&s.phase==='play'&&me===s.turn&&a.turnRound===s.round;
      const sameSoloStep=a.type==='soloNext'&&s.solo&&a.turnRound===s.round&&a.turnSeat===s.turn&&
        (s.pending?.uid??null)===a.submissionId&&(s.pending?.stage??null)===a.reviewStage;
      const usesAI=a.type==='hint'||s.solo&&['soloNext','chat'].includes(a.type);
      if(usesAI&&a.type!=='chat'){
        const context=JSON.stringify([s.phase,s.round,s.turn,s.pending,s.board,s.players[s.turn].hand]);
        if(aiContext!==undefined&&aiContext!==context)
          return json({error:'That turn or review has ended.'},409);
        aiContext=context;
        if(a.turnRound!==undefined&&!(sameTurn||sameSoloStep))
          return json({error:'That turn or review has ended.'},409);
      }
      const mergeable=sameTurn||sameSoloStep||['openerVote','openerTie','join','heartbeat','chat','practice','revealPractice','retryLesson'].includes(a.type)||(boundActions.includes(a.type)&&a.submissionId&&a.submissionId===s.pending?.uid);
      if(!mergeable&&!(usesAI&&retry)&&a.revision!==row.revision)return json({error:'The table changed. Review the latest move and try again.'},409);
      if(boundActions.includes(a.type)&&(a.submissionId||s.peerReview)&&a.submissionId!==s.pending?.uid)return json({error:'That submission has finished or changed. Review the current move.'},409);
      s.players[me].lastSeen=Date.now();
      // Existing rooms switch rules at the next placement, after any in-flight review.
      if(!s.solo&&s.peerReview===undefined&&['start','play'].includes(a.type))s.peerReview=true;
      s.aiRequired=true;
      job=null;
      if(a.type==='heartbeat'||a.type==='join'){}
      else if(a.type==='referee'){
        requireThat(!s.peerReview,'AI review starts automatically when it is needed.');
        requireThat(s.phase==='review'&&s.pending?.stage,'No AI review is waiting.');
        requireThat(s.pending.stage!=='supporter'&&(!s.pending.supportOffer||s.pending.supportOffer.by===me),'Only the supporter can retry their explanation.');
        if(s.solo&&s.turn===1&&s.pending.ruling?.verdict==='unresolved'){
          s.pending.recheckSolo=true;delete s.pending.ruling;
        }
        requireThat(!s.pending.ruling,'This review is complete. Save an unresolved appeal for reference review.');
        requireThat(!(s.pending.aiRetryAt>Date.now()),s.pending.aiError);
        if(!s.pending.reviewJob||s.pending.reviewJob.expires<Date.now()){delete s.pending.reviewJob;s.pending.stage='checking';delete s.pending.aiError;delete s.pending.aiRetryAt;}
      }else if(a.type==='tableDecision'){
        const p=s.pending;
        requireThat(!s.peerReview&&!s.solo&&s.phase==='review'&&p?.aiError&&!p.supportOffer&&!p.reviewJob&&me===(p.challenge?.by??s.turn),'The presenter can use table votes when AI review is unavailable.');
        const voters=s.players.map((_,i)=>i).filter(i=>i!==me);
        requireThat(voters.every(i=>Object.hasOwn(p.votes,i)),'Wait for everyone’s review before using table votes.');
        const votes=voters.map(i=>Array.isArray(p.votes[i])?{choice:p.votes[i].length?'agree':'unsure',selected:p.votes[i]}:p.votes[i]);
        const links=p.links.filter(link=>votes.filter(v=>v.choice==='agree'&&v.selected.includes(link.pos)).length>voters.length/2);
        const rejected=votes.filter(v=>v.choice==='disagree').length>voters.length/2;
        const accepted=s.options.mode==='strict'?links.length===p.links.length:links.length>0;
        const verdict=accepted?'verified':rejected?'incorrect':'unresolved';
        const summary=accepted?'A majority of reviewers approved the accepted connections.':rejected?'A majority of reviewers disagreed.':'The table had no majority for a decision. No points were awarded.';
        storeLearning(s,p,{verdict,summary,reason:summary,decisionBy:'table'});
        finishReview(s,accepted?links:[],{allowSupport:false,unresolved:verdict==='unresolved'});
      }else if(a.type==='retryLesson'){
        const lesson=s.learning?.find(l=>l.uid===a.lessonId);requireThat(lesson,'This lesson is unavailable.');
        if((lesson.builtIn&&lesson.pointsAwarded===undefined)||lesson.example||lesson.teachingJob?.expires>Date.now())return respond(row);
        requireThat(!(lesson.teachingRetryAt>Date.now()),lesson.teachingError);
        const id=crypto.randomUUID();
        lesson.teachingJob={id,expires:Date.now()+120000};
        delete lesson.teachingError;
        if(!(await write(s,row.revision)).meta.changes)continue;
        const draft=lessonDraft(lesson);
        await queueLesson(draft,lesson,id,lesson.uid);
        return respond(await read());
      }else if(a.type==='hint')await giveHint(s,me,secret,askOnce);
      else if(s.solo&&!['practice','revealPractice','skipReviewer','skipTurn'].includes(a.type))await soloStep(s,a,secret,askOnce,{deferTeaching:true});
      else act(s,me,a);
      job=claimReview(s);
      acceptedLesson=claimAcceptedLesson(s);
      if((await write(s,row.revision)).meta.changes){committed=true;break;}
    }
    if(!committed)return json({error:'The table is busy. Please retry.'},409);
    if(job)await dispatchReview(job);
    if(acceptedLesson)await dispatchLesson(acceptedLesson);
    return respond(await read());
  }catch(e){
    if(e instanceof SyntaxError)return json({error:'Invalid request.'},400);
    if(e.name==='RuleError')return json({error:e.message},400);
    console.error('Table request failed',e.message);return json({error:'The table service is unavailable. Please try again.'},503);
  }
}
