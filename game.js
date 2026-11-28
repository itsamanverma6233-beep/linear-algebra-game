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
  const deck=DECK.map((_,i)=>i).filter(i=>modules.includes(DECK[i].module));
  requireThat(deck.length>=1+s.players.length*6,'Choose more modules to deal six cards to each player and one to the board.');
  s.options={target:opts.target,mode:opts.mode,modules,first,challenge:!!opts.challenge,support:!!opts.support};
  s.deck=shuffle(deck);s.board['0,0']=take(s);s.turn=first;
  for (let i=0;i<6;i++) for (let j=0;j<s.players.length;j++) s.players[(first+j)%s.players.length].hand.push(take(s));
  s.phase='play';
}
function log(s,message) {s.log.push(message);s.log=s.log.slice(-30);}
function award(s,i,n) {
  s.players[i].score+=n;
  if (s.players[i].score>=s.options.target&&!s.crossed.includes(i)) {s.crossed.push(i);s.finishing=true;}
}
function advance(s) {
  s.pending=null;
  s.turn=(s.turn+1)%s.players.length;
  if ((s.finishing&&s.turn===s.options.first)||s.players.every(p=>p.hand.length===0)) {
    s.phase='over';
    const high=Math.max(...s.players.map(p=>p.score));
    const tied=s.players.map((p,i)=>p.score===high?i:-1).filter(i=>i>=0);
    const first=s.crossed.find(i=>tied.includes(i));
    s.winners=first===undefined?tied:[first];
    return;
  }
  if (s.turn===s.options.first) {s.round++;s.challengeUsed=false;}
  s.phase='play';
}
function finishReview(s,links) {
  const p=s.pending,active=s.players[s.turn];
  if (!links.length&&p.challenge) {
    p.challenge=null;p.votes={};log(s,'The challenge was declined. Review the original explanation.');return;
  }
  if (links.length) {
    const receiver=p.challenge?.by??s.turn;
    const total=points(p.id,links);
    award(s,receiver,total);
    if (p.support&&!p.challenge) award(s,p.support.by,2);
    s.board[key(p.x,p.y)]=p.id;
    active.hand.splice(active.hand.indexOf(p.id),1);
    const drawn=take(s);
    if (drawn!==undefined) active.hand.push(drawn);
    log(s,s.players[receiver].name+' scored '+total+' with '+DECK[p.id].name+'.'+(p.support&&!p.challenge?' '+s.players[p.support.by].name+' earned 2 for support.':''));
  } else log(s,active.name+' took '+DECK[p.id].name+' back into hand.');
  advance(s);
}
export function act(s,who,a) {
  requireThat(s.players[who],'Join the table first.');
  const active=s.players[who];
  if (a.type==='start') {
    requireThat(who===0&&s.phase==='lobby','Only the host can start a waiting table.');
    deal(s,a.options);return;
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
  p.votes[who]=selected;
  const voters=s.players.map((_,i)=>i).filter(i=>i!==presenter);
  if (voters.every(i=>Object.hasOwn(p.votes,i))) finishReview(s,p.links.filter(l=>voters.every(i=>p.votes[i].includes(l.pos))));
}
export function view(s,me) {
  const {deck,discard,players,...shared}=s;
  return {...shared,me,deckCount:deck.length,discardCount:discard.length,hand:players[me].hand,players:players.map(p=>({name:p.name,score:p.score,count:p.hand.length}))};
}
