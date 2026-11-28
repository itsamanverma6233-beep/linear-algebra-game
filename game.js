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
  requireThat([30,50].includes(opts.target)&&['strict','adjacent','flexible'].includes(opts.mode),'Choose valid game settings.');
  const modules=[...new Set(opts.modules)].filter(n=>Number.isInteger(n)&&n>=0&&n<8);
  const first=opts.first;
  requireThat(Number.isInteger(first)&&s.players[first],'Choose a starting player.');
  const deck=DECK.map((_,i)=>i).filter(i=>modules.includes(DECK[i].module)&&(!opts.easy||DECK[i].points<=2));
  requireThat(deck.length>=1+s.players.length*6,'Choose more modules to deal six cards to each player and one to the board.');
  s.options={hintLimit:opts.hintLimit??3,fair:opts.fair!==false,coop:!!opts.coop,missions:!!opts.missions,target:opts.target,mode:opts.mode,modules,first,challenge:!!opts.challenge,support:!!opts.support};
  s.discoveries=[];s.appeals=[];s.players.forEach(p=>{p.rescue=1;p.mission=Math.floor(Math.random()*3);});
  s.deck=shuffle(deck);s.board['0,0']=take(s);s.turn=first;
  for (let i=0;i<6;i++) for (let j=0;j<s.players.length;j++) s.players[(first+j)%s.players.length].hand.push(take(s));
  s.phase='play';
}
function log(s,message) {s.log.push(message);s.log=s.log.slice(-30);}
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
}
export function finishReview(s,links) {
  const p=s.pending,active=s.players[s.turn];
  if (!links.length&&p.challenge) {
    p.challenge=null;p.votes={};log(s,'The challenge was declined. Review the original explanation.');return;
  }
  if (links.length) {
    const receiver=p.challenge?.by??s.turn;
    const base=points(p.id,links);
    const total=p.worked&&base>0?Math.ceil(base/2):base;
    const winner=s.players[receiver];
    const goals=[links.some(l=>DECK[l.id].module!==DECK[p.id].module),links.length>=2,DECK[p.id].points===3];
    if(s.options.missions&&!winner.missionDone&&goals[winner.mission]){winner.missionDone=true;award(s,receiver,2);log(s,winner.name+' completed a secret mission (+2).');}
    (s.discoveries??=[]).push({id:p.id,pos:key(p.x,p.y),links:links.map(l=>l.pos),text:p.challenge?.text??p.explanation,by:receiver,total,base});
    award(s,receiver,total);
    if (p.support&&!p.challenge) award(s,p.support.by,2);
    s.board[key(p.x,p.y)]=p.id;
    active.hand.splice(active.hand.indexOf(p.id),1);
    const drawn=take(s);
    if (drawn!==undefined) active.hand.push(drawn);
    log(s,'Accepted · '+s.players[receiver].name+' scored '+total+' with '+DECK[p.id].name+'.'+(p.support&&!p.challenge?' '+s.players[p.support.by].name+' earned 2 for support.':''));
  } else log(s,'Declined · '+active.name+' took '+DECK[p.id].name+' back into hand.');
  advance(s);
}
export function act(s,who,a) {
  requireThat(s.players[who],'Join the table first.');
  const active=s.players[who];
  if (a.type==='start') {
    requireThat(who===0&&s.phase==='lobby','Only the host can start a waiting table.');
    deal(s,a.options);return;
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
    if(a.type==='worked'){requireThat(who===presenter,'The presenter chooses whether to use half credit.');p.worked=true;log(s,active.name+' revealed module examples (half credit).');return;}
    if(a.type==='rescue'){requireThat(who!==presenter&&active.rescue>0&&short(a.text),'Spend a rescue token with a hint.');active.rescue--;p.rescue=short(a.text);log(s,active.name+' offered a rescue hint.');return;}
    if(a.type==='revise'){requireThat(who===presenter&&p.stage==='learn'&&short(a.text,1200),'The presenter can clarify once.');if(p.challenge)p.challenge.text=short(a.text,1200);else p.explanation=short(a.text,1200);p.revised=true;p.stage=null;p.votes={};return;}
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
      const ids=[...new Set(a.ids)];
      requireThat(ids.every(id=>active.hand.includes(id)),'Choose cards from your hand.');
      active.hand=active.hand.filter(id=>!ids.includes(id));
      // Use existing stock first so a newly discarded card only returns when necessary.
      const drawn=[];
      for (const id of ids) {const next=take(s);if(next===undefined) break;drawn.push(next);}
      s.discard.push(...ids);
      while (drawn.length<ids.length) drawn.push(take(s));
      active.hand.push(...drawn);log(s,active.name+' passed and exchanged '+ids.length+' cards.');advance(s);return;
    }
    requireThat(active.hand.includes(a.id)&&Number.isSafeInteger(a.x)&&Number.isSafeInteger(a.y),'Select a card and an open space.');
    requireThat(!(key(a.x,a.y) in s.board),'That space is occupied.');
    let links=connected(s.board,a.x,a.y,s.options.mode);
    if (s.options.mode==='flexible') links=links.filter(l=>a.links?.includes(l.pos));
    requireThat(links.length,'Connect to at least one neighboring card.');
    const explanation=short(a.text,1200);requireThat(explanation,'Explain your connection before submitting.');
    s.pending={id:a.id,x:a.x,y:a.y,links,explanation,votes:{},challenge:null,support:null};
    log(s,active.name+' played '+DECK[a.id].name+' · '+explanation);
    s.phase='review';return;
  }
  requireThat(s.phase==='review'&&(who!==s.turn||(a.type==='vote'&&s.pending.challenge)),'Only other players can review this move.');
  const p=s.pending;
  if (a.type==='support'||a.type==='challenge') {
    requireThat(s.options[a.type]&&!p.challenge&&!p.support,'That option is unavailable for this move.');
    requireThat(a.type!=='challenge'||!s.challengeUsed,'A player has already challenged this round.');
    const message=short(a.text,1200);requireThat(message,'Write your explanation.');
    p[a.type]={by:who,text:message};p.votes={};if(a.type==='challenge')s.challengeUsed=true;
    return;
  }
  requireThat(a.type==='vote','Unknown move.');
  const presenter=p.challenge?.by??s.turn;
  requireThat(who!==presenter,'The other players review your explanation.');
  const selected=p.links.filter(l=>Array.isArray(a.links)&&a.links.includes(l.pos)).map(l=>l.pos);
  requireThat(s.options.mode!=='strict'||!selected.length||selected.length===p.links.length,'Review the whole line in strict mode.');
  if(s.options.fair){
    requireThat(['agree','disagree','unsure'].includes(a.choice),'Choose a review option.');
    const objection=short(a.text);
    requireThat(a.choice!=='disagree'||objection.length>=5,'Explain the mathematical objection.');
    requireThat(a.choice!=='agree'||selected.length,'Choose a connection to accept.');
    p.votes[who]={choice:a.choice,selected,objection};
    log(s,active.name+' '+(a.choice==='disagree'?'disagreed · '+objection:a.choice==='agree'?'agreed':'is unsure')+'.');
    if(Object.keys(p.votes).length===s.players.length-1){
      const votes=Object.values(p.votes),yes=votes.filter(v=>v.choice==='agree');
      const agreed=p.links.filter(l=>yes.length&&yes.every(v=>v.selected.includes(l.pos)));
      if(agreed.length&&!votes.some(v=>v.choice==='disagree'))finishReview(s,agreed);
      else {p.stage='dispute';p.objections=votes.filter(v=>v.choice==='disagree').map(v=>v.objection);}
    }return;
  }
  p.votes[who]=selected;
  const voters=s.players.map((_,i)=>i).filter(i=>i!==presenter);
  if (voters.every(i=>Object.hasOwn(p.votes,i))) finishReview(s,p.links.filter(l=>voters.every(i=>p.votes[i].includes(l.pos))));
}
export function view(s,me) {
  const {deck,discard,players,hints,...shared}=s;
  if(s.pending&&s.options.fair)shared.pending={...s.pending,votes:Object.fromEntries(Object.keys(s.pending.votes).map(i=>[i,true]))};
  return {...shared,hint:hints?.[me],hintsLeft:Math.max(0,(s.options.hintLimit??3)-(players[me].hintsUsed??0)),mission:s.options.missions?players[me].mission:null,missionDone:!!players[me].missionDone,rescues:players[me].rescue??0,me,deckCount:deck.length,discardCount:discard.length,hand:players[me].hand,players:players.map(p=>({name:p.name,score:p.score,count:p.hand.length}))};
}
