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
  const first=opts.first;
  requireThat(Number.isInteger(first)&&s.players[first],'Choose a starting player.');
  const deck=DECK.map((_,i)=>i).filter(i=>modules.includes(DECK[i].module)&&(!opts.easy||DECK[i].points<=2));
  requireThat(deck.length>=1+s.players.length*6,'Choose more modules to deal six cards to each player and one to the board.');
  s.options={hintLimit:opts.hintLimit??3,fair:opts.fair!==false,coop:!!opts.coop,target:opts.target,mode:opts.mode,modules,first,challenge:!!opts.challenge,support:!!opts.support};
  s.discoveries=[];s.appeals=[];s.players.forEach(p=>{p.rescue=1;});
  s.deck=shuffle(deck);s.board['0,0']=take(s);s.turn=first;
  for (let i=0;i<6;i++) for (let j=0;j<s.players.length;j++) s.players[(first+j)%s.players.length].hand.push(take(s));
  s.phase='play';
  if(!s.solo)s.turnDeadline=Date.now()+120000;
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
export function syncTurnClock(s,now=Date.now()){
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
    p.challenge=null;p.votes={};p.stage=null;p.uid=crypto.randomUUID();delete p.ruling;delete p.reviewJob;log(s,'The challenge was declined. Review the original explanation.');return;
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
    if(p.supportOffer){
      const lesson=s.learning?.find(l=>l.uid===p.uid);
      if(lesson)lesson.pointsAwarded=total;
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
  if(s.phase==='review'&&s.pending.stage){
    const p=s.pending, presenter=p.challenge?.by??s.turn;
    if(a.type==='supportAnswer'||a.type==='skipSupporter'){
      requireThat(p.supportOffer?.by===who,'Only the next player can take the Supporter opportunity.');
      if(a.type==='skipSupporter'){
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
    const message=short(a.text);requireThat(message,'Write a message first.');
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
    s.phase='review';return;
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
  const {deck,discard,players,hints,learning,...shared}=s;
  shared.learning=(learning??[]).map(({attempts,revealed,solution,...lesson})=>({...lesson,attempt:attempts?.[me],solution:attempts?.[me]||revealed?.[me]?solution:undefined,answeredCount:Object.keys(attempts??{}).length}));
  return {...shared,hint:hints?.[me],hintsLeft:Math.max(0,(s.options.hintLimit??3)-(players[me].hintsUsed??0)),rescues:players[me].rescue??0,me,deckCount:deck.length,discardCount:discard.length,hand:players[me].hand,players:players.map(p=>({name:p.name,score:p.score,count:p.hand.length,online:p.token===null||Date.now()-(p.lastSeen??0)<90000}))};
}
