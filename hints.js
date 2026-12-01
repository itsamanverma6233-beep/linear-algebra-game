import {requireThat} from './game.js';
import {DECK} from './public/deck.js';
import {lessons} from './public/learn.js';
import {available,connected,MODULES} from './public/rules.js';
import {tutorJson} from './referee.js';

export async function giveHint(s,who,secret,ask=tutorJson){
 requireThat(s.phase==='play'&&s.turn===who,'Hints are available on your turn before placing a card.');
 const player=s.players[who],limit=s.options.hintLimit??3;
 requireThat((player.hintsUsed??0)<limit,'You have used all your hints for this match.');
 const candidates=[];
 for(const pos of available(s.board).slice(0,30)){
   const [x,y]=pos.split(',').map(Number),links=connected(s.board,x,y,s.options.mode);
   for(const id of player.hand)candidates.push({id,x,y,names:links.map(l=>DECK[l.id].name),affinity:links.filter(l=>DECK[l.id].module===DECK[id].module).length-links.length/10});
 }
 candidates.sort((a,b)=>b.affinity-a.affinity);
 let result;
 try{result=await ask([{role:'system',content:'Help a linear algebra learner choose a card placement. Return JSON with index (0-based candidate index) and text containing a small hint and one question to guide their explanation. Check every neighbor connection. Write any matrix as comma-separated bracketed rows such as [[1,2],[3,4]]. Do not give a complete answer.'},{role:'user',content:JSON.stringify(candidates.slice(0,12).map(c=>({card:DECK[c.id].name,neighbors:c.names})))}],secret);
 }catch(error){
   if(!error.providerUnavailable||!candidates.length)throw error;
   const [x,y]=[candidates[0].x,candidates[0].y];
   const neighbor=connected(s.board,x,y,s.options.mode)[0];
   const mod=DECK[neighbor.id].module;
   s.hints??={};s.hints[who]={topic:MODULES[mod],text:lessons[mod][1]};
   return;
 }
 const candidate=candidates[result.index];
 requireThat(Number.isInteger(result.index)&&result.index>=0&&result.index<12&&candidate&&typeof result.text==='string'&&result.text.trim(),'The hint was incomplete. Retry without losing points.');
 player.hintsUsed=(player.hintsUsed??0)+1;player.score-=1;
 s.hints??={};s.hints[who]={id:candidate.id,x:candidate.x,y:candidate.y,text:result.text.slice(0,1100)};
 s.log.push(player.name+' used a hint (−1 point).');
}
