import {moduleTopics,revisionTopics} from './cheatsheet.js';
import {lessons} from './learn.js';
import {DECK} from './deck.js';
import {MODULES,connected,points,available,key} from './rules.js';
import {cardFace} from './card-face.js';
import {studyPlate,bindStudyPlate} from './study-plate.js';
import {inks,emblem,tableEtching} from './atlas.js';
import {formatMatrices} from './math-format.js';

const $=s=>document.querySelector(s);
const app=$('#app'),dialog=$('#dialog');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const math=value=>formatMatrices(value,esc);
const paths={
  book:'M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2z M12 7v14',
  cards:'M7 5h11a2 2 0 0 1 2 2v13H7z M4 16 2 4l11-2',players:'M16 20v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 4a4 4 0 0 1 0 8 M20 20v-2a4 4 0 0 0-3-4 M13 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',plus:'M12 5v14 M5 12h14',join:'M4 12h12 M11 7l5 5-5 5 M16 4h5v16h-5',person:'M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0 M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2',link:'M10 14l4-4 M9 8l2-2a4 4 0 0 1 6 6l-2 2 M15 16l-2 2a4 4 0 0 1-6-6l2-2', layers:'M2 8l10-5 10 5-10 5z M3 12l9 5 9-5 M3 16l9 5 9-5', close:'M6 6l12 12 M18 6 6 18',enter:'M5 8v4a3 3 0 0 0 3 3h10 M14 11l4 4-4 4',check:'M4 12l5 5L20 6',info:'M12 10v7 M12 6v1',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18'};
const icon=(id,size=18)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>';
const color=['#a7d7c9','#edce85','#c6aed9','#edac9e','#9dc6ac','#96c9e5','#e9afc6','#e6b690'];
const btn=(action,label,cls='secondary',extra='')=>'<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const originalPrint=id=>'<img loading="lazy" src="./cards/'+id+'.webp" alt="'+esc(DECK[id].name)+' original printed card">';
const counts=MODULES.map((_,i)=>DECK.filter(c=>c.module===i).length);
const folio=i=>'M'+i;
const samples=['Basis','Orthogonal Vectors','Shear Transformation','Matrix','Span','Projection Matrix','Determinant','Eigenvector'].map(name=>DECK.findIndex(card=>card.name===name));
let spreadIndex=0,exampleMove=false,libPage=0,studyChapter=-1,difficulty='beginner';
const navScroll={};
let filteredIds=[],inspectedId=null,returnToOverview=false,lastTrace='';
const soloHelp={
  beginner:'Play the AI tutor with easier cards and 5 hints.',
  intermediate:'Play the AI tutor across 4 modules with 3 hints.',
  advanced:'Play the AI tutor across all 8 modules with 2 hints.'
};
function navigate(next){
  navScroll[page]=window.scrollY;
  if(next!==page){page=next;render();window.scrollTo(0,navScroll[next]||0);}
}
const args=new URLSearchParams(location.search);
let code=(args.get('room')||'').toUpperCase().slice(0,6),token='',state=null,revision=0,mode=code?'join':'solo',page='play',busy=false,polling=false,lib=-1,search='',lastNotice;
let practiceDrafts={},selectedLessonId='',presenceAt=0;
let tutorPending=false,tutorMessage='';
let skipRequest=null,appealDraft=null,lastSoloRecheck='';
let cheatQuery='';
let name='',selected=null,cell=null,exchanging=false,explanation='',chosenLinks=null,reviewLinks=null,chat='',opts=null,reviewDraft='',responseType='',lastUpdate='',boardPosition=null;
function getSaved(k) {try{return localStorage.getItem('vt:'+k)||'';}catch{return '';}}
function save(k,v) {try{localStorage.setItem('vt:'+k,v);}catch{}}
name=getSaved('name');
const rng=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)));
const makeToken=()=>rng(24).map(n=>n.toString(16).padStart(2,'0')).join('');
function notify(text) {$('#notice').textContent=text;$('#notice').classList.add('visible');clearTimeout(lastNotice);lastNotice=setTimeout(()=>$('#notice').classList.remove('visible'),4700);}
function modal(title,html) {
  $('#dialogBody').innerHTML='<div class="modalhead"><h2 id="modalTitle">'+esc(title)+'</h2>'+btn('close',icon('close'),'iconbtn','aria-label="Close" autofocus')+'</div>'+html;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function guide() {
  modal('How to play', `<div class="play-guide">
    <p class="guide-intro">Connect a card from your hand to an idea on the board. Explain the mathematics in your own words and earn points for an accepted move.</p>
    <section class="guide-section"><h3>Set up your table</h3><p>Practise solo with the AI tutor, or invite 2–6 players. In multiplayer, the host chooses the deck modules, connection mode and target score. The host takes the first turn. Each player gets six private cards.</p><p>Playing as teams? Join once per team under a team name. Teammates share a device, a hand and one vote.</p></section>
    <section class="guide-section"><h3>Your turn</h3><p>You have <strong>two minutes</strong> in multiplayer. Pick a card from your hand, tap an empty space touching the grid horizontally or vertically, and explain how it connects to the highlighted cards.</p>
    <dl class="guide-modes"><dt>Strict</dt><dd>Explain every card along each unbroken line through your space.</dd><dt>Adjacent</dt><dd>Explain only the cards immediately beside your space.</dd><dt>Flexible</dt><dd>Select which neighboring connections you want to claim.</dd></dl></section>
    <section class="guide-example"><h3>A turn you could play</h3><div class="guide-card-pair">${['Square Matrix','Identity Matrix'].map((name,i)=>'<figure>'+cardFace(DECK.findIndex(c=>c.name===name))+'<figcaption>'+(i?'Play from your hand':'On the board')+'</figcaption></figure>').join('')}</div><blockquote>“An identity matrix is square because it has the same number of rows and columns.”</blockquote></section>
    <section class="guide-section"><h3>If you’re stuck</h3><p>Use a hint for one point, or choose <strong>Exchange card and pass</strong> to swap one card for a random replacement and end your turn. If time runs out, you keep your hand and score.</p></section>
    <section class="guide-section"><h3>How the table decides</h3><p>The other players have <strong>45 seconds</strong> to vote privately. Choose <b>Agree</b> if the explanation works, <b>Disagree</b> with a mathematical reason, or <b>Unsure</b> if you can’t judge it. The Move Timeline reveals the reviews together.</p><p>If at least half the reviewers are unsure or silent, or Agree and Disagree are tied, AI checks the submitted explanation and objections. Otherwise, the side with more votes decides.</p><p><b>Appeals.</b> A reviewer who disagreed can appeal an acceptance using their objection. The presenter can appeal a rejection. Each player gets one appeal per match and has 20 seconds to submit it. If AI cannot settle the appeal, the table decision stands. If there was no table decision, the card returns without points.</p></section>
    <section class="guide-section"><h3>Optional rules for multiplayer</h3><div class="guide-option"><h4>Supporter</h4><p>After a rejection, the next player can explain the same placement. If accepted, they earn its points and still get their own turn.</p></div><div class="guide-option"><h4>Pick the Opener</h4><p>After the deal, everyone has the same 20 seconds to select any of three starting cards they could connect to. The most selected card opens the grid. If leaders tie, the earliest submitted ballot containing a leader wins the tie. If that ballot contains several tied cards, its first selected leader wins. With no picks, the game draws an opener. Then the turn clock starts.</p></div></section>
    <section class="guide-section"><h3>Score the move and finish the game</h3><p>An accepted card stays on the board. Its score combines the placed and connected cards’ values with the touching edge bonuses or penalties. You can preview the points before submitting and read a worked example in <b>Learn from this connection</b>.</p><p>When someone reaches the target of <strong>20, 30 or 40 points</strong>, finish the round. The highest score wins. Among tied leaders, the first to reach the target wins. If all hands empty first, the highest score wins.</p></section>
  </div>`);
}
function credits() {
  modal('Credits & license','<div class="prose"><p>The <i>Linear Algebra Card Game</i> was designed by Martijn Boussé, Monica Salvioli, Philippe Dreesen, Max Sondag, Marieke Musegaas and Ralf Peeters at Maastricht University. Original graphic design and artwork by Henrique Athayde.</p><p>Linear Links adapts the 2026 print game for online play. The original cards, rules and this adaptation are shared under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>.</p><p><a href="https://www.linearalgebragame.eu/" target="_blank" rel="noopener">Original game website</a></p></div>');
}
const siteHeader=document.querySelector('.top');
new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',siteHeader.offsetHeight+'px')).observe(siteHeader);
$('#rules').innerHTML=icon('book')+' Rulebook';$('#rules').onclick=guide;$('#credits').onclick=credits;
$('#cheatnav').onclick=()=>navigate('cheatsheet');
$('#playnav').onclick=()=>navigate('play');
$('#decknav').onclick=()=>{returnToOverview=false;navigate('library');};
function moduleList() {
  return MODULES.map((title,i)=>btn('openModule',
    '<span class="seal" style="--paper:'+inks[i]+'">'+emblem(i)+'</span><span class="moduletext"><small>'+folio(i)+' / '+counts[i]+' CARDS</small><strong>'+title+'</strong></span>',
    'module','data-module-index="'+i+'"')).join('');
}
function exampleSpread(){
  const pair=['Square Matrix','Identity Matrix'].map(n=>DECK.findIndex(c=>c.name===n));
  const total=points(pair[1],[{id:pair[0],side:3,step:1}]);
  return '<div class="example-spread"><div class="example-pair">'+pair.map((id,i)=>'<div><small>'+(i?'Play from your hand':'On the table')+'</small>'+btn('inspect',cardFace(id),'printcard','data-id="'+id+'"')+'</div>').join('')+'</div><div class="example-note"><b>'+total+' pts</b><span>An identity matrix is square because it has the same number of rows and columns.</span></div></div>';
}
function spread() {
  const index=offset=>(spreadIndex+offset+samples.length)%samples.length;
  return '<div class="fan">'+[-1,1,0].map(offset=>{
    const id=samples[index(offset)];
    return btn('inspect',cardFace(id),'sample '+(offset<0?'left':offset>0?'right':'front'),'data-id="'+id+'" aria-label="Inspect '+esc(DECK[id].name)+'"');
  }).join('')+'</div>';
}
function home() {
  const modeHelp={solo:soloHelp[difficulty],create:'Host a table and invite up to five other players.',join:'Use the six-character code from your host.'};
  const modeButtons=[['solo','Solo','person'],['create','Host','players'],['join','Join','join']].map(([value,label,symbol])=>
    btn(value+'Tab',icon(symbol,16)+label,mode===value?'selected':'','aria-pressed="'+(mode===value)+'"')).join('');
  app.innerHTML=`<header class="mast"><div><div class="eyeline"><span class="inkline"></span>Linear algebra card game</div><h1>The card <em>table.</em></h1><p>Play a card, explain the connection, and build a grid of mathematical ideas.</p></div>
    <div class="specs"><span>${icon('players')} 1–6 players</span><span>${icon('cards')} ${DECK.length} cards</span></div></header>
   <div class="table-entry"><section class="showtable ${exampleMove?'with-example':''}" aria-label="Interactive card preview">${tableEtching()}
     <div class="table-inset"></div><div class="table-label">${icon('layers',16)} <span>${exampleMove?'Example move':'Deck preview'}</span></div>
     <div class="fan-slot">${exampleMove?exampleSpread():spread()}</div>
     <div class="sample-controls">${btn('sampleMode',icon(exampleMove?'layers':'link',15)+(exampleMove?'Browse cards':'See an example move'),'example-toggle','aria-pressed="'+exampleMove+'"')}<div class="sample-pagination">${btn('prevSample','‹','step','aria-label="Previous sample card"')}<span class="sample-count" aria-live="polite">${String(spreadIndex+1).padStart(2,'0')} / 08</span>${btn('nextSample','›','step','aria-label="Next sample card"')}</div></div>
   </section><section class="seat-form"><div class="eyeline"><span class="inkline"></span>Game setup</div><h2>Take a seat.</h2>
     <div class="mode-switch" role="group" aria-label="Play mode">${modeButtons}</div><p class="mode-help">${modeHelp[mode]}</p>
     <form id="entry"><label>Your name<input id="name" autocomplete="nickname" placeholder="Enter your name" maxlength="24" required value="${esc(name)}"></label>
     ${mode==='join'?'<label>Room code<input id="roomCode" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="6" placeholder="Six-character code" required value="'+esc(code)+'"></label>':''}
     ${mode==='solo'?'<label>Difficulty<select id="difficulty"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>':''}
     <button class="primary full">${icon(mode==='solo'?'cards':mode==='create'?'plus':'join',18)} ${mode==='solo'?'Start solo game':mode==='create'?'Create room':'Join room'}</button></form></section></div>
   <section class="deck-index"><div class="indexhead"><h2 id="deckOverview" tabindex="-1">Explore the deck</h2><span>8 modules</span></div><div class="module-index">${moduleList()}</div></section>`;
  if($('#difficulty'))$('#difficulty').value=difficulty;
  $('#entry').onsubmit=e=>{e.preventDefault();enter();};
}
function chapterControl(i,active,action,detail){
  const title=MODULES[i]||(action==='studyChapter'?'All chapters':'All modules');
  return btn(action,'<span class="rail-code">'+(i<0?'ALL':folio(i))+'</span><span>'+title+'</span><small>'+detail+'</small>',
    'rail-row '+(active?'active':''),'data-module-index="'+i+'" aria-pressed="'+active+'"');
}
function shelfHeader(kicker,title,description,side=''){
  return '<header class="mast"><div><div class="eyeline"><span class="inkline"></span>'+kicker+'</div><h1>'+title+'</h1><p>'+description+'</p></div>'+side+'</header>';
}
function chapterHeading(i,subtitle){
  return '<div class="chapter-title"><div class="seal" style="--paper:'+inks[i]+'">'+emblem(i)+'</div><div><span class="eyeline">'+folio(i)+' / '+subtitle+'</span><h2>'+MODULES[i]+'</h2></div></div>';
}
// Each chapter links its three existing topics to a representative card.
const readingCards=[
  'Matrix','Linear Combination','Linearity','Matrix Equation','Free Variable','Homogeneous System',
  'Standard Matrix of a Linear Transformation','Onto Mapping','Kernel','Invertible Matrix','Determinant','Transpose',
  'Basis','Rank-Nullity Theorem','Coordinate Vector','Eigenvector','Diagonalization','Characteristic Equation',
  'Orthogonal Projection','Gram-Schmidt Process','Best Approximation Theorem','Symmetric Matrix','Orthogonal Diagonalization','Orthogonal Matrix'
];
function readingCard(topic){
  const name=readingCards[revisionTopics.indexOf(topic)],id=DECK.findIndex(c=>c.name===name);
  return id<0?'':btn('inspect',icon('cards',15)+esc(name),'textbtn reading-link','data-id="'+id+'" aria-label="Inspect '+esc(name)+' card"');
}
function cheatSheet() {
  app.innerHTML=shelfHeader('Study / 8 chapters','Revision <em>notes.</em>','Definitions, worked examples and connections across the deck.')+
    '<div class="atlas-layout"><aside class="atlas-nav"><label>Find a topic<input type="search" enterkeyhint="search" id="cheatSearch" placeholder="Rank, inverse, projection…" value="'+esc(cheatQuery)+'"></label><div class="rail-label">Chapters</div><div class="rail-items">'+
    chapterControl(-1,studyChapter===-1,'studyChapter',revisionTopics.length)+MODULES.map((m,i)=>chapterControl(i,i===studyChapter,'studyChapter',String(revisionTopics.filter(t=>t.module===i).length))).join('')+'</div></aside><div class="atlas-content" id="cheatTopics"></div></div>';
  const update=()=>{
    const q=cheatQuery.trim().toLowerCase();
    const topics=revisionTopics.filter(t=>(studyChapter<0||t.module===studyChapter)&&(!q||Object.values(t).join(' ').toLowerCase().includes(q)));
    $('#cheatTopics').innerHTML=(q?'<p class="result-count" role="status">'+topics.length+' matching topics</p>':'')+
      (topics.length?MODULES.map((m,i)=>{
        const items=topics.filter(t=>t.module===i);
        if(!items.length)return '';
        return '<section class="chapter">'+chapterHeading(i,'Revision notes')+(items.some(t=>t.title==='Linear combinations')?studyPlate():'')+items.map(t=>
          '<article class="study-entry"><h3>'+esc(t.title)+'</h3><p>'+math(t.idea)+'</p><div class="formula">'+math(t.formula)+'</div><details class="study-detail"><summary>Worked example &amp; connection</summary><div><p>'+math(t.example)+'</p><p><strong>Connection</strong> '+math(t.connection)+'</p>'+readingCard(t)+'</div></details>'+
          '</article>').join('')+
          btn('openModule','Explore '+m.toLowerCase()+' cards','secondary','data-module-index="'+i+'"')+'</section>';
      }).join(''):'<div class="empty"><h2>No matching topics</h2><p>Try a shorter term or select a chapter.</p></div>');
    bindStudyPlate($('#cheatTopics'));
  };
  $('#cheatSearch').oninput=e=>{cheatQuery=e.target.value;update();};
  update();
}
const pageSize=24;
function library() {
  app.innerHTML=shelfHeader('Collection / '+DECK.length+' cards','Card <em>library.</em>','Find a concept, inspect its scoring edges, or explore a module.',
    '<details class="print-download"><summary>'+icon('book')+' Printable edition</summary><div><p>Print pages 8–17 at actual size for the original cards. The full edition includes rules, a score tracker and blank cards.</p><a href="./LinearAlgebraGame.pdf" download>Download PDF</a></div></details>')+
    '<div class="atlas-layout"><aside class="atlas-nav"><label>Find a card<input id="search" type="search" enterkeyhint="search" placeholder="Concept or card code…" value="'+esc(search)+'"></label><div class="rail-label">Modules</div><div class="rail-items">'+
    chapterControl(-1,lib===-1,'collectionChapter',DECK.length)+MODULES.map((m,i)=>chapterControl(i,lib===i,'collectionChapter',counts[i])).join('')+'</div></aside><div class="atlas-content" id="results"></div></div>';
  $('#search').oninput=e=>{search=e.target.value;libPage=0;showCards();};
  showCards();
}
function showCards() {
  const q=search.trim().toLowerCase();
  const filtered=DECK.map((c,id)=>({c,id})).filter(({c})=>(lib<0||c.module===lib)&&(c.name+' '+c.code).toLowerCase().includes(q));
  filteredIds=filtered.map(entry=>entry.id);
  const start=libPage*pageSize,pageCards=filtered.slice(start,start+pageSize);
  const summary=lib<0?'All modules':MODULES[lib];
  const nav=filtered.length>pageSize?'<div class="paging">'+btn('previousPage','Previous','secondary',libPage?'':'disabled')+'<span>Page '+(libPage+1)+' of '+Math.ceil(filtered.length/pageSize)+'</span>'+btn('nextPage','Next','secondary',start+pageSize>=filtered.length?'disabled':'')+'</div>':'';
  $('#results').innerHTML=(returnToOverview?btn('deckOverview','Back to deck overview','textbtn'):'')+'<div class="indexhead"><h2 id="libraryTitle" tabindex="-1">'+esc(summary)+'</h2><span role="status">'+filtered.length+' cards</span></div>'+
    (lib>=0?'<details class="topic-list"><summary>Topics in this module</summary><ul>'+moduleTopics[lib].map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></details>':'')+
    (filtered.length?MODULES.map((m,i)=>{
      const cards=pageCards.filter(entry=>entry.c.module===i);
      if(!cards.length)return '';
      return '<section class="card-shelf">'+(lib<0?'<h3><span>'+folio(i)+'</span> '+m+'</h3>':'')+'<div class="collection">'+cards.map(({id})=>btn('inspect',cardFace(id),'printcard','data-id="'+id+'"')).join('')+'</div></section>';
    }).join(''):'<div class="empty"><h3>No matching cards</h3><p>Try another name, code or module.</p></div>')+nav;
}
function inspect(id) {
  inspectedId=id;
  const c=DECK[id],edgeNames=['Top','Right','Bottom','Left'];
  const index=page==='library'?filteredIds.indexOf(id):-1;
  const browse=index<0?'':'<div class="paging inspect-paging">'+btn('priorSpecimen','Previous card','secondary',index?'':'disabled')+'<span>'+(index+1)+' / '+filteredIds.length+'</span>'+btn('nextSpecimen','Next card','secondary',index+1<filteredIds.length?'':'disabled')+'</div>';
  modal(c.statement||c.name,'<div class="inspect-layout"><div class="specimen">'+cardFace(id)+'</div><div class="specimen-notes"><span class="eyeline">'+esc(c.code)+'</span><h3>'+MODULES[c.module]+'</h3><p>'+c.points+' base point'+(c.points===1?'':'s')+'</p><h4>Edge bonuses</h4><dl>'+edgeNames.map((n,i)=>'<div><dt>'+n+'</dt><dd>'+(c.pips[i]>0?'+':'')+c.pips[i]+'</dd></div>').join('')+'</dl>'+btn('cardNotes','Read module notes','textbtn','data-module-index="'+c.module+'"')+'</div></div><details class="print-original"><summary>Original printed card</summary>'+originalPrint(id)+'</details>'+browse);
}

function roomTop(title) {
  return '<div class="roomhead"><div><span class="smallcap">Room '+esc(state.code)+'</span><h1>'+esc(title)+'</h1></div>'+btn('invite',icon('link')+' Invite players')+'</div>';
}
function seats() {
  return '<div class="seats">'+state.players.map((p,i)=>'<div class="seat '+(state.phase!=='lobby'&&state.turn===i?'current':'')+'"><span class="avatar" style="--c:'+color[i]+'">'+esc(p.name.slice(0,1).toUpperCase())+'</span><span><strong>'+esc(p.name)+'</strong><small>'+(state.phase!=='lobby'?(p.online?'Online, ':'Away, '):'')+(i===state.me?'You':'Player '+(i+1))+(i===0?', host':'')+'</small></span><b>'+(state.phase==='lobby'?'':p.score+' pts')+'</b></div>').join('')+'</div>';
}
function lobby() {
  const host=state.me===0;opts??=structuredClone(state.options);
  const n=state.players.length, deck=DECK.filter(c=>opts.modules.includes(c.module)).length;
  app.innerHTML=roomTop('Waiting room')+'<div class="gamecolumns"><section class="panel"><div class="sectionheading"><span class="sectionicon">'+icon('players')+'</span><h2>Players</h2><span class="badge">'+n+' / 6</span></div>'+seats()+'<div class="roomcode"><small>ROOM CODE</small><strong>'+esc(state.code)+'</strong>'+btn('invite','Copy invite link')+'</div></section><section class="panel"><h2>Table settings</h2>'+
  (host?`<div class="settings"><div class="filters"><label>Point target<select id="target"><option value="20">20 points (quick game)</option><option value="30">30 points (standard)</option><option value="40">40 points (long game)</option></select></label><label>Connections<select id="gameMode">${['strict','adjacent','flexible'].map(m=>'<option value="'+m+'">'+m[0].toUpperCase()+m.slice(1)+'</option>').join('')}</select></label></div><fieldset><legend>Deck modules</legend><div class="checkgrid">${MODULES.map((m,i)=>'<label><input type="checkbox" data-module="'+i+'" '+(opts.modules.includes(i)?'checked':'')+'>'+esc(m)+'</label>').join('')}</div></fieldset><fieldset><legend>Game options</legend><div class="checkgrid"><label><input type="checkbox" id="support" ${opts.support?'checked':''}>Supporter</label><label><input type="checkbox" id="pickOpener" ${opts.pickOpener?'checked':''}>Pick the Opener</label></div></fieldset><p class="hint lobby-review-note">Table votes decide each move. AI checks ties, low-confidence votes and appeals.</p>${btn('start','Deal the cards','primary full',n<2||deck<n*6+(opts.pickOpener?3:1)?'disabled':'')}<p class="hint">${n<2?'Waiting for another player to join.':deck<n*6+(opts.pickOpener?3:1)?'Add modules for a deck of at least '+(6*n+(opts.pickOpener?3:1))+' cards.':deck+' cards selected (six per player)'}</p></div>`:'<p class="subtext">The host will choose the modules and deal the cards when everyone is ready.</p>')+'</section></div>';
  if(host){$('#target').value=opts.target;$('#gameMode').value=opts.mode;}
}
let openingDraft=new Set();
function openingScreen(){
  const o=state.opening,tie=!!o.leaders,starter=state.me===state.turn;
  const controls=o.cards.map((id,i)=>{
    if(tie&&!o.leaders.includes(id))return '';
    if(tie)return '<div>'+math(DECK[id].name)+' · '+o.counts[i]+(o.counts[i]===1?' vote ':' votes ')+(starter?btn('openerTie','Choose','secondary','data-id="'+id+'" aria-label="Choose '+esc(DECK[id].name)+'"'):'')+'</div>';
    return '<label><input type="checkbox" data-opener="'+id+'" '+((o.myVote??[...openingDraft]).includes(id)?'checked ':'')+(o.myVote?'disabled':'')+'>'+cardFace(id)+'<span>'+esc(DECK[id].name)+'</span></label>';
  }).join('');
  const firstName=esc(state.players[state.turn].name);
  const instruction=tie?(starter?'Choose the opening card. Your first turn starts as soon as you choose.':firstName+' is choosing the opening card and will play first.')+' If time expires, the game draws from the cards below.':(o.myVote?'Your picks are saved.':'Tap the cards you can connect to, then submit. The first submitted pick among tied leaders wins.')+' '+o.ballots+' of '+state.players.length+' ballots received. '+firstName+' plays first.';
  app.innerHTML=roomTop('Pick the Opener')+'<section class="score-strip panel" aria-label="Scoreboard"><h2>Scoreboard</h2>'+seats()+'</section><section class="panel"><div class="sectionheading"><h2>'+(tie?(o.counts.every(n=>n===0)?'No cards selected':'Opening vote tied'):'Which cards can you connect to?')+'</h2><time id="openingClock"></time></div><p>'+instruction+'</p><div class="opener-choices visual-ballot">'+controls+'</div>'+(!tie&&!o.myVote?btn('openerVote','Submit my picks','primary'):'')+'</section>'+hand();
  updateTurnClock();
}
function hand() {
  const active=state.phase==='play'&&state.turn===state.me;
  return '<section class="panel handpanel"><div class="sectionheading"><h2>Your hand</h2><span class="badge">'+state.hand.length+' cards</span></div><p class="subtext">'+(exchanging?'Select one card to replace. Confirm to draw a random replacement and pass your turn.':active?(selected===null?'Choose a card to play.':cell?'Select another card to change your move.':'Choose an open space on the grid.'):'Only you can see these cards.')+'</p><div class="hand">'+state.hand.map(id=>btn(active?'select':'inspect',cardFace(id,{compact:true}),'printcard '+((selected===id)?'picked':''),'data-id="'+id+'" aria-pressed="'+(selected===id)+'"')).join('')+'</div>'+
  (active&&selected!==null?'<div class="inspect-selection"><strong>'+math(DECK[selected].name)+'</strong>'+btn('inspect','Inspect card','textbtn','data-id="'+selected+'"')+'</div>':'')+(active?handActions():'')+'</section>';
}
function handActions(){
  const hasSelection=selected!==null;
  const canExchange=state.deckCount+state.discardCount>0;
  const exchange=exchanging
    ?btn('pass',hasSelection?'Exchange this card and pass':'Select a card to exchange','secondary',hasSelection?'':'disabled')
    :canExchange?btn('exchange','Exchange card and pass','secondary')
      :state.solo?btn('passNoStock','Pass turn','secondary'):btn('exchange','Exchange card and pass','secondary','disabled');
  const hint=btn('hint','Get a hint<small>−1 point, '+state.hintsLeft+' left</small>','secondary',state.hintsLeft?'':'disabled');
  return '<div class="hand-actions">'+exchange+hint+'</div>'+
    (canExchange?'':'<p class="hint">No replacement cards are available.</p>')+
    (exchanging?btn('cancelPass','Cancel exchange','textbtn'):'')+
    (state.hint?'<div class="hintcard"><b>'+(state.hint.topic?esc('Free revision hint · '+state.hint.topic):math(DECK[state.hint.id].name)+' at space ('+state.hint.x+', '+state.hint.y+')')+'</b><p>'+math(state.hint.text)+'</p></div>':'');
}
function drawBoard() {
  const b=state.board,p=state.pending,active=state.phase==='play'&&state.turn===state.me&&!exchanging&&selected!==null;
  const recent=state.discoveries?.at(-1);
  const origin=p?key(p.x,p.y):active&&cell?cell:recent?.pos;
  const preview=active&&cell&&!p;
  const affected=p?p.links.map(l=>l.pos):preview?
    connected(b,...cell.split(',').map(Number),state.options.mode).map(l=>l.pos).filter(pos=>!chosenLinks||chosenLinks.includes(pos)):recent?.links||[];
  const all=[...Object.keys(b),...available(b)];
  const positions=all.map(k=>k.split(',').map(Number)),xs=positions.map(c=>c[0]),ys=positions.map(c=>c[1]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const boardCells=all.map(pos=>{
    const [x,y]=pos.split(',').map(Number),isOrigin=pos===origin;
    const id=isOrigin&&p?p.id:isOrigin&&preview?selected:b[pos];
    const style='style="grid-column:'+(x-xmin+1)+';grid-row:'+(y-ymin+1)+'"';
    if(id!==undefined)return btn('inspect',cardFace(id,{compact:true}),'boardcard '+(isOrigin?'origin ':'')+(affected.includes(pos)?'linked ':'')+(isOrigin&&(preview||p)?'pending':''),'data-id="'+id+'" '+style);
    return btn('cell','<span aria-hidden="true">+</span>'+(active?'<small aria-hidden="true">('+x+', '+y+')</small>':''),'space','aria-label="Place at column '+x+', row '+y+'" data-pos="'+pos+'" '+style+(active?'':' disabled'));
  }).join('');
  const cols=xmax-xmin+1,rows=ymax-ymin+1;
  let threads='';
  if(origin){
    const [x,y]=origin.split(',').map(Number);
    threads=affected.map(pos=>{
      const [tx,ty]=pos.split(',').map(Number);
      return '<path d="M'+(x-xmin+.5)+' '+(y-ymin+.5)+' L'+(tx-xmin+.5)+' '+(ty-ymin+.5)+'"/>';
    }).join('');
  }
  const traceKey=[origin,affected.join('/'),recent?.pos].join('|');
  const changed=traceKey!==lastTrace;lastTrace=traceKey;
  return '<section class="boardpanel"><div class="boardtop"><h2>'+icon('grid',16)+' Playing grid</h2><span>'+Object.keys(b).length+' on table · '+state.deckCount+' in draw pile</span></div><div class="boardscroll" id="boardscroll"><div class="boardwrap"><div class="board" style="--cols:'+cols+';--rows:'+rows+'">'+(threads?'<svg class="threads '+(changed?'fresh':'')+'" viewBox="0 0 '+cols+' '+rows+'" preserveAspectRatio="none" aria-hidden="true">'+threads+'</svg>':'')+boardCells+'</div></div></div><div class="board-caption">'+(preview?'Proposed connection':p?'Connection under review':recent?'Latest accepted connection':active?'Choose an open space':'Place cards along a row or column')+'</div></section>';
}
function placement() {
  if(!cell||selected===null||exchanging||state.phase!=='play'||state.turn!==state.me)return '';
  const [x,y]=cell.split(',').map(Number),links=connected(state.board,x,y,state.options.mode);
  chosenLinks??=links.map(l=>l.pos);
  return '<section class="panel placement-panel"><div class="sectionheading"><h2 id="explainTitle" tabindex="-1">Explain your connection</h2>'+btn('changeSpace','Change space','textbtn')+'</div><p class="subtext"><b>'+esc(DECK[selected].name)+'</b> connects to</p>'+linkList(links,state.options.mode==='flexible'?'chosen':'',chosenLinks)+'<label>Your explanation<textarea id="explain" maxlength="1200" placeholder="State one valid link to each connected card…">'+esc(explanation)+'</textarea></label><div class="actions">'+btn('play','Submit for review','primary')+'<span class="hint">'+points(selected,links.filter(l=>chosenLinks.includes(l.pos)))+' possible points</span></div></section>';
}
function linkList(links,which,chosen) {
  return '<div class="links">'+links.map(l=>which?'<label><input type="checkbox" data-links="'+which+'" value="'+l.pos+'" '+(chosen.includes(l.pos)?'checked':'')+'>'+esc(DECK[l.id].name)+'</label>':'<span>'+esc(DECK[l.id].name)+'</span>').join('')+'</div>';
}
function reviewEditor(kind) {
  const fields={
    agreement:['Reason for agreeing (optional)','Add a comment, or leave this blank.','Confirm agreement',500],
    objection:['Why do you disagree?','Point out a false claim, missing condition, or counterexample.','Submit disagreement',500],
    appealMove:['Your mathematical objection','Point out a false claim, missing condition, or counterexample.','Send appeal to AI',500],
    revise:['Your revised explanation','Explain how the cards connect.','Submit revision',1200],
    supportAnswer:['Your explanation','Explain how the placed card connects to the grid.','Submit explanation',1200],
    challenge:['Your alternative explanation','Explain how the cards connect.','Submit challenge',1200],
    rescue:['Hint for the presenter','Give them a useful next step.','Send hint',500]
  };
  const [label,placeholder,submit,maxLength]=fields[kind];
  return '<div class="review-editor"><label>'+label+'<textarea id="response" maxlength="'+maxLength+'" placeholder="'+placeholder+'">'+esc(reviewDraft)+'</textarea></label><p class="inline-error" id="responseError" role="alert"></p><div class="actions">'+btn('submitResponse',submit,'primary')+btn('cancelResponse','Cancel')+'</div></div>';
}
function skipControl(type,player) {
  const name=esc(state.players[player].name),isReview=type==='skipReviewer';
  const label=isReview?'Skip '+name+'’s review':'Skip '+name+'’s turn';
  const attrs='data-player="'+player+'"';
  if(skipRequest?.type!==type||skipRequest.player!==player)return btn(type,label,'textbtn',attrs);
  const description=isReview?name+' will be marked Unsure for this move.':name+' keeps their cards and score. Play moves to the next player.';
  return '<section class="review-editor inline-confirm" aria-label="'+label+'"><p>'+description+'</p><p class="inline-error" id="skipError" role="alert"></p><div class="actions">'+btn('confirmSkip',label,'primary','id="confirmSkip"')+btn('cancelSkip','Cancel')+'</div></section>';
}
function appealControls(appeal){
  if(state.me!==0)return '';
  if(appealDraft?.key!==JSON.stringify(appeal))return '<div class="actions">'+btn('uphold','Award points')+btn('dismiss','Close without points')+'</div>';
  const label=appealDraft.accept?'Award points':'Close without points';
  return '<div class="review-editor"><label>Reference and mathematical reason<textarea id="appealReason" maxlength="500" placeholder="Name the textbook or referee and explain the ruling.">'+esc(appealDraft.text)+'</textarea></label><p class="inline-error" id="appealError" role="alert"></p><div class="actions">'+btn('submitAppeal',label,'primary')+btn('cancelAppeal','Cancel')+'</div></div>';
}
function showInlineError(id,message){
  const field=document.getElementById(id);
  if(field)field.textContent=message;
  else notify(message);
}
function peerReviewPanel(p) {
  const presenter=p.supportOffer?.text?p.supportOffer.by:p.challenge?.by??state.turn;
  const voted=Object.hasOwn(p.votes,state.me),canVote=state.me!==presenter&&!voted;
  const heading={voting:'Review the connection',appeal:'Table decision pending',checking:'AI is checking this connection'}[p.stage];
  const explanation=p.supportOffer?.text??p.challenge?.text??p.explanation;
  let controls='';
  if(p.stage==='voting'){
    controls='<p class="hint">'+p.voteCount+' of '+(state.players.length-1)+' reviews received. Votes and comments appear when review closes.'+(voted?' Your vote is recorded.':'')+'</p>'+
      (canVote&&!responseType?'<div class="actions">'+btn('approve','Agree','primary')+btn('reject','Disagree')+btn('unsure','Unsure')+'</div>':'')+
      (canVote&&!p.supportOffer&&!p.challenge&&state.options.challenge&&!state.challengeUsed&&!responseType?btn('challenge','Challenge explanation','textbtn'):'')+
      (canVote&&['agreement','objection','challenge'].includes(responseType)?reviewEditor(responseType):'');
  }else if(p.stage==='appeal'){
    controls='<p>'+esc(p.tableRuling.verdict==='verified'?'The table voted to accept.':'The table voted to reject.')+' The result becomes final when the appeal window closes.</p>'+
      (p.canAppeal?(responseType==='appealMove'?reviewEditor('appealMove'):btn('appealMove',p.votes[state.me]?.choice==='disagree'?'Appeal with my objection':'Appeal the decision','primary')):'');
  }else controls='<p role="status">'+esc(p.aiTrigger)+'. The result will appear in the Move Timeline.</p>';
  return '<section class="panel review-panel peer-panel" data-stage="'+esc(p.stage)+'"><div class="sectionheading"><h2>'+heading+'</h2><time id="reviewClock"></time></div><p><strong>'+esc(state.players[presenter].name)+'</strong> submitted '+esc(DECK[p.id].name)+'.</p><blockquote>'+math(explanation)+'</blockquote>'+linkList(p.links)+controls+'</section>';
}
function review() {
  const p=state.pending,presenter=p.challenge?.by??state.turn,canVote=state.me!==presenter;
  if(state.peerReview&&p.stage!=='supporter')return peerReviewPanel(p);
  if(p.supportOffer)return supporterReview(p);
  if(state.solo&&state.turn===0){
    return '<section class="panel review-panel"><h2>Tutor review</h2><blockquote>'+math(p.explanation)+'</blockquote>'+(p.stage?'<p>'+math(briefReview({reason:state.feedback}))+'</p><p>'+math(lessons[DECK[p.id].module][1])+'</p>'+(p.aiError?btn('soloNext','Retry feedback','primary'):responseType==='revise'?reviewEditor('revise'):btn('revise','Try a revised explanation','primary')):btn('soloNext','Get tutor feedback','primary'))+btn('soloSkip','Withdraw card')+'</section>';
  }
  if(state.solo) return soloOpponentReview(p);
  if(p.stage==='checking'){return '<section class="panel review-panel" role="status"><h2>AI is checking this answer</h2><p class="subtext">Checking the explanation, every claimed connection and all objections. Points are pending. You can continue discussing the question.</p><blockquote>'+math(p.challenge?.text??p.explanation)+'</blockquote>'+(p.reviewJob?.expires<Date.now()?btn('referee','Resume interrupted review','primary'):'<p class="hint">The result and learning example will appear for everyone.</p>')+'</section>';}
  if(p.stage){
    const ids=[p.id,...p.links.map(l=>l.id)],modules=[...new Set(ids.map(id=>DECK[id].module))];
    return '<section class="panel learning review-panel"><h2>'+(p.stage==='learn'?'Learn together':'Resolve the dispute')+'</h2><p>'+esc(DECK[p.id].name)+' with '+p.links.map(l=>esc(DECK[l.id].name)).join(', ')+'</p><blockquote>'+math(p.challenge?.text??p.explanation)+'</blockquote>'+
      (p.aiError?'<p>'+esc(p.aiError)+'</p><p class="hint">You can retry AI review or use the table’s existing votes. A connection needs a majority of reviewers to earn points.</p>':'')+(p.objections?.map(o=>'<p><strong>Objection</strong> '+math(o)+'</p>').join('')||'<p>The table requested help.</p>')+
      modules.map(m=>'<details><summary>'+MODULES[m]+' hint</summary><p>'+math(lessons[m][0]+' '+lessons[m][1])+'</p>'+(p.worked?'<blockquote>'+math(lessons[m][2])+'</blockquote>':'')+'</details>').join('')+
      '<p><a href="https://textbooks.math.gatech.edu/ila/" target="_blank" rel="noopener">Consult Interactive Linear Algebra</a></p>'+
      (p.rescue?'<blockquote><strong>Rescue hint</strong><br>'+math(p.rescue)+'</blockquote>':'')+
      (p.ruling?'<blockquote><strong>AI referee</strong><br>'+esc(p.ruling.verdict)+' — '+math(briefReview(p.ruling))+'</blockquote>':'')+
      '<div class="actions">'+(!p.worked&&state.me===presenter?btn('worked','Reveal module examples (half credit)'):'')+
      (state.me!==presenter&&state.rescues?btn('rescue','Spend rescue token'):'')+
      (p.aiError?btn('referee','Retry AI review','primary'):'')+
      (p.aiError&&state.me===presenter?btn('tableDecision','Finish with table votes'):'')+
      (state.me===presenter?(p.stage==='learn'||p.ruling?.verdict==='unresolved'?btn('revise','Revise explanation','primary'):'')+btn('defer','Save appeal and continue'):'')+'</div>'+(['revise','rescue'].includes(responseType)?reviewEditor(responseType):'')+'</section>';
  }
  const voted=Object.hasOwn(p.votes,state.me);
  reviewLinks??=p.links.map(l=>l.pos);
  const extras=p.challenge||p.support;
  return '<section class="panel review-panel"><div class="sectionheading"><h2>Review the connection</h2><span class="badge">'+points(p.id,p.links)+' possible pts</span></div><p><b>'+esc(state.players[state.turn].name)+'</b> played <b>'+esc(DECK[p.id].name)+'</b>.</p><blockquote>'+math(p.explanation)+'</blockquote>'+(extras?'<p><b>'+esc(state.players[extras.by].name)+'</b> '+(p.challenge?'challenges':'supports')+' this explanation.</p><blockquote>'+math(extras.text)+'</blockquote>':'')+
  linkList(p.links,canVote&&!voted&&state.options.mode!=='strict'?'review':'',reviewLinks)+
  (canVote&&!voted&&!responseType?'<div class="actions">'+btn('approve',state.options.mode==='strict'?'Accept explanation':'Accept selected connections','primary')+btn('reject',state.options.fair?'Disagree':'Decline')+btn('unsure','Unsure')+'</div>':'')+
  '<p class="hint">Every answer is checked by AI after the reviews. '+(voted?'Your vote is recorded. ':'')+Object.keys(p.votes).length+' of '+(state.players.length-1)+' reviews received.</p>'+
  (state.me===0?state.players.map((player,i)=>i!==presenter&&!Object.hasOwn(p.votes,i)&&(!player.online||Date.now()-(p.startedAt??Date.now())>120000)?skipControl('skipReviewer',i):'').join(''):'')+
  (state.me!==state.turn&&!extras?'<div class="actions">'+(state.options.challenge&&!state.challengeUsed?btn('challenge','Challenge explanation','textbtn'):'')+'</div>':'')+
  (responseType&&!voted?reviewEditor(responseType):'')+'</section>';
}
function supporterReview(p){
  const supporter=p.supportOffer,eligible=state.me===supporter.by;
  const placer=esc(state.players[state.turn].name),name=esc(state.players[supporter.by].name);
  const originalCard=esc(DECK[p.id].name),neighbors=p.links.map(l=>esc(DECK[l.id].name)).join(', ');
  const waiting=p.stage==='supporter';
  const headline=waiting?(eligible?'Supporter opportunity':'Awaiting supporter'):'Checking the Supporter explanation';
  const cards='<div class="support-card-pair"><div><small>Placed by '+placer+'</small><strong>'+originalCard+'</strong></div><div><small>Already on the grid</small><strong>'+neighbors+'</strong></div></div>';
  const original='<p class="subtext"><strong>Previous explanation</strong></p><blockquote>'+math(p.explanation)+'</blockquote>'+(supporter.reason?'<p>'+math(briefReview({reason:supporter.reason}))+'</p>':'');
  let controls='';
  if(waiting){
    if(eligible)controls=(responseType==='supportAnswer'?reviewEditor('supportAnswer'):'<div class="actions">'+btn('explainSupport','Explain this connection','primary')+btn('skipSupporter','Start my turn')+'</div>');
    else controls='<p class="hint">'+name+' can explain this placement or start their own turn.</p>';
  }else{
    controls='<blockquote>'+math(supporter.text)+'</blockquote>';
    if(p.aiError)controls+='<p role="status">'+esc(p.aiError)+'</p>';
    if(eligible&&(p.aiError||p.reviewJob?.expires<Date.now()))controls+='<div class="actions">'+btn('referee','Retry review','primary')+btn('skipSupporter','Start my turn')+'</div>';
  }
  return '<section class="panel review-panel supporter-panel"><div class="sectionheading"><h2>'+headline+'</h2>'+(waiting?'<span class="badge">'+points(p.id,p.links)+' points available</span><time id="supportClock"></time>':'')+'</div>'+cards+(waiting?original:'')+controls+'</section>';
}
function soloOpponentReview(p) {
  const answer='<p>'+esc(DECK[p.id].name)+' with '+p.links.map(l=>esc(DECK[l.id].name)).join(', ')+'</p><blockquote>'+math(p.explanation)+'</blockquote>';
  let controls;
  if(p.stage==='checking'){
    controls='<p role="status">Checking the answer'+(p.objections?.length?' and your objection':'')+'…</p>';
    if(p.reviewJob?.expires<Date.now())controls+=btn('referee','Resume review','primary');
  }else if(p.ruling?.verdict==='unresolved'){
    controls='<p role="status">Rechecking the submitted connection…</p>';
  }else if(p.stage){
    controls='<p>'+math(p.aiError||briefReview(p.ruling))+'</p><div class="actions">'+(p.aiError?btn('referee','Retry review','primary'):'')+btn('skipSoloReview','Continue without points')+'</div>';
  }else if(responseType==='objection'){
    controls=reviewEditor('objection');
  }else{
    controls='<div class="actions">'+btn('approve','Accept','primary')+btn('reject','Decline')+'</div>';
  }
  return '<section class="panel review-panel"><h2>Review the AI’s answer</h2>'+answer+controls+'</section>';
}
function briefReview(review) {
  const reason=review?.summary?.trim()||(review?.reason||'').split('\n')[0];
  return reason.match(/^.*?[.!?](?=\s|$)/)?.[0]??reason;
}
function reviewResult(verdict) {
  return verdict==='verified'?['Accepted','accepted']:verdict==='incorrect'?['Rejected','declined']:['AI couldn’t verify','pending'];
}
function publicReviews(entry){
  if(!entry.reviews?.length)return '';
  return '<ul class="public-reviews">'+entry.reviews.slice().sort((a,b)=>(a.at??0)-(b.at??0)).map(v=>{
    const label={agree:'Agreed',disagree:'Disagreed',unsure:'Unsure',absent:'No vote'}[v.choice]||'Reviewed';
    return '<li class="review-choice '+esc(v.choice)+'"><b>'+esc(state.players[v.by]?.name)+'</b><span class="review-label">'+label+'</span>'+(v.reason?'<div>'+math(v.reason)+'</div>':'')+'</li>';
  }).join('')+'</ul>';
}
function timeline() {
  const pending=state.pending,records=state.learning??[];
  const live=pending?{
    uid:pending.uid,createdAt:pending.startedAt,by:pending.supportOffer?.text?pending.supportOffer.by:pending.challenge?.by??state.turn,
    placedBy:pending.supportOffer?.text?state.turn:undefined,
    card:DECK[pending.id].name,neighbors:pending.links.map(l=>DECK[l.id].name),
    submitted:pending.supportOffer?.text??pending.challenge?.text??pending.explanation,
    votesHidden:state.peerReview&&pending.stage==='voting',
    voteTotals:state.peerReview&&['appeal','checking'].includes(pending.stage)?Object.values(pending.votes).reduce((counts,v)=>({...counts,[v.choice]:(counts[v.choice]??0)+1}),{}):undefined,
    appeal:pending.appeal,
    reviews:Object.entries(pending.votes).map(([by,v])=>({
      by:Number(by),at:v.at,choice:Array.isArray(v)?(v.length?'agree':'unsure'):v.choice,reason:v.objection||''
    })),
    waiting:pending.stage==='supporter'?'Awaiting supporter':pending.stage==='appeal'?(pending.tableRuling.verdict==='verified'?'Table vote favors acceptance · Appeal window open':'Table vote favors rejection · Appeal window open'):pending.aiTrigger?'AI review · '+pending.aiTrigger:pending.aiError?'AI review interrupted. Retry is available.':pending.stage==='checking'?'AI is checking the answer and objections…':'Waiting for player reviews…'
  }:null;
  const entries=records.map(record=>record.uid===live?.uid?{...record,reviews:live.reviews}:record);
  if(live&&!records.some(record=>record.uid===live.uid))entries.push(live);
  entries.push(...(state.turnEvents??[]));
  if(!entries.length)return '<p class="hint">Submissions, reviews, exchanges and passes will appear here.</p>';
  return entries.sort((a,b)=>(b.createdAt??0)-(a.createdAt??0)).map(entry=>{
    if(entry.kind==='opener'){
      const why=entry.method==='earliest'?'Tied for most picks · Selected first on the earliest qualifying ballot':entry.method==='noPicks'?'No picks submitted · Drawn at random':entry.method==='starter'?esc(state.players[entry.by].name)+' broke the tie':entry.method==='timeout'?'Drawn from the tied cards after timeout':'Most players selected this card';
      return '<article class="move-entry"><strong>Opening card · '+math(DECK[entry.card].name)+'</strong><p>'+why+'</p><p class="hint">'+entry.cards.map((id,i)=>math(DECK[id].name)+' · '+entry.counts[i]).join(' / ')+'</p></article>';
    }
    if(entry.kind){
      const name=state.players[entry.by]?.name||'Player';
      const text=entry.kind==='exchange'?'exchanged '+entry.count+' card'+(entry.count===1?'':'s')+' and passed':entry.kind==='timeout'?'ran out of time and passed':entry.kind==='skipped'?'had their turn skipped':'passed their turn';
      return '<article class="move-entry turn-event"><strong>'+esc(name)+'</strong> '+text+'<p class="hint">Round '+entry.round+(entry.kind==='exchange'?' (replacement drawn)':entry.kind==='timeout'?' (cards and score kept)':' (cards kept)')+'</p></article>';
    }
    const [label,tone]=entry.verdict?(entry.decisionBy&&entry.verdict==='unresolved'?['Unresolved','pending']:reviewResult(entry.verdict)):['Submitted','submitted'];
    const name=state.players[entry.by]?.name||'Player',reason=briefReview(entry);
    const source=entry.placedBy===undefined?'':' explained a card placed by '+esc(state.players[entry.placedBy].name);
    const awarded=entry.pointsAwarded===undefined?'':'<p class="timeline-reason">'+esc(name)+' earned '+entry.pointsAwarded+' points.</p>';
    const decision=entry.verdict?'<div class="ai-decision '+tone+'"><strong>'+label+(entry.decisionBy==='table'?' by table vote':tone==='pending'?'':' by AI')+'</strong>'+(reason?'<p class="timeline-reason">'+math(reason)+'</p>':'')+awarded+'</div>':'<p class="hint timeline-waiting" role="status">'+esc(entry.waiting)+'</p>';
    const counts=entry.voteTotals;
    const totals=counts?'<p class="hint">'+(counts.agree||0)+' Agree · '+(counts.disagree||0)+' Disagree · '+(counts.unsure||0)+' Unsure'+(counts.absent?' · '+counts.absent+' No vote':'')+'</p>':'';
    const appeal=entry.appeal?'<p class="timeline-reason"><strong>'+esc(state.players[entry.appeal.by]?.name)+' appealed</strong> · '+math(entry.appeal.text)+'</p>':'';
    const appealStatus=entry.appealStatus?'<p class="hint">'+esc(entry.appealStatus)+'</p>':'';
    return '<article class="move-entry"><strong>'+esc(name)+(source||' submitted')+'</strong>'+(entry.card?'<p class="timeline-concepts">'+math(entry.card)+' with '+entry.neighbors.map(math).join(', ')+'</p>':'')+'<p class="timeline-answer">'+math(entry.submitted)+'</p>'+totals+(entry.votesHidden?'':publicReviews(entry))+appeal+decision+appealStatus+(entry.supportOutcome?'<p class="hint timeline-waiting">'+esc(entry.supportOutcome)+'</p>':'')+'</article>';
  }).join('');
}
function practicePanel(lesson) {
  if(state.solo||!lesson.question)return '';
  const attrs='data-lesson="'+esc(lesson.uid)+'"';
  const answer=practiceDrafts[lesson.uid]??lesson.attempt?.text??'';
  return '<details data-panel="practice-'+esc(lesson.uid)+'"><summary>Optional practice question</summary><p>'+math(lesson.question)+'</p><label>Your private answer<textarea id="practiceAnswer" '+attrs+' maxlength="1200">'+esc(answer)+'</textarea></label><div class="actions">'+btn('practice','Submit &amp; compare','primary',attrs)+btn('revealPractice','Show worked solution','secondary',attrs)+'</div>'+(lesson.solution?'<blockquote>'+math(lesson.solution)+'</blockquote>':'')+'</details>';
}
function lessonFallback(lesson) {
  const modules=[...new Set([lesson.cardId,...(lesson.neighborIds??[])].map(id=>DECK[id]?.module).filter(m=>m!==undefined))];
  const loading=lesson.teachingJob?.expires>Date.now();
  const examples=modules.map(m=>'<details><summary>'+esc(MODULES[m])+' revision example</summary><h3>Theory</h3><p>'+math(lessons[m][0])+'</p><h3>Worked example</h3><div class="lesson-example">'+math(lessons[m][2])+'</div></details>').join('');
  return '<p>'+esc(loading?'Preparing the theory and worked example…':lesson.teachingError||'The AI worked example is unavailable.')+'</p>'+examples+(loading?'':btn('retryLesson','Retry learning example','secondary','data-lesson="'+esc(lesson.uid)+'"'));
}
function builtInLesson(lesson){
  const cards=[lesson.cardId,...(lesson.neighborIds??[])].map(id=>DECK[id]).filter(Boolean);
  const modules=[...new Set(cards.map(c=>c.module))];
  const topics=modules.map(m=>revisionTopics.filter(t=>t.module===m).find(t=>cards.some(c=>t.title.toLowerCase().includes(c.name.toLowerCase())))??revisionTopics.find(t=>t.module===m)).filter(Boolean);
  return '<div class="connection-lesson-content"><div><h3>Theory</h3>'+cards.map(c=>c.statement&&c.statement!==c.name?'<p>'+math(c.statement)+'</p>':'').join('')+topics.map(t=>'<p><strong>'+esc(t.title)+'</strong> · '+math(t.idea+' '+t.connection)+'</p>').join('')+'</div>'+
    (topics[0]?'<div><h3>Worked example</h3><div class="lesson-example">'+math(topics[0].example)+'</div></div>':'')+'</div>';
}
function learningPanel() {
  const records=state.learning??[];
  const pending=state.pending,live=pending&&!records.some(l=>l.uid===pending.uid)?{uid:pending.uid,cardId:pending.id,neighborIds:pending.links.map(l=>l.id),card:DECK[pending.id].name,neighbors:pending.links.map(l=>DECK[l.id].name),builtIn:true}:null;
  if(!records.length&&!live){
    const cardId=Object.values(state.board)[0];
    return '<section class="panel lesson-panel connection-lesson"><h2>Learn from this connection</h2><p class="subtext">Review the starting card while you look for a connection.</p>'+builtInLesson({cardId})+'</section>';
  }
  const list=live?[...records,live]:records,lesson=list.find(l=>l.uid===selectedLessonId)||list.at(-1);
  const options=list.map((record,index)=>({record,index})).reverse().map(({record,index})=>
    '<option value="'+esc(record.uid)+'" '+(record.uid===lesson.uid?'selected':'')+'>'+esc(record.card)+' with '+record.neighbors.map(esc).join(', ')+(record.round?' (Round '+record.round+')':' (Lesson '+(index+1)+')')+'</option>'
  ).join('');
  return '<section class="panel lesson-panel connection-lesson"><h2>Learn from this connection</h2>'+
    (list.length>1?'<label>Choose a connection<select id="lessonSelect">'+options+'</select></label>':'')+
    '<p class="lesson-concepts"><strong>'+math(lesson.card)+'</strong> with '+lesson.neighbors.map(math).join(', ')+'</p>'+
    (lesson.builtIn?builtInLesson(lesson):lesson.unavailable?lessonFallback(lesson):
      '<div class="connection-lesson-content"><div><h3>Theory</h3><p>'+math(lesson.explanation)+'</p></div><div><h3>Worked example</h3><div class="lesson-example">'+math(lesson.example)+'</div></div></div>'+practicePanel(lesson))+'</section>';
}
function updateTurnClock(){
  const openingClock=$('#openingClock');
  if(openingClock){openingClock.textContent=(state.opening.leaders?'Tie-break · ':'Voting · ')+Math.max(0,Math.ceil((state.opening.deadline-Date.now())/1000))+'s left';return;}
  const supportClock=$('#supportClock');
  const reviewClock=$('#reviewClock'),clock=reviewClock||supportClock||$('#turnClock');
  if(!clock)return;
  const deadlines={voting:state.pending?.reviewDeadline,appeal:state.pending?.appealDeadline,checking:state.pending?.aiDeadline};
  const deadline=reviewClock?deadlines[state.pending.stage]:supportClock?state.pending.supportOffer.expires:state.turnDeadline;
  const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' left';
  clock.classList.toggle('urgent',seconds<=15);
}
setInterval(updateTurnClock,500);
function finalStandings(){
  const ranked=[...state.players].sort((a,b)=>b.score-a.score);
  return '<section class="panel standings"><div class="eyeline">Round '+state.round+'</div><h2>Table standings</h2><ol>'+ranked.map(p=>'<li><strong>'+esc(p.name)+'</strong><span>'+p.score+' pts</span></li>').join('')+'</ol></section>';
}
function game() {
  const over=['settle','over'].includes(state.phase),turn=state.players[state.turn];
  const matchTitle=over?'Final scores':'Round '+state.round;
  const turnLabel=state.phase==='review'?'Table review':state.me===state.turn?'Your turn':turn.name+'’s turn';
  let turnHeading;
  if(over){
    let result='Pending final review';
    if(state.phase!=='settle'){
      result=state.options.coop?'Team total '+state.players.reduce((sum,p)=>sum+p.score,0)+' / '+state.options.target:
        esc(state.winners.map(i=>state.players[i].name).join(' & '))+(state.winners.length===1?' wins!':' share the win!');
    }
    turnHeading='<section class="winner"><span class="smallcap">Game complete</span><h2>'+result+'</h2>'+btn('new','Return to game setup')+'</section>';
  }else{
    turnHeading='<div class="turnbar"><b>'+esc(turnLabel)+'</b><span>'+state.options.mode+', '+state.options.target+' pts'+(state.finishing?' (final round)':'')+'</span></div>';
  }
  const turnTools=over?finalStandings():(state.phase==='review'?review():placement())+hand();
  const messages=state.chat.length?state.chat.map(m=>
    '<article class="chat-message'+(m.who===state.me?' own-message':'')+'"><strong>'+esc(state.players[m.who].name)+'</strong><p>'+math(m.text)+'</p></article>'
  ).join(''):'<p class="hint">Ask a question or discuss a connection.</p>';
  app.innerHTML=roomTop(matchTitle)+
    '<section class="score-strip panel" aria-label="Scoreboard"><h2>Scoreboard</h2>'+seats()+'</section>'+
    '<div class="gamecolumns inplay"><div class="flow">'+turnHeading+drawBoard()+'</div><aside class="flow turn-tools">'+turnTools+'</aside></div>'+
    '<div class="table-records"><aside class="flow table-log"><details class="panel compact-panel" data-panel="discussion"><summary>Table discussion</summary>'+
    '<div class="messages">'+messages+'</div><form id="chatForm"><input aria-label="Table message" id="chat" enterkeyhint="send" maxlength="500" placeholder="Message the table" value="'+esc(chat)+'"><button class="secondary">Send</button></form></details></aside></div>';
  const side=app.querySelector('.table-log');
  if(state.phase==='play'&&!state.solo&&state.turnDeadline){
    app.querySelector('.turnbar').insertAdjacentHTML('beforeend','<time id="turnClock" title="Turn passes at zero"></time>');
  }
  updateTurnClock();

  if(state.me===0&&state.phase==='play'&&state.turn!==0&&!state.players[state.turn].online)app.querySelector('.turnbar').insertAdjacentHTML('afterend',skipControl('skipTurn',state.turn));
  app.querySelector('.table-records').insertAdjacentHTML('beforeend',learningPanel());
  if(state.solo){
    const discussion=$('#chatForm').closest('details');discussion.querySelector('summary').textContent='Ask your AI tutor';$('#chat').placeholder='Ask for a hint or example';
    
    const tutorForm=$('#chatForm');
    tutorForm.insertAdjacentHTML('beforebegin','<div class="tutor-prompts">'+['Explain my last connection','Give me a small example'].filter((_,i)=>i||state.learning?.length).map(prompt=>btn('tutorPrompt',esc(prompt),'secondary','data-prompt="'+esc(prompt)+'"')).join('')+'</div>');
    tutorForm.insertAdjacentHTML('afterend','<p id="tutorStatus" role="status" class="hint">'+esc(tutorPending?'Tutor is working on your question…':tutorMessage)+'</p>');
    tutorForm.querySelector('button').disabled=tutorPending;
    if(state.phase==='review'&&state.pending.stage&&!state.pending.aiError){
      const pending=state.pending;
      const action=state.turn===1&&pending.ruling?.verdict==='unresolved'?'referee':
        state.turn===0&&state.learning?.some(lesson=>lesson.uid===pending.uid&&lesson.verdict==='unresolved')?'soloNext':null;
      const key=code+'/'+pending.uid;
      if(action&&lastSoloRecheck!==key)setTimeout(()=>{
        if(busy||state?.pending?.uid!==pending.uid||lastSoloRecheck===key)return;
        lastSoloRecheck=key;
        move({type:action});
      },150);
    }
    const pendingTurn=state.phase==='play'&&state.turn===1||state.phase==='review'&&state.turn===0&&!state.pending.stage;
    if(pendingTurn){app.querySelector('.turnbar').insertAdjacentHTML('afterend','<div class="turnbar" role="status">Thinking through the connection… '+btn('soloNext','Retry tutor')+'</div>');
      setTimeout(()=>{if(!busy&&state===scheduled)move({type:'soloNext'});},150);const scheduled=state;}
    const inviteButton=app.querySelector('.roomhead [data-action="invite"]');inviteButton?.remove();
  }
  if(state.options.coop)side.insertAdjacentHTML('afterbegin','<section class="panel"><h2>Team goal</h2><p>'+state.players.reduce((n,p)=>n+p.score,0)+' / '+state.options.target+' points</p></section>');
  if(state.appeals?.length){const a=state.appeals[0];side.insertAdjacentHTML('afterbegin','<section class="panel"><h2>Pending appeals ('+state.appeals.length+')'+'</h2><p>'+esc(state.players[a.by].name)+'<br>'+esc(DECK[a.id].name)+' with '+a.links.map(i=>esc(DECK[i].name)).join(', ')+'</p><blockquote>'+math(a.text)+'</blockquote>'+(a.ruling?'<p><strong>AI review</strong><br>'+math(a.ruling.reason)+'</p>':'')+(a.objections||[]).map(o=>'<p><strong>Objection</strong> '+math(o)+'</p>').join('')+'<p>'+a.total+' points under review. The host records the independent ruling.</p>'+appealControls(a)+'</section>');}
  side.insertAdjacentHTML('afterbegin','<section class="panel timeline-panel"><h2>Move timeline</h2><div class="timeline-list history-list">'+timeline()+'</div></section>');
  if($('#chatForm'))$('#chatForm').onsubmit=async e=>{e.preventDefault();if(!chat.trim()||busy||tutorPending)return;
    const sent=chat;
    if(state.solo){tutorPending=true;tutorMessage='';render();}
    try{if(await move({type:'chat',text:sent},state.solo?'tutorStatus':undefined)){if(chat===sent)chat='';}
      else if(state.solo)tutorMessage=$('#tutorStatus')?.textContent||'Try sending your question again.';
    }finally{tutorPending=false;render();}};
  const sc=$('#boardscroll');if(sc){sc.scrollLeft=boardPosition?.[0]??(sc.scrollWidth-sc.clientWidth)/2;sc.scrollTop=boardPosition?.[1]??(sc.scrollHeight-sc.clientHeight)/2;sc.onscroll=()=>{boardPosition=[sc.scrollLeft,sc.scrollTop];};}
  const msgs=$('.messages');if(msgs)msgs.scrollTop=msgs.scrollHeight;
}
function render() {
  const previousCheck=document.activeElement?.closest('#app input[type="checkbox"]');
  const railScroll=app.querySelector('.rail-items')?.scrollLeft;
  const previousAction=document.activeElement?.closest('#app [data-action]');
  const restoreAction=previousAction&&[previousAction.dataset.action,previousAction.dataset.id,previousAction.dataset.moduleIndex,previousAction.dataset.pos];
  document.title=({library:'Card library',cheatsheet:'Revision notes',play:state?'Room '+state.code:'The card table'})[page]+' | Linear Links';
  const openPanels=[...app.querySelectorAll('details[data-panel][open]')].map(el=>el.dataset.panel);
  const listScroll=app.querySelector('.timeline-list')?.scrollTop;
  const handScroll=app.querySelector('.hand')?.scrollLeft;
  const prev=document.activeElement,focusId=prev?.id;
  let start,end;try{start=prev.selectionStart;end=prev.selectionEnd;}catch{}
  $('#cheatnav').classList.toggle('on',page==='cheatsheet');
  $('#playnav').classList.toggle('on',page==='play');$('#decknav').classList.toggle('on',page==='library');
  if(page==='cheatsheet')cheatSheet();else if(page==='library')library();else if(!state)home();else if(state.phase==='lobby')lobby();else if(state.phase==='opening')openingScreen();else game();
  for(const button of document.querySelectorAll('.bar nav button')){if(button.classList.contains('on'))button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
  if(railScroll&&app.querySelector('.rail-items'))app.querySelector('.rail-items').scrollLeft=railScroll;
  if(previousCheck){
    [...app.querySelectorAll('input[type="checkbox"]')].find(el=>el.value===previousCheck.value&&JSON.stringify(el.dataset)===JSON.stringify(previousCheck.dataset))?.focus({preventScroll:true});
  }
  if(restoreAction){
    [...app.querySelectorAll('[data-action]')].find(el=>[el.dataset.action,el.dataset.id,el.dataset.moduleIndex,el.dataset.pos].every((v,i)=>v===restoreAction[i]))?.focus({preventScroll:true});
  }
  for(const id of openPanels)app.querySelector('[data-panel="'+id+'"]')?.setAttribute('open','');
  if(app.querySelector('.timeline-list')&&listScroll!=null)app.querySelector('.timeline-list').scrollTop=listScroll;
  if(app.querySelector('.hand')&&handScroll!=null)app.querySelector('.hand').scrollLeft=handScroll;
  document.body.classList.toggle('playing',page==='play'&&!!state&&state.phase!=='lobby');
  if(focusId&&app.contains(document.getElementById(focusId))){const el=document.getElementById(focusId);el.focus({preventScroll:true});if(start!=null)try{el.setSelectionRange(start,end);}catch{}}
}
function apply(data) {
  if(data.revision<revision)return;
  const previousPhase=state?.phase;
  const next=data.state,stamp=[next.phase,next.round,next.turn,next.pending?.id,next.pending?.uid,next.peerReview?next.pending?.stage:'',next.pending?.supportOffer?.by,next.pending?.challenge?.by,next.pending?.support?.by].join('/');
  if(stamp!==lastUpdate){selected=null;cell=null;explanation='';exchanging=false;chosenLinks=null;reviewLinks=null;responseType='';reviewDraft='';skipRequest=null;lastUpdate=stamp;}
  if(appealDraft&&appealDraft.key!==JSON.stringify(next.appeals?.[0]))appealDraft=null;
  state=next;revision=data.revision;
  if(page==='play'){
    render();
    if(previousPhase!==next.phase&&(!previousPhase||previousPhase==='lobby'||next.phase==='over'||next.phase==='settle')){
      const heading=app.querySelector('h1');
      if(heading&&!dialog.open){heading.tabIndex=-1;heading.focus({preventScroll:true});window.scrollTo(0,0);}
    }
  }
}
async function request(action,params='') {
  let res;try{res=await fetch('./api/'+code+params,{method:action?'POST':'GET',headers:{Authorization:'Bearer '+token,...(action?{'Content-Type':'application/json'}:{})},body:action?JSON.stringify(action):undefined,cache:'no-store'});}catch{throw new Error('The connection dropped. Check the table before retrying.');}
  if(res.status===204)return null;
  let data;try{data=await res.json();}catch{throw new Error('The game server did not respond. Reconnect and try again.');}
  if(!res.ok){const err=new Error(data.error||'Please try again.');err.status=res.status;throw err;}
  return data;
}
async function enter() {
  if(busy)return;busy=true;
  const submit=$('#entry button');submit.disabled=true;submit.setAttribute('aria-busy','true');
  try {
    name=$('#name').value.trim();if(!name)throw new Error('Enter your name.');
    code=mode==='join'?$('#roomCode').value.trim().toUpperCase():rng(6).map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
    if(!/^[A-Z2-9]{6}$/.test(code))throw new Error('Enter a six-character room code.');
    token=getSaved('room-'+code)||makeToken();save('room-'+code,token);
    const data=await request({type:mode==='join'?'join':'create',name,solo:mode==='solo',difficulty:$('#difficulty')?.value});
    save('name',name);history.pushState({},'','?room='+code);apply(data);
  }catch(e){notify(e.message);}finally{busy=false;submit.disabled=false;submit.removeAttribute('aria-busy');}
}
async function move(action,errorTarget) {
  if(busy)return false;busy=true;
  if(state?.pending&&['vote','referee','tableDecision','appealMove','skipReviewer','supportAnswer','skipSupporter','challenge','worked','defer','revise'].includes(action.type))action={...action,submissionId:state.pending.uid};
  reviewInFlight=['vote','referee','tableDecision','appealMove','skipReviewer','supportAnswer','soloNext'].includes(action.type);
  try{const data=await request({...action,revision});apply(data);return true;}
  catch(e){if(e.status===409)await refresh(true);if(errorTarget)showInlineError(errorTarget,e.message);else notify(e.message);return false;}finally{busy=false;reviewInFlight=false;}
}
let offline=false,reviewInFlight=false;
async function refresh(force=false) {
  if(!code||!token||(!force&&!state)||polling||(!force&&busy&&!reviewInFlight))return;
  polling=true;
  try{const data=await request(null,'?since='+revision);if(data)apply(data);if(offline){offline=false;notify('Reconnected to the table.');}}
  catch(e){if([403,404].includes(e.status)){state=null;token='';revision=0;mode='join';render();notify(e.message);}else if(!offline){if(!state)render();notify('Connection interrupted. Reconnecting to the table…');offline=true;}}
  finally{polling=false;}
}
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='name')name=t.value;
  if(t.id==='roomCode')code=t.value.toUpperCase();
  if(t.id==='explain')explanation=t.value;
  if(t.id==='response'){reviewDraft=t.value;$('#responseError').textContent='';}
  if(t.id==='appealReason'&&appealDraft){appealDraft.text=t.value;$('#appealError').textContent='';}
  if(t.id==='chat')chat=t.value;
  if(t.id==='practiceAnswer')practiceDrafts[t.dataset.lesson]=t.value;
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.hasAttribute('data-opener')){const id=Number(t.dataset.opener);if(t.checked)openingDraft.add(id);else openingDraft.delete(id);return;}
  if(t.id==='lessonSelect'){selectedLessonId=t.value;render();}
  if(t.matches('[data-module]')){const m=+t.dataset.module;opts.modules=t.checked?[...opts.modules,m]:opts.modules.filter(i=>i!==m);render();}
  if(t.id==='difficulty'){difficulty=t.value;$('.mode-help').textContent=soloHelp[difficulty];}
  if(t.id==='target')opts.target=+t.value;
  if(t.id==='gameMode')opts.mode=t.value;
  if(['support','pickOpener'].includes(t.id)){opts[t.id]=t.checked;render();}
  if(t.dataset.links){const arr=t.dataset.links==='chosen'?chosenLinks:reviewLinks;const next=t.checked?[...arr,t.value]:arr.filter(k=>k!==t.value);if(t.dataset.links==='chosen')chosenLinks=next;else reviewLinks=next;render();}
});
async function invite() {
  let base=location.origin;
  if(['localhost','127.0.0.1'].includes(location.hostname))try{const r=await fetch('./connection.json');if(r.ok)base=(await r.json()).origin||base;}catch{}
  const url=new URL(location.pathname,base);
  url.searchParams.set('room',code);
  modal('Invite players','<div class="invite-content"><p>Scan the QR code or send the room link to your players.</p><div class="invite-qr" id="inviteQR"></div><p>Room code <strong>'+esc(code)+'</strong></p><label>Room link<input id="inviteURL" type="url" readonly value="'+esc(url.href)+'"></label>'+btn('copyInvite','Copy link','primary')+'<p id="inviteStatus" role="status"></p></div>');
  const qrPanel=$('#inviteQR');
  try{
    const {default:makeQR}=await import('./vendor/qrcode-generator.js');
    const qr=makeQR(0,'M');
    qr.addData(url.href);
    qr.make();
    const image=new Image();
    image.alt='QR code to join room '+url.searchParams.get('room');
    image.src=qr.createDataURL(6,24);
    qrPanel.replaceChildren(image);
  }catch{qrPanel.textContent='QR code unavailable. Share the room link below.';}
}
async function copyInvite() {
  const input=$('#inviteURL'),status=$('#inviteStatus');
  try{
    await navigator.clipboard.writeText(input.value);
    status.textContent='Link copied. You can paste it into a message.';
  }catch{
    input.focus();
    input.select();
    status.textContent='Select Copy to share the highlighted link.';
  }
}
function revealControl(element){
  const rect=element.getBoundingClientRect();
  if(rect.top<siteHeader.offsetHeight||rect.bottom>innerHeight){
    element.scrollIntoView({
      block:rect.height>innerHeight-siteHeader.offsetHeight?'start':'nearest',
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
    });
  }
}
function revealBoard(keyboard){
  if(keyboard){
    app.querySelector('.space:enabled')?.focus();
  }else if(matchMedia('(max-width: 700px)').matches){
    revealControl($('.boardpanel'));
  }
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action,id=Number(b.dataset.id);
  switch(action) {
    case 'close':dialog.close();return;
    case 'practice':case 'revealPractice':case 'retryLesson':await move({type:action,lessonId:b.dataset.lesson,text:practiceDrafts[b.dataset.lesson]??state.learning.find(l=>l.uid===b.dataset.lesson)?.attempt?.text??''});return;
    case 'skipReviewer':case 'skipTurn':
      skipRequest={type:action,player:Number(b.dataset.player)};render();$('#confirmSkip')?.focus();return;
    case 'cancelSkip':skipRequest=null;render();return;
    case 'confirmSkip':
      if(skipRequest&&await move(skipRequest,'skipError')){skipRequest=null;render();}
      return;
    case 'soloTab':mode='solo';render();app.querySelector('.mode-switch .selected').focus({preventScroll:true});return;
    case 'soloSkip':await move({type:'soloSkip'});return;
    case 'hint':notify('Preparing your hint…');await move({type:'hint'});return;
    case 'soloNext':await move({type:'soloNext'});return;
    case 'createTab':mode='create';render();return;
    case 'joinTab':mode='join';render();return;
    case 'sampleMode':
      exampleMove=!exampleMove;render();return;
    case 'prevSample':case 'nextSample':
      spreadIndex=(spreadIndex+(action==='nextSample'?1:-1)+samples.length)%samples.length;
      $('.fan-slot').innerHTML=spread();
      $('.sample-count').textContent=String(spreadIndex+1).padStart(2,'0')+' / 08';return;
    case 'studyChapter':case 'cardNotes':
      studyChapter=Number(b.dataset.moduleIndex);if(action==='cardNotes')cheatQuery='';
      if(dialog.open)dialog.close();
      if(page!=='cheatsheet')navigate('cheatsheet');else render();
      $('#cheatTopics')?.scrollIntoView({block:'start'});return;
    case 'previousPage':case 'nextPage':
      libPage+=action==='nextPage'?1:-1;showCards();$('#libraryTitle').focus();return;
    case 'priorSpecimen':case 'nextSpecimen':{
      const index=filteredIds.indexOf(inspectedId)+(action==='nextSpecimen'?1:-1);
      if(index>=0&&index<filteredIds.length){inspect(filteredIds[index]);(dialog.querySelector('[data-action="'+action+'"]:enabled')||dialog.querySelector('.inspect-paging button:enabled'))?.focus({preventScroll:true});}
      return;
    }
    case 'deckOverview':navigate('play');$('#deckOverview')?.focus();return;
    case 'collectionChapter':case 'openModule':
      if(action==='openModule')returnToOverview=page==='play'&&!state;
      lib=Number(b.dataset.moduleIndex);search='';libPage=0;
      if(page!=='library')navigate('library');else render();
      $('#libraryTitle')?.focus();return;
    case 'inspect':inspect(id);return;
    case 'invite':await invite();return;
    case 'copyInvite':await copyInvite();return;
    case 'openerVote':await move({type:action,ids:[...openingDraft].filter(id=>state.opening.cards.includes(id))});return;
    case 'openerTie':await move({type:action,id});return;
    case 'tutorPrompt':chat=b.dataset.prompt;$('#chat').value=chat;$('#chat').focus();return;
    case 'start':await move({type:'start',options:opts});return;
    case 'select':
      selected=selected===id?null:id;cell=null;chosenLinks=null;render();
      if(selected!==null&&!exchanging)revealBoard(e.detail===0);
      return;
    case 'changeSpace':
      cell=null;chosenLinks=null;render();revealBoard(e.detail===0);return;
    case 'cell': {
      cell=b.dataset.pos;chosenLinks=null;render();
      if(e.detail!==0&&matchMedia('(max-width: 700px) and (pointer: coarse)').matches){
        $('#explainTitle')?.focus({preventScroll:true});
        revealControl($('.placement-panel'));
      }else $('#explain')?.focus();
      return;
    }
    case 'exchange':exchanging=true;cell=null;selected=null;render();return;
    case 'cancelPass':exchanging=false;selected=null;render();return;
    case 'passNoStock':await move({type:'pass',ids:[]});return;
    case 'pass':if(selected===null){notify('Select a card to exchange.');return;}await move({type:'pass',ids:[selected]});return;
    case 'play':{
      const [x,y]=cell.split(',').map(Number);
      if(!explanation.trim()){notify('Explain how the concepts connect.');$('#explain').focus();return;}
      await move({type:'play',id:selected,x,y,links:chosenLinks,text:explanation});return;
    }
    case 'approve':case 'reject':case 'unsure':{
      if(action==='approve'&&!state.solo){responseType='agreement';reviewDraft='';render();$('#response')?.focus();return;}
      if(action==='reject'){responseType='objection';reviewDraft='';render();$('#response')?.focus();return;}
      await move({type:'vote',choice:action==='approve'?'agree':'unsure',links:action==='approve'?(state.solo?state.pending.links.map(l=>l.pos):reviewLinks):[]});return;
    }
    case 'appealMove':
      responseType='appealMove';reviewDraft=state.pending.votes[state.me]?.objection??'';render();$('#response')?.focus();return;
    case 'referee':case 'tableDecision':await move({type:action});return;
    case 'skipSoloReview':
    case 'worked':case 'defer':await move({type:action});return;
    case 'revise':responseType='revise';reviewDraft=state.pending.challenge?.text??state.pending.explanation;render();$('#response')?.focus();return;
    case 'uphold':case 'dismiss':
      appealDraft={key:JSON.stringify(state.appeals[0]),accept:action==='uphold',text:''};render();$('#appealReason')?.focus();return;
    case 'cancelAppeal':appealDraft=null;render();return;
    case 'submitAppeal':{
      if(!appealDraft||appealDraft.key!==JSON.stringify(state.appeals?.[0]))return;
      const text=appealDraft.text.trim();
      if(text.length<8){showInlineError('appealError','Add the reference and the mathematical reason.');$('#appealReason')?.focus();return;}
      if(await move({type:'settle',accept:appealDraft.accept,text},'appealError')){appealDraft=null;render();}
      return;
    }
    case 'skipSupporter':await move({type:'skipSupporter'});return;
    case 'explainSupport':responseType='supportAnswer';reviewDraft='';render();$('#response')?.focus();return;
    case 'rescue':case 'challenge':
      responseType=action;reviewDraft='';render();$('#response')?.focus();return;
    case 'cancelResponse':responseType='';render();return;
    case 'submitResponse':{
      const text=reviewDraft.trim(),objection=['objection','appealMove'].includes(responseType);
      if(responseType==='agreement'){if(await move({type:'vote',choice:'agree',links:reviewLinks??state.pending.links.map(l=>l.pos),text},'responseError')){responseType='';reviewDraft='';render();}return;}
      if(text.length<(objection?5:1)){showInlineError('responseError',objection?'Give a mathematical reason or counterexample.':responseType==='rescue'?'Write a hint for the presenter.':'Write your explanation.');$('#response')?.focus();return;}
      if(await move(responseType==='objection'?{type:'vote',choice:'disagree',text,links:[]}:{type:responseType,text},'responseError')){responseType='';reviewDraft='';render();}
      return;
    }
    case 'new':location.assign(location.pathname);return;
  }
});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
window.addEventListener('popstate',()=>location.reload());
render();if(code&&(token=getSaved('room-'+code)))refresh(true);
setInterval(()=>{if(!document.hidden)refresh(!state&&!!code&&!!token&&offline);},1500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&state)refresh();});

setInterval(async()=>{if(!state||document.hidden||busy||Date.now()-presenceAt<20000)return;presenceAt=Date.now();try{const data=await request({type:'heartbeat',revision});if(data)apply(data);}catch{}},5000);
