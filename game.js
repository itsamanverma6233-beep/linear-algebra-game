import {DECK} from './public/deck.js';
import {key,connected,points} from './public/rules.js';

export function requireThat(condition,message) {
  if (!condition) {const error=new Error(message);error.name='RuleError';throw error;}
}
function short(value,max=500) { return String(value??'').trim().slice(0,max); }
function shuffle(cards) {
  for (let i=cards.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return cards;
}
function player(name,token) {
  name=short(name,24);
  requireThat(name,'Enter your name.');
  return {name,token,hand:[],score:0};
}
export function createRoom(code,name,token) {
  return {code,phase:'lobby',players:[player(name,token)],options:{target:30,mode:'strict',modules:[0,1,2,3,4,5,6,7],first:0,support:false,challenge:false},board:{},deck:[],discard:[],log:[],chat:[],turn:0,round:1,finishing:false,crossed:[],challengeUsed:false,pending:null};
}
export function joinRoom(s,name,token) {
  if (s.players.some(p=>p.token===token)) return;
  requireThat(s.phase==='lobby','This game has already started.');
  requireThat(s.players.length<6,'This table already has six players.');
  const p=player(name,token);
  requireThat(!s.players.some(other=>other.name.toLowerCase()===p.name.toLowerCase()),'Choose a different name for this table.');
  s.players.push(p);
}
function take(s) {
  if (!s.deck.length) s.deck=shuffle(s.discard.splice(0));
  return s.deck.pop();
}
function deal(s,opts) {
  requireThat(s.players.length>=2,'At least two players must join.');
  requireThat([20,30,40].includes(opts.target)&&['strict','adjacent','flexible'].includes(opts.mode),'Choose valid game settings.');
  const modules=[...new Set(opts.modules)].filter(n=>Number.isInteger(n)&&n>=0&&n<8);
  const first=s.peerReview?0:opts.first;
  requireThat(Number.isInteger(first)&&s.players[first],'Choose a starting player.');
  const deck=DECK.map((_,i)=>i).filter(i=>modules.includes(DECK[i].module)&&(!opts.easy||DECK[i].points<=2));
  const pickOpener=!s.solo&&opts.pickOpener===true;
  if(pickOpener)requireThat(deck.length>=3+s.players.length*6,'Choose enough modules for six cards each and three opening candidates.');
  requireThat(deck.length>=1+s.players.length*6,'Choose more modules to deal six cards to each player and one to the board.');
  s.options={hintLimit:opts.hintLimit??3,fair:opts.fair!==false,pickOpener,coop:!s.peerReview&&!!opts.coop,target:opts.target,mode:opts.mode,modules,first,challenge:!s.peerReview&&!!opts.challenge,support:!!opts.support};
  s.discoveries=[];s.appeals=[];s.players.forEach(p=>{p.rescue=1;});
  s.deck=shuffle(deck);if(!pickOpener)s.board['0,0']=take(s);s.turn=first;
  for (let i=0;i<6;i++) for (let j=0;j<s.players.length;j++) s.players[(first+j)%s.players.length].hand.push(take(s));
  if(pickOpener){
    s.phase='opening';
    s.opening={cards:s.deck.splice(-3),votes:{},priority:[],deadline:Date.now()+20000};
    return;
  }
  s.phase='play';
  if(!s.solo)s.turnDeadline=Date.now()+120000;
}
function placeOpener(s,id,method,now){
  const {cards,counts}=s.opening;
  s.board['0,0']=id;
  s.deck.push(...cards.filter(card=>card!==id));shuffle(s.deck);
  (s.turnEvents??=[]).push({uid:crypto.randomUUID(),kind:'opener',card:id,cards,counts,method,by:s.turn,createdAt:now,round:1});
  delete s.opening;s.phase='play';s.turnDeadline=now+120000;
}
function tallyOpeners(s,now){
  const o=s.opening;
  o.counts=o.cards.map(id=>Object.values(o.votes).filter(v=>v.includes(id)).length);
  o.leaders=o.cards.filter((_,i)=>o.counts[i]===Math.max(...o.counts));
  if(o.leaders.length===1)placeOpener(s,o.leaders[0],'vote',now);
  else if(o.priority){
    const earliest=o.priority.find(id=>o.leaders.includes(id));
    placeOpener(s,earliest??o.cards[Math.floor(Math.random()*o.cards.length)],earliest===undefined?'noPicks':'earliest',now);
  }else o.deadline=now+20000; // Finish opening votes created by older clients under their existing rules.
}
function log(s,message) {s.log.push(message);}
function recordTurnEvent(s,kind,count=0){
  (s.turnEvents??=[]).push({uid:crypto.randomUUID(),kind,by:s.turn,count,round:s.round,createdAt:Date.now()});
}
function award(s,i,n) {
  s.players[i].score+=n;
  if(s.options.coop && s.players.reduce((sum,p)=>sum+p.score,0)>=s.options.target)s.finishing=true;
  if (s.players[i].score>=s.options.target&&!s.crossed.includes(i)) {s.crossed.push(i);s.finishing=true;}
}
function advance(s) {
  s.hints={};
  s.pending=null;
  s.turn=(s.turn+1)%s.players.length;
  if ((s.finishing&&s.turn===s.options.first)||s.players.every(p=>p.hand.length===0)) {
    s.phase=s.appeals?.length?'settle':'over';
    const high=Math.max(...s.players.map(p=>p.score));
    const tied=s.players.map((p,i)=>p.score===high?i:-1).filter(i=>i>=0);
    const first=s.crossed.find(i=>tied.includes(i));
    s.winners=first===undefined?tied:[first];
    return;
  }
  if (s.turn===s.options.first) {s.round++;s.challengeUsed=false;}
  s.phase='play';
  if(!s.solo)s.turnDeadline=Date.now()+120000;
}
function skipSupporter(s,message){
  const original=s.learning?.find(l=>l.uid===s.pending.supportOffer.originalUid);
  if(original)original.supportOutcome=message;
  log(s,message);
  advance(s);
}
export function storeLearning(s,p,ruling,teaching){
  s.learning??=[];
  const reviews=Object.entries(p.votes??{}).map(([by,v])=>({
    by:Number(by),at:v.at,choice:Array.isArray(v)?(v.length?'agree':'unsure'):v.choice,reason:v.objection||''
  }));
  const lesson={reviews,uid:p.uid??crypto.randomUUID(),cardId:p.id,neighborIds:p.links.map(l=>l.id),card:DECK[p.id].name,neighbors:p.links.map(l=>DECK[l.id].name),submitted:p.supportOffer?.text??p.challenge?.text??p.explanation,by:p.supportOffer?.text?p.supportOffer.by:p.challenge?.by??s.turn,placedBy:p.supportOffer?.text?s.turn:undefined,verdict:ruling.verdict,decisionBy:ruling.decisionBy,summary:ruling.summary,reason:ruling.reason,createdAt:p.startedAt??Date.now(),round:s.round,...(teaching??{unavailable:true}),attempts:{},revealed:{}};
  const feedback={connections:ruling.connections,incomplete:ruling.incomplete,revised:p.revised};
  Object.assign(lesson,feedback);
  const previous=s.learning.find(l=>l.uid===lesson.uid);
  if(!previous)s.learning.push(lesson);
  else if(previous.verdict==='unresolved'&&ruling.rechecked){
    Object.assign(previous,{verdict:ruling.verdict,summary:ruling.summary,reason:ruling.reason,...feedback});
    if(previous.unavailable&&teaching)Object.assign(previous,teaching,{unavailable:false});
    return previous;
  }
  return lesson;
}

const PEER_REVIEW_MS=45000, PEER_APPEAL_MS=20000, PEER_AI_MS=30000, PEER_CLARIFY_MS=25000, PEER_RETRY_MS=15000;
function reviewPresenter(s){return s.pending.supportOffer?.text?s.pending.supportOffer.by:s.pending.challenge?.by??s.turn;}
function reviewSeats(s){const presenter=reviewPresenter(s);return s.players.flatMap((_,i)=>i===presenter?[]:[i]);}
export function peerReviewTotals(p){
  const counts={agree:0,disagree:0,unsure:0,absent:0};
  for(const vote of Object.values(p.votes))counts[vote.choice]++;
  return counts;
}
function startPeerReview(p,now=Date.now()){
  p.stage='voting';p.reviewDeadline=now+PEER_REVIEW_MS;p.votes={};
  delete p.appealDeadline;delete p.aiDeadline;delete p.aiTrigger;delete p.tableRuling;delete p.ruling;delete p.objections;
  delete p.reviewJob;delete p.aiError;delete p.aiRetryAt;delete p.appeal;
}
function startPeerAI(p,trigger,now){
  p.stage='checking';p.aiTrigger=trigger;p.aiDeadline=now+PEER_AI_MS;
  delete p.followUpDeadline;delete p.aiRetryAt;delete p.ruling;
  p.objections=Object.entries(p.votes).flatMap(([by,v])=>v.choice==='disagree'?[p.appeal?.by===Number(by)?p.appeal.text:v.objection]:[]);
  if(p.appeal&&p.votes[p.appeal.by]?.choice!=='disagree')p.objections.push(p.appeal.text);
}
export function finishPeerReview(s,ruling){
  const p=s.pending;
  p.ruling=ruling;
  const lesson=storeLearning(s,p,ruling,{builtIn:true,appealStatus:ruling.appealStatus});
  lesson.voteTotals=peerReviewTotals(p);
  lesson.appeal=p.appeal;
  lesson.aiTrigger=p.aiTrigger;
  log(s,(ruling.decisionBy==='table'?'Table decision':ruling.decisionBy==='ai'?'AI decision':'Review')+' · '+ruling.summary);
  finishReview(s,ruling.verdict==='verified'?p.links:[],{allowSupport:ruling.verdict==='incorrect',unresolved:ruling.verdict==='unresolved'});
}
export function settlePeerAI(s,ruling,{retryable=false,retryAt=0}={}){
  const p=s.pending,now=Date.now();
  if(ruling&&ruling.verdict!=='unresolved'){
    if(!p.tableRuling&&!p.revised&&ruling.incomplete&&ruling.connections.some(c=>c.status==='supported')){
      p.stage='clarify';p.followUpDeadline=now+PEER_CLARIFY_MS;
      p.ruling={...ruling,decisionBy:'ai'};
      return;
    }
    finishPeerReview(s,{...ruling,summary:ruling.summary||ruling.reason,decisionBy:'ai'});
  }else if(p.tableRuling){
    finishPeerReview(s,{...p.tableRuling,appealStatus:'Appeal could not be decided by AI. The table result stands.'});
  }else if(retryable&&!p.aiRetried&&retryAt<now+PEER_RETRY_MS){
    p.stage='retry';p.followUpDeadline=now+PEER_RETRY_MS;p.aiRetryAt=retryAt;
  }else{
    const summary=ruling?.summary||'AI review was unavailable. The card was returned without points.';
    finishPeerReview(s,{...ruling,verdict:'unresolved',decisionBy:ruling?'ai':'none',summary,reason:ruling?.reason||summary});
  }
}
function closePeerVotes(s,now){
  const p=s.pending;
  for(const i of reviewSeats(s))p.votes[i]??={choice:'absent',at:now};
  const {agree,disagree,unsure,absent}=peerReviewTotals(p);
  if(unsure+absent>=agree+disagree){startPeerAI(p,'Not enough reviewers took a side',now);return;}
  if(agree===disagree){startPeerAI(p,'Votes tied',now);return;}
  const accepted=agree>disagree;
  const summary=accepted?agree+' of '+(agree+disagree)+' decided votes agreed.':disagree+' of '+(agree+disagree)+' decided votes disagreed.';
  p.tableRuling={verdict:accepted?'verified':'incorrect',decisionBy:'table',summary,reason:summary};
  if(s.players.some((_,i)=>canAppeal(s,i))){p.stage='appeal';p.appealDeadline=now+PEER_APPEAL_MS;}
  else finishPeerReview(s,p.tableRuling);
}
function canAppeal(s,who){
  const p=s.pending;
  if(!p.tableRuling||s.players[who].peerAppealUsed)return false;
  return p.tableRuling.verdict==='verified'?p.votes[who]?.choice==='disagree':who===reviewPresenter(s);
}
export function syncTurnClock(s,now=Date.now()){
  const p=s.pending;
  if(s.phase==='opening'&&now>=s.opening.deadline){
    if(!s.opening.leaders)tallyOpeners(s,now);
    else{const leaders=s.opening.leaders;placeOpener(s,leaders[Math.floor(Math.random()*leaders.length)],'timeout',now);}
    return true;
  }
  if(s.peerReview&&s.phase==='review'){
    if(p.stage==='voting'&&now>=p.reviewDeadline){closePeerVotes(s,now);return true;}
    if(p.stage==='appeal'&&now>=p.appealDeadline){finishPeerReview(s,p.tableRuling);return true;}
    if(p.stage==='checking'&&p.aiDeadline&&now>=p.aiDeadline){settlePeerAI(s);return true;}
    if(p.stage==='clarify'&&now>=p.followUpDeadline){finishPeerReview(s,p.ruling);return true;}
    if(p.stage==='retry'&&now>=p.followUpDeadline){settlePeerAI(s);return true;}
  }
  if(s.phase==='review'&&s.pending?.stage==='supporter'&&now>=s.pending.supportOffer.expires){
    skipSupporter(s,'Supporter opportunity expired. The card returned to its owner.');
    return true;
  }
  if(s.solo||s.phase!=='play')return false;
  if(!s.turnDeadline){s.turnDeadline=now+120000;return true;}
  if(now<s.turnDeadline)return false;
  recordTurnEvent(s,'timeout');
  log(s,s.players[s.turn].name+' ran out of time and passed.');
  s.lastTimeout={by:s.turn,round:s.round};
  advance(s);
  return true;
}
export function finishReview(s,links,{allowSupport=true,unresolved=false}={}) {
  const p=s.pending,active=s.players[s.turn];
  if (!links.length&&p.challenge) {
    p.challenge=null;p.votes={};p.stage=null;p.uid=crypto.randomUUID();delete p.ruling;delete p.reviewJob;if(s.peerReview){p.startedAt=Date.now();startPeerReview(p);}log(s,unresolved?'The challenge was unresolved. Review the original explanation.':'The challenge was declined. Review the original explanation.');return;
  }
  if(!links.length&&allowSupport&&s.options.support&&!s.solo&&!p.supportOffer&&!p.support){
    p.supportOffer={by:(s.turn+1)%s.players.length,originalUid:p.uid,reason:p.ruling?.summary??p.ruling?.reason,expires:Date.now()+120000};
    p.stage='supporter';
    log(s,s.players[p.supportOffer.by].name+' can explain the previous placement as Supporter.');
    return;
  }
  if (links.length) {
    const receiver=p.supportOffer?.by??p.challenge?.by??s.turn;
    const base=points(p.id,links);
    const total=p.worked&&base>0?Math.ceil(base/2):base;
    (s.discoveries??=[]).push({id:p.id,pos:key(p.x,p.y),links:links.map(l=>l.pos),text:p.supportOffer?.text??p.challenge?.text??p.explanation,by:receiver,total,base});
    const lesson=s.learning?.find(l=>l.uid===p.uid);
    if(lesson){
      lesson.pointsAwarded=total;
      lesson.acceptedNeighborIds=links.map(link=>link.id);
    }
    award(s,receiver,total);
    if (p.support&&!p.challenge) award(s,p.support.by,2);
    s.board[key(p.x,p.y)]=p.id;
    active.hand.splice(active.hand.indexOf(p.id),1);
    const drawn=take(s);
    if (drawn!==undefined) active.hand.push(drawn);
    log(s,'Accepted · '+s.players[receiver].name+' scored '+total+' with '+DECK[p.id].name+'.'+(p.support&&!p.challenge?' '+s.players[p.support.by].name+' earned 2 for support.':''));
  } else log(s,(unresolved?'Unresolved':'Declined')+' · '+active.name+' took '+DECK[p.id].name+' back into hand.');
  advance(s);
}
export function act(s,who,a) {
  requireThat(s.players[who],'Join the table first.');
  const active=s.players[who];
  if (a.type==='start') {
    requireThat(who===0&&s.phase==='lobby','Only the host can start a waiting table.');
    deal(s,a.options);return;
  }
  if(a.type==='openerVote'||a.type==='openerTie'){
    const o=s.opening,now=Date.now();
    requireThat(s.phase==='opening'&&o&&now<o.deadline,'The opening selection has ended.');
    if(a.type==='openerTie'){
      requireThat(who===s.turn&&o.leaders?.includes(a.id),'Only the starting player may select a tied card.');
      placeOpener(s,a.id,'starter',now);return;
    }
    requireThat(!o.leaders&&!Object.hasOwn(o.votes,who),'Your opening vote is closed.');
    requireThat(Array.isArray(a.ids)&&a.ids.length<=3&&a.ids.every(id=>o.cards.includes(id)),'Select from the three opening cards.');
    o.votes[who]=[...new Set(a.ids)];
    if(o.priority)for(const id of o.votes[who])if(!o.priority.includes(id))o.priority.push(id);
    if(Object.keys(o.votes).length===s.players.length)tallyOpeners(s,now);
    return;
  }
  if(a.type==='practice'||a.type==='revealPractice'){
    const lesson=s.learning?.find(l=>l.uid===a.lessonId);requireThat(lesson,'This practice question is unavailable.');
    lesson.attempts??={};lesson.revealed??={};
    if(a.type==='practice'){const text=short(a.text,1200);requireThat(text,'Try answering the follow-up question.');lesson.attempts[who]={text,at:Date.now()};}
    else lesson.revealed[who]=true;
    return;
  }
  if(a.type==='skipTurn'){
    requireThat(who===0&&s.phase==='play'&&s.turn!==0&&Date.now()-(s.players[s.turn].lastSeen??Date.now())>90000,'Only the host can skip an absent player after 90 seconds.');
    recordTurnEvent(s,'skipped');
    log(s,'Host skipped the absent player’s turn.');advance(s);return;
  }
  if(a.type==='skipReviewer'){
    const p=s.pending,target=Number(a.player);
    requireThat(who===0&&s.phase==='review'&&!p.stage&&s.players[target]&&target!==(p.challenge?.by??s.turn)&&!Object.hasOwn(p.votes,target),'Choose an outstanding reviewer.');
    requireThat(Date.now()-(s.players[target].lastSeen??Date.now())>90000||Date.now()-(p.startedAt??Date.now())>120000,'Allow two minutes to review, or 90 seconds of disconnection.');
    log(s,'Host marked '+s.players[target].name+' as an absent reviewer (unsure).');
    act(s,target,s.options.fair?{type:'vote',choice:'unsure',links:[]}:{type:'vote',links:[]});return;
  }
  if(a.type==='settle'){
    requireThat(who===0&&s.appeals?.length,'Only the host can record the independent ruling.');
    requireThat(short(a.text).length>=8,'Give the reference and the reason for this decision.');
    const appeal=s.appeals.shift();
    if(a.accept===true)award(s,appeal.by,appeal.total);
    log(s,'Appeal for '+DECK[appeal.id].name+' '+(a.accept?'accepted':'closed without points')+'. '+short(a.text));
    if(s.phase==='settle'&&!s.appeals.length){
      s.phase='over';const best=Math.max(...s.players.map(p=>p.score));s.winners=s.players.flatMap((p,i)=>p.score===best?[i]:[]);
      const first=s.crossed.find(i=>s.winners.includes(i));if(first!==undefined)s.winners=[first];
    }return;
  }
  if(s.peerReview&&s.phase==='review'){
    const p=s.pending,now=Date.now();
    if(['clarify','retry'].includes(p.stage)&&['revise','retryPeerAI','closeAIReview'].includes(a.type)){
      requireThat(who===reviewPresenter(s)&&now<p.followUpDeadline,'Only the presenter can respond while this review is open.');
      if(a.type==='closeAIReview'){
        if(p.stage==='clarify')finishPeerReview(s,p.ruling);
        else settlePeerAI(s);
        return;
      }
      if(a.type==='retryPeerAI'){
        requireThat(p.stage==='retry'&&now>=p.aiRetryAt,'The referee is cooling down. Try again when the timer allows.');
        p.aiRetried=true;
        startPeerAI(p,'AI review retry',now);return;
      }
      const text=short(a.text,1200);
      const original=p.supportOffer?.text??p.challenge?.text??p.explanation;
      requireThat(p.stage==='clarify'&&text&&text!==original,'Add the missing explanation before resubmitting.');
      if(p.supportOffer?.text)p.supportOffer.text=text;
      else if(p.challenge)p.challenge.text=text;
      else p.explanation=text;
      p.revised=true;p.uid=crypto.randomUUID();
      startPeerAI(p,'Clarified explanation',now);return;
    }
    if(a.type==='appealMove'){
      requireThat(p.stage==='appeal'&&now<p.appealDeadline&&canAppeal(s,who),'This move is not open for your appeal.');
      const text=short(a.text,500);
      requireThat(text.length>=5,'Give a specific mathematical reason for the appeal.');
      p.appeal={by:who,text};active.peerAppealUsed=true;
      startPeerAI(p,'Mathematical appeal',now);return;
    }
    if(p.stage==='voting'&&['vote','challenge'].includes(a.type)){
      requireThat(now<p.reviewDeadline,'Review time has ended.');
      requireThat(who!==reviewPresenter(s),'Only the other players can review this explanation.');
      if(a.type==='challenge'){
        requireThat(s.options.challenge&&!p.supportOffer&&!p.challenge&&!s.challengeUsed,'A challenge is unavailable for this move.');
        const text=short(a.text,1200);requireThat(text,'Write your alternative explanation.');
        p.challenge={by:who,text};p.uid=crypto.randomUUID();p.startedAt=now;s.challengeUsed=true;startPeerReview(p,now);return;
      }
      requireThat(!Object.hasOwn(p.votes,who),'Your review is already recorded.');
      requireThat(['agree','disagree','unsure'].includes(a.choice),'Choose a review option.');
      const reason=short(a.text);
      requireThat(a.choice!=='disagree'||reason.length>=5,'Give a mathematical reason or counterexample.');
      p.votes[who]={choice:a.choice,objection:reason,at:now};
      if(reviewSeats(s).every(i=>Object.hasOwn(p.votes,i)))closePeerVotes(s,now);
      return;
    }
    requireThat(['chat','supportAnswer','skipSupporter'].includes(a.type),'This review is no longer accepting votes.');
  }
  if(s.phase==='review'&&s.pending.stage){
    const p=s.pending, presenter=p.challenge?.by??s.turn;
    if(a.type==='supportAnswer'||a.type==='skipSupporter'){
      requireThat(p.supportOffer?.by===who,'Only the next player can take the Supporter opportunity.');
      if(a.type==='skipSupporter'){
        requireThat(!s.peerReview||p.stage==='supporter','The Supporter explanation is already under review.');
        skipSupporter(s,active.name+' skipped the Supporter opportunity. The card returned to its owner.');
        return;
      }
      requireThat(p.stage==='supporter'&&Date.now()<p.supportOffer.expires,'This Supporter opportunity is no longer open.');
      const answer=short(a.text,1200);
      requireThat(answer,'Explain how the cards connect.');
      p.supportOffer.text=answer;
      p.uid=crypto.randomUUID();
      p.startedAt=Date.now();
      p.stage='checking';
      p.votes={};
      p.worked=false;
      delete p.ruling;
      delete p.objections;
      delete p.reviewJob;
      if(s.peerReview)startPeerReview(p);
      log(s,active.name+' submitted a Supporter explanation.');
      return;
    }
    if(p.supportOffer)requireThat(a.type==='chat','Finish the Supporter opportunity first.');

    if(a.type==='worked'){requireThat(who===presenter,'The presenter chooses whether to use half credit.');p.worked=true;log(s,active.name+' revealed module examples (half credit).');return;}
    if(a.type==='rescue'){requireThat(who!==presenter&&active.rescue>0&&short(a.text),'Spend a rescue token with a hint.');active.rescue--;p.rescue=short(a.text);log(s,active.name+' offered a rescue hint.');return;}
    if(a.type==='revise'){requireThat(who===presenter&&(p.stage==='learn'||p.ruling?.verdict==='unresolved')&&short(a.text,1200),'The presenter can clarify once.');if(p.challenge)p.challenge.text=short(a.text,1200);else p.explanation=short(a.text,1200);p.revised=true;p.stage=null;p.votes={};p.uid=crypto.randomUUID();delete p.ruling;delete p.reviewJob;delete p.aiError;delete p.objections;return;}
    if(a.type==='skipSoloReview'){
      requireThat(s.solo&&who===0&&s.turn===1&&(p.aiError||p.ruling?.verdict==='unresolved'),'This tutor review is still in progress.');
      advance(s);return;
    }
    if(a.type==='defer'){requireThat(who===presenter,'The presenter can save the appeal.');const base=points(p.id,p.links);(s.appeals??=[]).push({id:p.id,by:presenter,text:p.challenge?.text??p.explanation,ruling:p.ruling,objections:p.objections,links:p.links.map(l=>l.id),total:p.worked&&base>0?Math.ceil(base/2):base});advance(s);return;}
    requireThat(a.type==='chat','Finish reviewing this dispute first.');
  }
  if (a.type==='chat') {
    const message=short(a.text,s.solo&&who===1?1200:500);requireThat(message,'Write a message first.');
    s.chat.push({who,text:message});s.chat=s.chat.slice(-40);return;
  }
  if (['play','pass'].includes(a.type)) {
    requireThat(s.phase==='play'&&s.turn===who,'Wait for your turn.');
    if (a.type==='pass') {
      requireThat(Array.isArray(a.ids),'Select the cards to exchange.');
      requireThat(a.ids.length<=1,'Exchange only one card per turn.');
      if(a.ids.length){
        const [id]=a.ids,index=active.hand.indexOf(id);
        requireThat(index>=0,'Choose a card from your hand.');
        // Draw from existing stock or discards before returning the exchanged card.
        const replacement=take(s);
        requireThat(replacement!==undefined,'No replacement card is available.');
        active.hand[index]=replacement;
        s.discard.push(id);
        recordTurnEvent(s,'exchange',1);
        log(s,active.name+' exchanged one card and passed.');
      }else{
        recordTurnEvent(s,'pass');
        log(s,active.name+' passed without exchanging cards.');
      }
      advance(s);return;
    }
    requireThat(active.hand.includes(a.id)&&Number.isSafeInteger(a.x)&&Number.isSafeInteger(a.y),'Select a card and an open space.');
    requireThat(!(key(a.x,a.y) in s.board),'That space is occupied.');
    let links=connected(s.board,a.x,a.y,s.options.mode);
    if (s.options.mode==='flexible') links=links.filter(l=>a.links?.includes(l.pos));
    requireThat(links.length,'Connect to at least one neighboring card.');
    const explanation=short(a.text,1200);requireThat(explanation,'Explain your connection before submitting.');
    s.pending={uid:crypto.randomUUID(),startedAt:Date.now(),id:a.id,x:a.x,y:a.y,links,explanation,votes:{},challenge:null,support:null};
    log(s,active.name+' played '+DECK[a.id].name+' · '+explanation);
    s.phase='review';if(s.peerReview)startPeerReview(s.pending);return;
  }
  requireThat(s.phase==='review'&&(who!==s.turn||(a.type==='vote'&&s.pending.challenge)),'Only other players can review this move.');
  const p=s.pending;
  if (a.type==='challenge') {
    requireThat(s.options.challenge&&!p.challenge&&!p.support,'That option is unavailable for this move.');
    requireThat(!s.challengeUsed,'A player has already challenged this round.');
    const message=short(a.text,1200);requireThat(message,'Write your explanation.');
    p.challenge={by:who,text:message};p.uid=crypto.randomUUID();p.votes={};s.challengeUsed=true;
    return;
  }
  requireThat(a.type==='vote','Unknown move.');
  const presenter=p.challenge?.by??s.turn;
  requireThat(who!==presenter,'The other players review your explanation.');
  const selected=p.links.filter(l=>Array.isArray(a.links)&&a.links.includes(l.pos)).map(l=>l.pos);
  requireThat(s.options.mode!=='strict'||!selected.length||selected.length===p.links.length,'Review the whole line in strict mode.');
  if(s.options.fair||s.solo||s.aiRequired){
    const choice=a.choice??(!s.options.fair&&!s.solo?(selected.length?'agree':'unsure'):undefined);
    requireThat(['agree','disagree','unsure'].includes(choice),'Choose a review option.');
    const objection=short(a.text);
    requireThat(choice!=='disagree'||objection.length>=5,'Explain the mathematical objection.');
    requireThat(choice!=='agree'||selected.length,'Choose a connection to accept.');
    p.votes[who]={choice,selected,objection,at:Date.now()};
    log(s,active.name+' · '+({agree:'Agreed',disagree:'Disagreed',unsure:'Not sure'}[choice])+(objection?' · '+objection:''));
    if(Object.keys(p.votes).length===s.players.length-1){
      const votes=Object.values(p.votes).map(v=>Array.isArray(v)?{choice:v.length?'agree':'unsure',selected:v}:v),yes=votes.filter(v=>v.choice==='agree');
      const agreed=p.links.filter(l=>yes.length&&yes.every(v=>v.selected.includes(l.pos)));
      if(s.aiRequired){p.stage='checking';p.objections=votes.filter(v=>v.choice==='disagree').map(v=>v.objection);log(s,'Reviews complete · '+votes.filter(v=>v.choice==='agree').length+' agree, '+votes.filter(v=>v.choice==='disagree').length+' disagree, '+votes.filter(v=>v.choice==='unsure').length+' unsure.');}
      else if(agreed.length&&!votes.some(v=>v.choice==='disagree'))finishReview(s,agreed);
      else {p.stage='dispute';p.objections=votes.filter(v=>v.choice==='disagree').map(v=>v.objection);}
    }return;
  }
  p.votes[who]=selected;
  const voters=s.players.map((_,i)=>i).filter(i=>i!==presenter);
  if (voters.every(i=>Object.hasOwn(p.votes,i))) {if(s.aiRequired){p.stage='checking';p.objections=[];}else finishReview(s,p.links.filter(l=>voters.every(i=>p.votes[i].includes(l.pos))));}
}
export function view(s,me) {
  const {deck,discard,players,hints,learning,tutorAttempts,...shared}=s;
  if(s.opening){
    const {votes,priority,...opening}=s.opening;
    shared.opening={...opening,ballots:Object.keys(votes).length,myVote:votes[me]};
  }
  if(s.peerReview&&s.pending){
    const p=s.pending;
    shared.pending={...p,canAppeal:p.stage==='appeal'&&canAppeal(s,me),voteCount:Object.keys(p.votes).length};
    if(p.stage==='voting')shared.pending.votes=Object.hasOwn(p.votes,me)?{[me]:p.votes[me]}:{};
  }
  if(s.solo&&s.pending?.tutorAssessment){
    shared.pending={...s.pending};
    delete shared.pending.tutorAssessment;
  }
  shared.learning=(learning??[]).map(({attempts,revealed,solution,...lesson})=>({...lesson,attempt:attempts?.[me],solution:attempts?.[me]||revealed?.[me]?solution:undefined,answeredCount:Object.keys(attempts??{}).length}));
  return {...shared,hint:hints?.[me],hintsLeft:Math.max(0,(s.options.hintLimit??3)-(players[me].hintsUsed??0)),rescues:players[me].rescue??0,me,deckCount:deck.length,discardCount:discard.length,hand:players[me].hand,players:players.map(p=>({name:p.name,score:p.score,count:p.hand.length,online:p.token===null||Date.now()-(p.lastSeen??0)<90000}))};
}
