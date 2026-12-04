import {moduleTopics,revisionTopics} from './cheatsheet.js';
import {lessons} from './learn.js';
import {DECK} from './deck.js';
import {MODULES,connected,points,available,key} from './rules.js';
import {tableEtching} from './atlas.js';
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
const symbols=['v','≡','↦','A','ℝ','λ','⊥','Aᵀ'];
const btn=(action,label,cls='secondary',extra='')=>'<button class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
const dot=i=>'<span class="modicon" aria-hidden="true" style="--c:'+color[i]+'">'+symbols[i]+'</span>';
const cardImg=(id,lazy=false)=>'<img draggable="false"'+(lazy?' loading="lazy" width="344" height="344"':'')+' src="./cards/'+id+'.webp" alt="'+esc(DECK[id].name+', '+DECK[id].points+' points, '+DECK[id].code)+'">';
const args=new URLSearchParams(location.search);
let code=(args.get('room')||'').toUpperCase().slice(0,6),token='',state=null,revision=0,mode=code?'join':'create',page='play',busy=false,polling=false,lib=-1,search='',lastNotice;
let practiceDrafts={},selectedLessonId='',presenceAt=0;
let hintPending=false,tutorPending=false,tutorMessage='';
let skipRequest=null,appealDraft=null,lastSoloRecheck='',lastSoloAutoRetry='';
let cheatQuery='',cheatModule=-1;
let name='',selected=null,cell=null,exchanging=false,explanation='',chosenLinks=null,reviewLinks=null,chat='',opts=null,reviewDraft='',responseType='',lastUpdate='',boardPosition=null;
function getSaved(k) {try{return localStorage.getItem('vt:'+k)||'';}catch{return '';}}
function save(k,v) {try{localStorage.setItem('vt:'+k,v);}catch{}}
const rng=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)));
const makeToken=()=>rng(24).map(n=>n.toString(16).padStart(2,'0')).join('');
function notify(text) {$('#notice').textContent=text;$('#notice').classList.add('visible');clearTimeout(lastNotice);lastNotice=setTimeout(()=>$('#notice').classList.remove('visible'),4700);}
function modal(title,html,variant='') {
  dialog.classList.toggle('rulebook-dialog',variant==='rulebook');
  dialog.setAttribute('aria-labelledby','dialogTitle');
  $('#dialogBody').innerHTML='<div class="modalhead"><h2 id="dialogTitle" tabindex="-1">'+esc(title)+'</h2>'+btn('close',icon('close'),'iconbtn','aria-label="Close"')+'</div>'+html;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function guide() {
  const chapters=[
    ['start','Quick start'],['turn','Your turn'],['review','Review'],
    ['score','Scoring'],['solo','Solo play'],['options','Room options']
  ];
  const exampleCards=['Square Matrix','Identity Matrix'].map(name=>DECK.findIndex(card=>card.name===name));
  const chapterLinks=chapters.map(([id,title])=>
    btn('guideSection',esc(title),'guide-link','data-chapter="'+id+'"')).join('');
  modal('Rulebook', `<div class="play-guide">
    <nav class="guide-nav" aria-label="Rulebook sections">${chapterLinks}</nav>
    <div class="guide-content" id="guideContent">
      <section class="guide-section" id="guide-start">
        <h3 tabindex="-1">Quick start</h3>
        <p class="guide-lead">Build a shared grid of linear algebra ideas. Play a card, explain how it connects, and earn points for accepted moves.</p>
        <div class="guide-start">
          <ol class="guide-steps">
            <li><strong>Start a match</strong><span>Choose <b>Solo with AI</b>, or create a room and send the invite link or room code to your group. Multiplayer seats 2–6 players or teams.</span></li>
            <li><strong>Place a card</strong><span>Choose a card from your hand, then an empty space directly above, below, or beside a card on the board.</span></li>
            <li><strong>Explain the link</strong><span>Write how the highlighted ideas relate. Submit your explanation for review.</span></li>
          </ol>
          <div class="guide-example">
            <h4>An example move</h4>
            <div class="guide-card-pair">
              ${exampleCards.map((id,i)=>'<figure>'+cardImg(id)+'<figcaption>'+(i?'Your card':'On the grid')+'</figcaption></figure>').join('')}
            </div>
            <blockquote>An identity matrix is square because it has the same number of rows and columns.</blockquote>
            <p>Place Identity Matrix directly below Square Matrix to use the <strong>+3 top edge</strong>.</p>
          </div>
        </div>
      </section>
      <section class="guide-section" id="guide-turn">
        <h3 tabindex="-1">Your turn</h3>
        <p>You start with six private cards. In multiplayer, you have <strong>2 minutes</strong> to submit a move or exchange a card. The turn clock pauses for review. If time runs out, you keep your hand and score and play moves to the next seat.</p>
        <dl class="guide-rules">
          <div><dt>Strict</dt><dd>Explain every card in each unbroken line extending from your placement.</dd></div>
          <div><dt>Adjacent</dt><dd>Explain every card immediately touching your placement.</dd></div>
          <div><dt>Flexible</dt><dd>Select one or more touching cards and explain each selected connection.</dd></div>
        </dl>
        <p><strong>Stuck?</strong> Get a hint for 1 point when hints are available, or exchange one card for a random replacement and end your turn. Your hand shows how many hints you have left.</p>
      </section>
      <section class="guide-section" id="guide-review">
        <h3 tabindex="-1">How moves are reviewed</h3>
        <p>In multiplayer, the other players have <strong>45 seconds</strong> to review privately. The Move Timeline shows the votes once they close.</p>
        <dl class="guide-rules guide-votes">
          <div><dt>Agree</dt><dd>The explanation makes a valid connection.</dd></div>
          <div><dt>Disagree</dt><dd>Give a mathematical reason or counterexample.</dd></div>
          <div><dt>Unsure</dt><dd>You need another judgment.</dd></div>
        </dl>
        <p>Agree or Disagree wins by majority among those who took a side. The AI reviews tied votes and cases where at least half the reviewers are unsure or did not vote. It checks the actual cards, explanation, and objections, then accepts or rejects the move with a reason.</p>
        <details class="guide-details"><summary>Appeals and AI availability</summary>
          <p>Each player has one appeal per match and <strong>20 seconds</strong> to submit it. The presenter can appeal a rejection. A reviewer who voted Disagree can appeal an acceptance. Include a specific mathematical reason.</p>
          <p>If AI review is unavailable, an existing table decision stands. If the table reached no decision, the card returns to the player’s hand without points.</p>
        </details>
      </section>
      <section class="guide-section" id="guide-score">
        <h3 tabindex="-1">Scoring and winning</h3>
        <p>An accepted card stays on the grid. You score its point value plus the values of the cards you connected to. The pips on the edges of the card you played adjust the score for the edges touching those connections.</p>
        <dl class="guide-rules guide-score">
          <div><dt>1</dt><dd>Identity Matrix</dd></div>
          <div><dt>+1</dt><dd>Square Matrix</dd></div>
          <div><dt>+3</dt><dd>Three filled pips</dd></div>
          <div><dt>= 5</dt><dd>Points on acceptance</dd></div>
        </dl>
        <p>A filled pip adds 1 point and an open pip subtracts 1. Check <strong>possible points</strong> before submitting. A rejected card returns to your hand and earns zero points.</p>
        <p>When someone reaches <strong>20, 30, or 40 points</strong>, finish the round so each seat gets the same number of turns. The highest score wins. Among tied leaders, the first to reach the target wins. If all hands empty first, the highest score wins.</p>
        <p><strong>After the move:</strong> The Move Timeline keeps the latest move above earlier plays. <strong>Learn from this connection</strong> shows accepted moves and their worked examples when available.</p>
      </section>
      <section class="guide-section" id="guide-solo">
        <h3 tabindex="-1">Solo play with the AI tutor</h3>
        <p>Choose a difficulty in the lobby. You and the tutor take turns on the same board. The tutor reviews your explanations. If a revision is offered, you can clarify your answer or withdraw the card.</p>
        <p>When the tutor plays a card, <strong>Accept</strong> a valid explanation or <strong>Decline</strong> and give a mathematical objection for AI review. Open <strong>Ask your AI tutor</strong> to ask about a concept or request an example.</p>
        <dl class="guide-rules">
          <div><dt>Beginner</dt><dd>Easier cards from Foundations and Linear systems. Adjacent mode, 5 hints.</dd></div>
          <div><dt>Intermediate</dt><dd>First four modules. Adjacent mode, 3 hints.</dd></div>
          <div><dt>Advanced</dt><dd>All eight modules. Strict mode, 2 hints.</dd></div>
        </dl>
      </section>
      <section class="guide-section" id="guide-options">
        <h3 tabindex="-1">Multiplayer room options</h3>
        <p>The host chooses the modules, connection mode, and point target before dealing, then takes the first turn. The game draws a starting card unless Pick the Opener is enabled. To play in teams, join once per team. Teammates share a hand and a vote.</p>
        <dl class="guide-rules">
          <div><dt>Supporter</dt><dd>After a rejection, the next player can explain the same placement. If accepted, the supporter earns the points and still gets their own turn.</dd></div>
          <div><dt>Pick the Opener</dt><dd>Players have 20 seconds to pick from three starting cards. The most selected card opens the board. Ties go to the earliest ballot that picked a tied card, in that ballot’s selection order. If nobody votes, the game picks at random.</dd></div>
        </dl>
        <div class="guide-end"><a href="./LinearAlgebraGame.pdf">Printable cards and original rules (PDF)</a>${btn('close','Back to game','primary')}</div>
      </section>
    </div>
  </div>`, 'rulebook');
  $('#dialogTitle').focus();
}
function credits() {
  modal('Credits & license','<div class="prose"><p>The <i>Linear Algebra Card Game</i> was designed by Martijn Boussé, Monica Salvioli, Philippe Dreesen, Max Sondag, Marieke Musegaas and Ralf Peeters at Maastricht University. Original graphic design and artwork by Henrique Athayde.</p><p>Linear Links adapts the 2026 print game for online play. The original cards, rules and this adaptation are shared under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>.</p><p><a href="https://www.linearalgebragame.eu/" target="_blank" rel="noopener">Original game website</a></p></div>');
}
const siteHeader=document.querySelector('.top');
new ResizeObserver(()=>document.documentElement.style.setProperty('--header-height',siteHeader.offsetHeight+'px')).observe(siteHeader);
$('#rules').innerHTML=icon('book')+' Rulebook';$('#rules').onclick=guide;$('#credits').onclick=credits;
$('#cheatnav').onclick=()=>{page='cheatsheet';render();};
$('#playnav').onclick=()=>{page='play';render();};$('#decknav').onclick=()=>{page='library';lib=-1;search='';render();};
// The preview loops through one card per module in a fixed order.
const previewCards=['M6-167','M3-082','M0-008','M5-146','M4-124','M2-071','M7-185','M1-055']
  .map(code=>DECK.findIndex(card=>card.code===code));
let previewIndex=0,lobbyDifficulty='beginner';
const anatomyCard=DECK.findIndex(card=>card.name==='Basis');

function previewContent() {
  const positions=['preview-left','preview-front','preview-right'];
  const cards=[-1,0,1].map((offset,i)=>{
    const index=(previewIndex+offset+previewCards.length)%previewCards.length;
    return previewCard(previewCards[index],positions[i]);
  });
  return '<div class="preview-fan">'+cards.join('')+'</div>';
}

function previewCard(id,position='') {
  return btn('inspect',cardImg(id),'preview-card '+position,'data-id="'+id+'" aria-label="Inspect '+esc(DECK[id].name)+'"');
}

function syncPreview() {
  $('#previewContent').innerHTML=previewContent();
  $('#previewPosition').textContent=(previewIndex+1)+' / '+previewCards.length;
}

function cardAnatomy() {
  const card=DECK[anatomyCard];
  const [moduleCode,identifier]=card.code.split('-');
  const parts=[
    ['concept','Subject','The idea you connect to another card, here '+esc(card.name)+'.'],
    ['points','Point value',card.points+' base points before edge adjustments.'],
    ['edge','Pips','On each connected edge, filled circles add 1 and open circles subtract 1 per pip.'],
    ['identifier','Unique card code','<code>#'+esc(card.code)+'</code> combines module '+esc(moduleCode)+' ('+esc(MODULES[card.module])+') and card ID '+esc(identifier)+'.']
  ];
  const renderPart=([,label,description],i)=>`<li><span class="anatomy-marker" aria-hidden="true">${i+1}</span><p><strong>${label}</strong><span>${description}</span></p></li>`;
  return `<section id="cardAnatomy" class="panel card-anatomy" aria-labelledby="cardAnatomyTitle">
    <div class="sectionheading"><span class="sectionicon peach">${icon('cards',23)}</span><h2 id="cardAnatomyTitle" tabindex="-1">Anatomy of a Card</h2></div>
    <div class="anatomy-card">
      ${previewCard(anatomyCard)}
      ${parts.map(([part],i)=>`<span class="anatomy-pin anatomy-pin-${part}" aria-hidden="true">${i+1}</span>`).join('')}
    </div>
    <ol class="anatomy-notes" aria-label="Card components">
      ${parts.map(renderPart).join('')}
    </ol>
  </section>`;
}

function moduleList() {
  return MODULES.map((title,i)=>btn('openModule',
    dot(i)+
    '<span class="deck-label"><span class="deck-code">M'+i+'</span><strong>'+esc(title)+'</strong></span>',
    'deck-module','data-module-index="'+i+'"')).join('');
}
function home() {
  app.innerHTML=`<section class="hero preview-hero"><div class="heroGrid"></div><div class="herocopy"><span class="heroTag">${icon('globe',14)} Solo & multiplayer</span><h1>Linear Algebra<br><em>Card Game</em></h1><p>Build a grid of concepts, explain how they connect, and earn points.</p><div class="heroStats"><span>${icon('players',17)} 1–6 players</span><i></i><span>${icon('cards',17)} 193 cards</span><i></i><span>${icon('grid',16)} 8 modules</span></div></div><section class="home-preview" aria-label="Interactive card preview">${tableEtching()}
    <div id="previewContent"></div><div class="preview-controls">
      <div class="preview-paging">${btn('previewPrev','‹','preview-control preview-arrow','aria-label="Previous sample card"')}<span id="previewPosition" aria-live="polite"></span>${btn('previewNext','›','preview-control preview-arrow','aria-label="Next sample card"')}</div>
    </div></section>
    ${btn('openGuide',icon('book',14)+' How to play','preview-control hero-guide')}
  </section>
  <div class="homegrid">
    <section class="panel lobbyform" aria-labelledby="lobbyTitle">
      <div class="sectionheading"><span class="sectionicon">${icon('players',23)}</span><h2 id="lobbyTitle">Game lobby</h2></div>
      <div class="tabs" role="group" aria-label="Room action">${[['solo','Solo with AI','person'],['create','Create a room','plus'],['join','Join a room','join']].map(([value,label,symbol])=>btn(value+'Tab',(symbol?icon(symbol,16)+' ':'')+label,mode===value?'selected':'','aria-pressed="'+(mode===value)+'"')).join('')}</div>
      <form id="entry">
        <label>Your name<span class="fieldwrap lobby-name-field">${icon('person')}<input id="name" autocomplete="off" placeholder="Enter your name" maxlength="24" required value="${esc(name)}"></span></label>
        ${mode==='join'?'<label>Room code<input id="roomCode" autocapitalize="characters" maxlength="6" placeholder="Six-character code" required value="'+esc(code)+'"></label>':''}
        ${mode==='solo'?'<label>Difficulty<select id="difficulty"><option value="beginner">Beginner (easier cards, 5 hints)</option><option value="intermediate">Intermediate (4 modules, 3 hints)</option><option value="advanced">Advanced (all 8 modules, 2 hints)</option></select></label>':''}
        <button class="primary full">${icon(mode==='solo'?'person':mode==='create'?'plus':'join',17)} ${mode==='solo'?'Start solo match':mode==='create'?'Create room':'Join room'}</button>
        <p class="hint">${mode==='solo'?'Play against an AI tutor and ask questions as you go.':mode==='create'?'Share a room code to invite your players.':'Get the room code from your host.'}</p>
      </form>
    </section>
    ${cardAnatomy()}
  </div>
  <section class="deck-overview" aria-labelledby="deckOverview"><div class="deck-heading"><h2 id="deckOverview" tabindex="-1"><span class="sectionicon peach">${icon('layers',23)}</span>Explore the deck</h2><span>${MODULES.length} modules</span></div><div class="deck-modules">${moduleList()}</div></section>`;
  syncPreview();
  const difficultyInput=$('#difficulty');
  if(difficultyInput){
    difficultyInput.value=lobbyDifficulty;
    difficultyInput.onchange=()=>{lobbyDifficulty=difficultyInput.value;};
  }
  $('#entry').onsubmit=e=>{e.preventDefault();enter();};
}
function cheatSheet() {
  app.innerHTML='<section class="panel cheat-sheet"><h1>Linear algebra revision notes</h1><p class="subtext">Key ideas, formulas, and worked examples for real, finite-dimensional linear algebra.</p><div class="filters"><label>Topic search<input type="search" id="cheatSearch" placeholder="Try rank, inverse, projection…"></label><label>Module<select id="cheatModule"><option value="-1">All modules</option>'+MODULES.map((m,i)=>'<option value="'+i+'">'+m+'</option>').join('')+'</select></label></div><p id="cheatCount" class="hint" role="status"></p><div id="cheatTopics"></div></section>';
  const update=()=>{
    cheatQuery=$('#cheatSearch').value;cheatModule=+$('#cheatModule').value;
    const q=cheatQuery.toLowerCase().trim(),module=cheatModule;
    const topics=revisionTopics.filter(t=>(module<0||t.module===module)&&Object.values(t).join(' ').toLowerCase().includes(q));
    $('#cheatCount').textContent=topics.length+' revision topics';
    $('#cheatTopics').innerHTML=topics.length?MODULES.map((m,i)=>{
      const cards=topics.filter(t=>t.module===i);return cards.length?'<section class="revision-module"><h2>'+dot(i)+' '+m+'</h2><div class="revision-grid">'+cards.map(t=>'<article class="revision-card"><h3>'+esc(t.title)+'</h3><p>'+math(t.idea)+'</p><div class="formula">'+math(t.formula)+'</div><dl><dt>Example</dt><dd>'+math(t.example)+'</dd><dt>Connection</dt><dd>'+math(t.connection)+'</dd></dl></article>').join('')+'</div></section>':'';
    }).join(''):'<p class="subtext">No matching topics. Try another term or select all modules.</p>';
  };
  $('#cheatSearch').value=cheatQuery;$('#cheatModule').value=cheatModule;
  $('#cheatSearch').oninput=update;$('#cheatModule').onchange=update;update();
}
function library() {
  const moduleName=MODULES[lib];
  const overview=moduleName&&!state?btn('deckOverview','Back to deck overview','textbtn'):'';
  const title=moduleName||'Card library';
  const topics=moduleName?'<section class="module-topics"><h2>Topics covered</h2><ul>'+moduleTopics[lib].map(topic=>'<li>'+esc(topic)+'</li>').join('')+'</ul></section><h2>Cards</h2>':'';
  app.innerHTML='<section class="panel lib">'+overview+'<h1 id="libraryTitle" tabindex="-1">'+esc(title)+'</h1>'+
    '<p class="subtext">Browse the cards by module or concept.</p><div class="actions"><a class="primary" href="./LinearAlgebraGame.pdf" download="LinearAlgebraGame.pdf">Download printable cards &amp; rules (PDF)</a></div><p class="hint">Print pages 8–17 for the cards at actual size. The complete PDF includes the rules, score tracker and blank cards. Cut along the printed guides.</p>'+
    '<div class="filters"><label>Module<select id="moduleSelect"><option value="-1">All modules</option>'+MODULES.map((m,i)=>'<option value="'+i+'" '+(lib===i?'selected':'')+'>'+esc(m)+'</option>').join('')+'</select></label><label>Search<input id="search" type="search" value="'+esc(search)+'" placeholder="Find a card"></label></div>'+topics+'<div id="results"></div></section>';
  $('#moduleSelect').onchange=e=>{lib=Number(e.target.value);render();};
  $('#search').oninput=e=>{search=e.target.value;showCards();};
  showCards();
}
function showCards() {
  const query=search.trim().replace(/^#/,'').toLowerCase();
  const filtered=DECK.map((c,id)=>({c,id})).filter(({c})=>(lib<0||c.module===lib)&&(c.name+' '+c.code).toLowerCase().includes(query));
  $('#results').innerHTML='<p class="hint">'+filtered.length+' cards</p><div class="collection">'+filtered.map(({id})=>btn('inspect',cardImg(id,true),'printcard','data-id="'+id+'"')).join('')+'</div>';
}
function inspect(id) {
  const c=DECK[id];modal(c.name,'<div class="inspect">'+cardImg(id)+'<p>'+esc(c.code)+' ('+MODULES[c.module]+')<br>'+c.points+' base point'+(c.points===1?'':'s')+'</p><p>Edge bonuses (top, right, bottom, left)<br><b>'+c.pips.map(v=>v>0?'+'+v:String(v)).join(' / ')+'</b></p></div>');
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
    return '<label><input type="checkbox" data-opener="'+id+'" '+((o.myVote??[...openingDraft]).includes(id)?'checked ':'')+(o.myVote?'disabled':'')+'>'+cardImg(id)+'<span>'+esc(DECK[id].name)+'</span></label>';
  }).join('');
  const firstName=esc(state.players[state.turn].name);
  const instruction=tie?(starter?'Choose the opening card. Your first turn starts as soon as you choose.':firstName+' is choosing the opening card and will play first.')+' If time expires, the game draws from the cards below.':(o.myVote?'Your picks are saved.':'Tap the cards you can connect to, then submit. The first submitted pick among tied leaders wins.')+' '+o.ballots+' of '+state.players.length+' ballots received. '+firstName+' plays first.';
  app.innerHTML=roomTop('Pick the Opener')+'<section class="score-strip panel" aria-label="Scoreboard"><h2>Scoreboard</h2>'+seats()+'</section><section class="panel"><div class="sectionheading"><h2>'+(tie?(o.counts.every(n=>n===0)?'No cards selected':'Opening vote tied'):'Which cards can you connect to?')+'</h2><time id="openingClock"></time></div><p>'+instruction+'</p><div class="opener-choices visual-ballot">'+controls+'</div>'+(!tie&&!o.myVote?btn('openerVote','Submit my picks','primary'):'')+'</section>'+hand();
  updateTurnClock();
}
function hand() {
  const active=state.phase==='play'&&state.turn===state.me;
  return '<section class="panel"><div class="sectionheading"><h2>Your hand</h2><span class="badge">'+state.hand.length+' cards</span></div><p class="subtext">'+(exchanging?'Select one card to replace. Confirm to draw a random replacement and pass your turn.':active?'Choose a card, then choose a space on the board.':'Only you can see these cards.')+'</p><div class="hand">'+state.hand.map(id=>btn(active?'select':'inspect',cardImg(id),'printcard '+((selected===id)?'picked':''),'data-id="'+id+'" aria-pressed="'+(selected===id)+'"')).join('')+'</div>'+
  (active?handActions():'')+'</section>';
}
function handActions(){
  const hasSelection=selected!==null;
  const canExchange=state.deckCount+state.discardCount>0;
  const exchange=exchanging
    ?btn('pass',hasSelection?'Exchange this card and pass':'Select a card to exchange','secondary',hasSelection?'':'disabled')
    :canExchange?btn('exchange','Exchange card and pass','secondary')
      :state.solo?btn('passNoStock','Pass turn','secondary'):btn('exchange','Exchange card and pass','secondary','disabled');
  const hint=btn('hint',hintPending?'Getting a hint…':'Get a hint<small>−1 point, '+state.hintsLeft+' left</small>',
    'secondary',hintPending?'disabled aria-busy="true"':state.hintsLeft?'':'disabled');
  return '<div class="hand-actions">'+exchange+hint+'</div>'+
    (canExchange?'':'<p class="hint">No replacement cards are available.</p>')+
    (exchanging?btn('cancelPass','Cancel exchange','textbtn'):'')+
    (state.hint?'<div class="hintcard"><b>'+(state.hint.topic?esc('Free revision hint · '+state.hint.topic):math(DECK[state.hint.id].name)+' at space ('+state.hint.x+', '+state.hint.y+')')+'</b><p>'+math(state.hint.text)+'</p></div>':'');
}
function drawBoard() {
  const b=state.board,p=state.pending,empty=available(b),all=[...Object.keys(b),...empty];
  const positions=all.map(k=>k.split(',').map(Number)),xs=positions.map(c=>c[0]),ys=positions.map(c=>c[1]);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const boardCells=all.map(pos=>{
    const [x,y]=pos.split(',').map(Number),placement=key(p?.x,p?.y)===pos;
    const id=placement?p.id:b[pos],style='style="grid-column:'+(x-xmin+1)+';grid-row:'+(y-ymin+1)+'"';
    if(id!==undefined)return btn('inspect',cardImg(id),'boardcard '+(placement?'pending':''),'data-id="'+id+'" '+style);
    return btn('cell','+','space '+(cell===pos?'target':''),'aria-label="Place at column '+x+', row '+y+'" data-pos="'+pos+'" '+style+(state.phase!=='play'||state.turn!==state.me||selected===null||exchanging?' disabled':''));
  }).join('');
  return '<section class="boardpanel"><div class="boardtop"><h2>Playing grid</h2><span>'+Object.keys(b).length+' on board, '+state.deckCount+' in draw pile</span></div><div class="boardscroll" id="boardscroll"><div class="board" style="--cols:'+(xmax-xmin+1)+';--rows:'+(ymax-ymin+1)+'">'+boardCells+'</div></div></section>';
}
function placement() {
  if(!cell||selected===null||exchanging||state.phase!=='play'||state.turn!==state.me)return '';
  const [x,y]=cell.split(',').map(Number),links=connected(state.board,x,y,state.options.mode);
  chosenLinks??=links.map(l=>l.pos);
  const linkCount=links.filter(l=>chosenLinks.includes(l.pos)).length;
  const guidance=linkCount===1?'A short definition, example, or implication in your own words is enough.':linkCount>1?'Explain each of the '+linkCount+' selected links in your own words.':'Select at least one connection.';
  return '<section class="panel placement-panel"><h2>Explain your connection</h2><p class="subtext"><b>'+esc(DECK[selected].name)+'</b> connects to</p>'+linkList(links,state.options.mode==='flexible'?'chosen':'',chosenLinks)+'<label>Your explanation<textarea id="explain" maxlength="1200" placeholder="How do the cards connect?" aria-describedby="connection-guidance">'+esc(explanation)+'</textarea></label><p class="hint" id="connection-guidance">'+guidance+'</p><div class="actions">'+btn('play','Submit for review','primary',linkCount?'':'disabled')+'<span class="hint">'+points(selected,links.filter(l=>chosenLinks.includes(l.pos)))+' possible points</span></div></section>';
}
function linkList(links,which,chosen) {
  return '<div class="links">'+links.map(l=>which?'<label><input type="checkbox" data-links="'+which+'" value="'+l.pos+'" '+(chosen.includes(l.pos)?'checked':'')+'>'+esc(DECK[l.id].name)+'</label>':'<span>'+esc(DECK[l.id].name)+'</span>').join('')+'</div>';
}
function reviewEditor(kind) {
  const fields={
    objection:['Why do you disagree?','Point out a false claim, missing condition, or counterexample.','Submit disagreement',500],
    appealMove:state.pending?.tableRuling?.verdict==='incorrect'
      ?['Why should this move be accepted?','Point to the part of your explanation that answers the objection.','Send appeal to AI',500]
      :['Your mathematical objection','Point out a false claim, missing condition, or counterexample.','Send appeal to AI',500],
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
function connectionFeedback(connections,neighbors) {
  if(!connections?.length)return '';
  const labels={supported:'Valid',missing:'Missing link',false:'False claim',uncertain:'Could not verify'};
  return '<ul class="public-reviews">'+connections.slice().sort((a,b)=>a.index-b.index).map(link=>
    '<li class="review-choice"><b>'+math(neighbors[link.index]??'Connection')+'</b><span class="review-label">'+esc(labels[link.status]??'Reviewed')+'</span><div>'+math(link.reason)+'</div></li>'
  ).join('')+'</ul>';
}
function peerReviewPanel(p) {
  const presenter=p.supportOffer?.text?p.supportOffer.by:p.challenge?.by??state.turn;
  const voted=Object.hasOwn(p.votes,state.me),canVote=state.me!==presenter&&!voted;
  const heading={voting:'Review the connection',appeal:'Table decision pending',checking:'AI is checking this connection',clarify:'Move incomplete',retry:'AI review interrupted'}[p.stage];
  const explanation=p.supportOffer?.text??p.challenge?.text??p.explanation;
  let controls='';
  if(p.stage==='voting'){
    controls='<p class="hint">'+p.voteCount+' of '+(state.players.length-1)+' reviews received. Votes and comments appear when review closes.'+(voted?' Your vote is recorded.':'')+'</p>'+
      (canVote&&!responseType?'<div class="actions">'+btn('approve','Agree','primary')+btn('reject','Disagree')+btn('unsure','Unsure')+'</div>':'')+
      (canVote&&!p.supportOffer&&!p.challenge&&state.options.challenge&&!state.challengeUsed&&!responseType?btn('challenge','Challenge explanation','textbtn'):'')+
      (canVote&&['objection','challenge'].includes(responseType)?reviewEditor(responseType):'');
  }else if(p.stage==='appeal'){
    controls='<p>'+esc(p.tableRuling.verdict==='verified'?'The table voted to accept.':'The table voted to reject.')+' The result becomes final when the appeal window closes.</p>'+
      (p.canAppeal?(responseType==='appealMove'?reviewEditor('appealMove'):btn('appealMove',p.votes[state.me]?.choice==='disagree'?'Appeal with my objection':'Appeal the decision','primary')):'');
  }else if(p.stage==='clarify'){
    controls=connectionFeedback(p.ruling.connections,p.links.map(l=>DECK[l.id].name))+
      (state.me===presenter?'<p class="hint">Add the missing link once before the timer ends.</p>'+
      (responseType==='revise'?reviewEditor('revise'):btn('revise','Clarify my explanation','primary'))+btn('closeAIReview','Continue without points','textbtn'):
      '<p class="hint">The presenter can clarify the missing connection.</p>');
  }else if(p.stage==='retry'){
    controls='<p class="hint">The referee couldn’t finish checking this move. '+(state.me===presenter?'You can retry once or continue without points.':'Waiting for the presenter.')+'</p>'+
      (state.me===presenter?'<div class="actions">'+btn('retryPeerAI','Retry AI review','primary')+btn('closeAIReview','Continue without points','textbtn')+'</div>':'');
  }else controls='<p role="status">'+esc(p.aiTrigger)+'. The result will appear in the Move Timeline.</p>';
  return '<section class="panel review-panel peer-panel" data-stage="'+esc(p.stage)+'"><div class="sectionheading"><h2>'+heading+'</h2><time id="reviewClock"></time></div><p><strong>'+esc(state.players[presenter].name)+'</strong> submitted '+esc(DECK[p.id].name)+'.</p><blockquote>'+math(explanation)+'</blockquote>'+linkList(p.links)+controls+'</section>';
}
function review() {
  const p=state.pending,presenter=p.challenge?.by??state.turn,canVote=state.me!==presenter;
  if(state.peerReview&&p.stage!=='supporter')return peerReviewPanel(p);
  if(p.supportOffer)return supporterReview(p);
  if(state.solo&&state.turn===0){
    const feedback=state.learning?.find(lesson=>lesson.uid===p.uid);
    return '<section class="panel review-panel"><h2>Tutor review</h2><blockquote>'+math(p.explanation)+'</blockquote>'+(p.stage?'<p>'+math(briefReview({reason:state.feedback}))+'</p>'+connectionFeedback(feedback?.connections,feedback?.neighbors)+'<p>'+math(lessons[DECK[p.id].module][1])+'</p>'+(p.autoRetryAt&&lastSoloAutoRetry!==p.uid?'<p role="status">Your move is saved. The tutor will retry automatically.</p>':p.aiError?btn('soloNext','Retry feedback','primary'):responseType==='revise'?reviewEditor('revise'):btn('revise','Try a revised explanation','primary')):btn('soloNext','Get tutor feedback','primary'))+btn('soloSkip','Withdraw card')+'</section>';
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
    waiting:pending.stage==='clarify'?'Awaiting clarification':pending.stage==='retry'?'AI review interrupted':pending.stage==='supporter'?'Awaiting supporter':pending.stage==='appeal'?(pending.tableRuling.verdict==='verified'?'Table vote favors acceptance · Appeal window open':'Table vote favors rejection · Appeal window open'):pending.aiTrigger?'AI review · '+pending.aiTrigger:pending.aiError?'AI review interrupted. Retry is available.':pending.stage==='checking'?'AI is checking the answer and objections…':'Waiting for player reviews…'
  }:null;
  const entries=records.map(record=>record.uid===live?.uid?{...record,reviews:live.reviews}:record);
  if(live&&!records.some(record=>record.uid===live.uid))entries.push(live);
  entries.push(...(state.turnEvents??[]));
  if(!entries.length)return '<p class="hint">Submissions, reviews, exchanges and passes will appear here.</p>';
  entries.sort((a,b)=>(b.createdAt??0)-(a.createdAt??0));
  const [latest,...earlier]=entries;
  return '<div class="timeline-latest timeline-entries history-list"><h3>Latest move</h3>'+renderTimelineEntry(latest)+'</div>'+
    (earlier.length?'<div class="timeline-history"><h3 id="earlierMovesTitle">Earlier moves</h3>'+
      '<div id="earlierMoves" class="timeline-list timeline-entries history-list" role="region" aria-labelledby="earlierMovesTitle" tabindex="0">'+earlier.map(renderTimelineEntry).join('')+'</div></div>':'');
}
function renderTimelineEntry(entry) {
  const identity=' data-entry-id="'+esc(entry.uid??'')+'"';
  if(entry.kind==='opener'){
    const why=entry.method==='earliest'?'Tied for most picks · Selected first on the earliest qualifying ballot':entry.method==='noPicks'?'No picks submitted · Drawn at random':entry.method==='starter'?esc(state.players[entry.by].name)+' broke the tie':entry.method==='timeout'?'Drawn from the tied cards after timeout':'Most players selected this card';
    return '<article class="move-entry"'+identity+'><strong>Opening card · '+math(DECK[entry.card].name)+'</strong><p>'+why+'</p><p class="hint">'+entry.cards.map((id,i)=>math(DECK[id].name)+' · '+entry.counts[i]).join(' / ')+'</p></article>';
  }
  if(entry.kind){
    const name=state.players[entry.by]?.name||'Player';
    const text=entry.kind==='exchange'?'exchanged '+entry.count+' card'+(entry.count===1?'':'s')+' and passed':entry.kind==='timeout'?'ran out of time and passed':entry.kind==='skipped'?'had their turn skipped':'passed their turn';
    return '<article class="move-entry turn-event"'+identity+'><strong>'+esc(name)+'</strong> '+text+'<p class="hint">Round '+entry.round+(entry.kind==='exchange'?' (replacement drawn)':entry.kind==='timeout'?' (cards and score kept)':' (cards kept)')+'</p></article>';
  }
  const [label,tone]=entry.incomplete?['Move incomplete','declined']:entry.verdict?(entry.decisionBy&&entry.verdict==='unresolved'?[entry.decisionBy==='none'?'AI review unavailable':'Unresolved','pending']:reviewResult(entry.verdict)):['Submitted','submitted'];
  const name=state.players[entry.by]?.name||'Player',reason=briefReview(entry);
  const source=entry.placedBy===undefined?'':' explained a card placed by '+esc(state.players[entry.placedBy].name);
  const awarded=entry.pointsAwarded===undefined?'':'<p class="timeline-reason">'+esc(name)+' earned '+entry.pointsAwarded+' points.</p>';
  const decision=entry.verdict?'<div class="ai-decision '+tone+'"><strong>'+label+(entry.decisionBy==='table'?' by table vote':tone==='pending'||entry.incomplete?'':' by AI')+'</strong>'+(reason?'<p class="timeline-reason">'+math(reason)+'</p>':'')+connectionFeedback(entry.connections,entry.neighbors)+awarded+'</div>':'<p class="hint timeline-waiting" role="status">'+esc(entry.waiting)+'</p>';
  const counts=entry.voteTotals;
  const totals=counts?'<p class="hint">'+(counts.agree||0)+' Agree · '+(counts.disagree||0)+' Disagree · '+(counts.unsure||0)+' Unsure'+(counts.absent?' · '+counts.absent+' No vote':'')+'</p>':'';
  const appeal=entry.appeal?'<p class="timeline-reason"><strong>'+esc(state.players[entry.appeal.by]?.name)+' appealed</strong> · '+math(entry.appeal.text)+'</p>':'';
  const appealStatus=entry.appealStatus?'<p class="hint">'+esc(entry.appealStatus)+'</p>':'';
  return '<article class="move-entry"'+identity+'><strong>'+esc(name)+(source||' submitted')+'</strong>'+(entry.card?'<p class="timeline-concepts">'+math(entry.card)+' with '+entry.neighbors.map(math).join(', ')+'</p>':'')+'<p class="timeline-answer">'+math(entry.submitted)+'</p>'+totals+(entry.votesHidden?'':publicReviews(entry))+appeal+decision+appealStatus+(entry.supportOutcome?'<p class="hint timeline-waiting">'+esc(entry.supportOutcome)+'</p>':'')+'</article>';
}
function practicePanel(lesson) {
  if(state.solo||!lesson.question)return '';
  const attrs='data-lesson="'+esc(lesson.uid)+'"';
  const answer=practiceDrafts[lesson.uid]??lesson.attempt?.text??'';
  return '<details data-panel="practice-'+esc(lesson.uid)+'"><summary>Optional practice question</summary><p>'+math(lesson.question)+'</p><label>Your private answer<textarea id="practiceAnswer" '+attrs+' maxlength="1200">'+esc(answer)+'</textarea></label><div class="actions">'+btn('practice','Submit &amp; compare','primary',attrs)+btn('revealPractice','Show worked solution','secondary',attrs)+'</div>'+(lesson.solution?'<blockquote>'+math(lesson.solution)+'</blockquote>':'')+'</details>';
}
function learningPanel() {
  const title='<section class="panel lesson-panel connection-lesson"><h2>Learn from this connection</h2>';
  const accepted=(state.learning??[]).filter(lesson=>lesson.pointsAwarded!==undefined);
  if(!accepted.length)return title+'<p class="subtext">No accepted connections yet. Your first accepted move will appear here.</p></section>';

  const neighbors=lesson=>lesson.acceptedNeighborIds?.map(id=>DECK[id].name)??lesson.neighbors;
  const lesson=accepted.find(l=>l.uid===selectedLessonId)||accepted.at(-1);
  const options=accepted.slice().reverse().map(record=>'<option value="'+esc(record.uid)+'" '+(record.uid===lesson.uid?'selected':'')+'>'+
    esc(record.card)+' with '+neighbors(record).map(esc).join(', ')+(record.round?' (Round '+record.round+')':'')+'</option>').join('');
  const cards=neighbors(lesson);
  const identitySquare=cards.length===1&&[lesson.card,cards[0]].includes('Identity Matrix')&&[lesson.card,cards[0]].includes('Square Matrix');
  const explanation=lesson.explanation||(identitySquare?'An identity matrix has the same number of rows and columns, so it is square. A square matrix need not be the identity.':lesson.submitted);
  const example=lesson.example||(identitySquare?'[[1,0],[0,1]] is the 2 × 2 identity. It has two rows and two columns. [[2,0],[0,1]] is also square, but it is not the identity.':'');
  const loading=lesson.teachingJob?.expires>Date.now();
  const review=lesson.decisionBy==='table'?'Accepted by the table':lesson.decisionBy==='none'?'Accepted':'Accepted after review';
  return title+
    (accepted.length>1?'<label>Choose a connection<select id="lessonSelect">'+options+'</select></label>':'')+
    '<p class="hint">'+review+'</p><p class="lesson-concepts"><strong>'+math(lesson.card)+'</strong> with '+cards.map(math).join(', ')+'</p>'+
    '<div class="connection-lesson-content"><div><h3>Why it works</h3>'+
    (!lesson.explanation&&!identitySquare?'<p class="hint">Accepted explanation</p>':'')+'<p>'+math(explanation)+'</p></div>'+
    '<div><h3>Worked example</h3>'+(example?'<div class="lesson-example">'+math(example)+'</div>':
      '<p class="hint" role="status">'+(loading?'Preparing an example for these cards…':esc(lesson.teachingError||'A worked example is not available yet.'))+'</p>'+
      (loading?'':btn('retryLesson','Get worked example','secondary','data-lesson="'+esc(lesson.uid)+'"')))+
    '</div></div>'+(lesson.example?practicePanel(lesson):'')+'</section>';
}
function updateTurnClock(){
  const openingClock=$('#openingClock');
  if(openingClock){openingClock.textContent=(state.opening.leaders?'Tie-break · ':'Voting · ')+Math.max(0,Math.ceil((state.opening.deadline-Date.now())/1000))+'s left';return;}
  const supportClock=$('#supportClock');
  const reviewClock=$('#reviewClock'),clock=reviewClock||supportClock||$('#turnClock');
  if(!clock)return;
  const deadlines={voting:state.pending?.reviewDeadline,appeal:state.pending?.appealDeadline,checking:state.pending?.aiDeadline,clarify:state.pending?.followUpDeadline,retry:state.pending?.followUpDeadline};
  const retryButton=$('[data-action=retryPeerAI]');
  if(retryButton)retryButton.disabled=Date.now()<state.pending.aiRetryAt;
  const deadline=reviewClock?deadlines[state.pending.stage]:supportClock?state.pending.supportOffer.expires:state.turnDeadline;
  const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' left';
  clock.classList.toggle('urgent',seconds<=15);
}
setInterval(updateTurnClock,500);
function game() {
  const over=['settle','over'].includes(state.phase),turn=state.players[state.turn];
  app.innerHTML=roomTop(over?'Final scores':'Round '+state.round)+'<section class="score-strip panel" aria-label="Scoreboard"><h2>Scoreboard</h2>'+seats()+'</section><div class="gamecolumns inplay"><div class="flow">'+(over?'<section class="winner"><span class="smallcap">Game complete</span><h2>'+(state.phase==='settle'?'Pending final review':state.options.coop?'Team total '+state.players.reduce((n,p)=>n+p.score,0)+' / '+state.options.target:esc(state.winners.map(i=>state.players[i].name).join(' & '))+(state.winners.length===1?' wins!':' share the win!'))+'</h2>'+btn('new','Create another room')+'</section>':'<div class="turnbar"><b>'+esc(state.phase==='review'?'Table review':state.me===state.turn?'Your turn':turn.name+'’s turn')+'</b><span>'+state.options.mode+', '+state.options.target+' pts'+(state.finishing?' (final round)':'')+'</span></div>')+drawBoard()+(over?'':state.phase==='review'?review()+hand():hand()+placement())+'</div><aside class="flow"><details class="panel compact-panel" data-panel="discussion"><summary>Table discussion</summary><div class="messages">'+(state.chat.length?state.chat.map(m=>'<article class="chat-message'+(m.who===state.me?' own-message':'')+'"><strong>'+esc(state.players[m.who].name)+'</strong><p>'+math(m.text)+'</p></article>').join(''):'<p class="hint">Ask a question or discuss a connection.</p>')+'</div><form id="chatForm"><input aria-label="Table message" id="chat" maxlength="500" placeholder="Message the table" value="'+esc(chat)+'"><button class="secondary">Send</button></form></details>'+'</aside></div>';
  const side=app.querySelector('aside'),recent=state.discoveries?.at(-1);
  if(state.phase==='play'&&!state.solo&&state.turnDeadline){
    app.querySelector('.turnbar').insertAdjacentHTML('beforeend','<time id="turnClock" title="Turn passes at zero"></time>');
  }
  updateTurnClock();

  if(state.me===0&&state.phase==='play'&&state.turn!==0&&!state.players[state.turn].online)app.querySelector('.turnbar').insertAdjacentHTML('afterend',skipControl('skipTurn',state.turn));
  app.querySelector('.inplay').insertAdjacentHTML('afterend',learningPanel());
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
    if(pendingTurn){app.querySelector('.turnbar').insertAdjacentHTML('afterend','<div class="turnbar" role="status">Thinking through the connection…</div>');
      setTimeout(()=>{if(!busy&&state===scheduled)move({type:'soloNext'});},150);const scheduled=state;}
    const inviteButton=app.querySelector('.roomhead [data-action="invite"]');inviteButton?.remove();
  }
  if(state.options.coop)side.insertAdjacentHTML('afterbegin','<section class="panel"><h2>Team goal</h2><p>'+state.players.reduce((n,p)=>n+p.score,0)+' / '+state.options.target+' points</p></section>');
  if(state.appeals?.length){const a=state.appeals[0];side.insertAdjacentHTML('afterbegin','<section class="panel"><h2>Pending appeals ('+state.appeals.length+')'+'</h2><p>'+esc(state.players[a.by].name)+'<br>'+esc(DECK[a.id].name)+' with '+a.links.map(i=>esc(DECK[i].name)).join(', ')+'</p><blockquote>'+math(a.text)+'</blockquote>'+(a.ruling?'<p><strong>AI review</strong><br>'+math(a.ruling.reason)+'</p>':'')+(a.objections||[]).map(o=>'<p><strong>Objection</strong> '+math(o)+'</p>').join('')+'<p>'+a.total+' points under review. The host records the independent ruling.</p>'+appealControls(a)+'</section>');}
  side.insertAdjacentHTML('afterbegin','<section class="panel timeline-panel"><h2>Move timeline</h2>'+timeline()+'</section>');
  if(recent){
    document.querySelectorAll('.boardcard').forEach(b=>{if([recent.id,...recent.links.map(k=>state.board[k])].includes(+b.dataset.id))b.classList.add('lit');});
  }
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
  const openPanels=[...app.querySelectorAll('details[data-panel][open]')].map(el=>el.dataset.panel);
  const history=$('#earlierMoves');
  const listScroll=history?.scrollTop;
  const anchor=listScroll>0?Array.from(history.children).find(entry=>entry.getBoundingClientRect().bottom>history.getBoundingClientRect().top):null;
  const anchorOffset=anchor?anchor.getBoundingClientRect().top-history.getBoundingClientRect().top:0;
  const handScroll=app.querySelector('.hand')?.scrollLeft;
  const prev=document.activeElement,focusId=prev?.id;
  let start,end;try{start=prev.selectionStart;end=prev.selectionEnd;}catch{}
  $('#cheatnav').classList.toggle('on',page==='cheatsheet');
  $('#playnav').classList.toggle('on',page==='play');$('#decknav').classList.toggle('on',page==='library');
  if(page==='cheatsheet')cheatSheet();else if(page==='library')library();else if(!state)home();else if(state.phase==='lobby')lobby();else if(state.phase==='opening')openingScreen();else game();
  for(const id of openPanels)app.querySelector('[data-panel="'+id+'"]')?.setAttribute('open','');
  const updatedHistory=$('#earlierMoves');
  if(updatedHistory&&listScroll!=null){
    updatedHistory.scrollTop=listScroll;
    const matchingEntry=anchor&&Array.from(updatedHistory.children).find(entry=>entry.dataset.entryId===anchor.dataset.entryId);
    if(matchingEntry)updatedHistory.scrollTop+=matchingEntry.getBoundingClientRect().top-updatedHistory.getBoundingClientRect().top-anchorOffset;
  }
  if(app.querySelector('.hand')&&handScroll!=null)app.querySelector('.hand').scrollLeft=handScroll;
  document.body.classList.toggle('playing',page==='play'&&!!state&&state.phase!=='lobby');
  if(focusId&&app.contains(document.getElementById(focusId))){const el=document.getElementById(focusId);el.focus({preventScroll:true});if(start!=null)try{el.setSelectionRange(start,end);}catch{}}
}
function apply(data) {
  if(data.revision<revision)return;
  const next=data.state,stamp=[next.phase,next.round,next.turn,next.pending?.id,next.pending?.uid,next.peerReview?next.pending?.stage:'',next.pending?.supportOffer?.by,next.pending?.challenge?.by,next.pending?.support?.by].join('/');
  if(stamp!==lastUpdate){selected=null;cell=null;explanation='';exchanging=false;chosenLinks=null;reviewLinks=null;responseType='';reviewDraft='';skipRequest=null;lastUpdate=stamp;}
  if(appealDraft&&appealDraft.key!==JSON.stringify(next.appeals?.[0]))appealDraft=null;
  state=next;revision=data.revision;render();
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
  try {
    name=$('#name').value.trim();if(!name)throw new Error('Enter your name.');
    code=mode==='join'?$('#roomCode').value.trim().toUpperCase():rng(6).map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
    if(!/^[A-Z2-9]{6}$/.test(code))throw new Error('Enter a six-character room code.');
    token=getSaved('room-'+code)||makeToken();save('room-'+code,token);
    const data=await request({type:mode==='join'?'join':'create',name,solo:mode==='solo',difficulty:$('#difficulty')?.value});
    history.pushState({},'','?room='+code);apply(data);
  }catch(e){notify(e.message);}finally{busy=false;}
}
async function move(action,errorTarget) {
  if(busy)return false;busy=true;
  if(state?.pending&&['vote','referee','tableDecision','appealMove','skipReviewer','supportAnswer','skipSupporter','challenge','worked','defer','revise','retryPeerAI','closeAIReview'].includes(action.type))action={...action,submissionId:state.pending.uid};
  if(['play','pass','hint'].includes(action.type))action={...action,turnRound:state.round};
  if(action.type==='soloNext')action={...action,turnRound:state.round,turnSeat:state.turn,
    submissionId:state.pending?.uid??null,reviewStage:state.pending?.stage??null};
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
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action,id=Number(b.dataset.id);
  switch(action) {
    case 'close':dialog.close();return;
    case 'openGuide':guide();return;
    case 'guideSection':{
      const chapter=$('#guide-'+b.dataset.chapter);
      chapter.querySelector('h3').focus({preventScroll:true});
      const content=$('#guideContent');
      content.scrollTop+=chapter.getBoundingClientRect().top-content.getBoundingClientRect().top-16;
      return;
    }
    case 'practice':case 'revealPractice':case 'retryLesson':await move({type:action,lessonId:b.dataset.lesson,text:practiceDrafts[b.dataset.lesson]??state.learning.find(l=>l.uid===b.dataset.lesson)?.attempt?.text??''});return;
    case 'skipReviewer':case 'skipTurn':
      skipRequest={type:action,player:Number(b.dataset.player)};render();$('#confirmSkip')?.focus();return;
    case 'cancelSkip':skipRequest=null;render();return;
    case 'confirmSkip':
      if(skipRequest&&await move(skipRequest,'skipError')){skipRequest=null;render();}
      return;
    case 'soloTab':case 'createTab':case 'joinTab':
      mode=action.slice(0,-3);render();app.querySelector('[data-action="'+action+'"]')?.focus();return;
    case 'soloSkip':await move({type:'soloSkip'});return;
    case 'hint':
      if(busy)return;
      hintPending=true;render();
      try{await move({type:'hint'});}
      finally{hintPending=false;render();}
      return;
    case 'soloNext':await move({type:'soloNext'});return;
    case 'openModule':
      lib=Number(b.dataset.moduleIndex);search='';page='library';render();$('#libraryTitle')?.focus();return;
    case 'deckOverview':
      page='play';render();$('#deckOverview')?.focus();return;
    case 'inspect':inspect(id);return;
    case 'previewPrev':case 'previewNext':
      previewIndex=(previewIndex+(action==='previewPrev'?-1:1)+previewCards.length)%previewCards.length;
      syncPreview();return;
    case 'invite':await invite();return;
    case 'copyInvite':await copyInvite();return;
    case 'openerVote':await move({type:action,ids:[...openingDraft].filter(id=>state.opening.cards.includes(id))});return;
    case 'openerTie':await move({type:action,id});return;
    case 'tutorPrompt':chat=b.dataset.prompt;$('#chat').value=chat;$('#chat').focus();return;
    case 'start':await move({type:'start',options:opts});return;
    case 'select':
      selected=selected===id?null:id;chosenLinks=null;render();return;
    case 'cell':cell=b.dataset.pos;chosenLinks=null;render();$('#explain')?.focus();return;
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
      if(action==='reject'){responseType='objection';reviewDraft='';render();$('#response')?.focus();return;}
      const links=action==='approve'?(state.solo?null:reviewLinks)??state.pending.links.map(l=>l.pos):[];
      await move({type:'vote',choice:action==='approve'?'agree':'unsure',links});return;
    }
    case 'appealMove':
      responseType='appealMove';reviewDraft=state.pending.votes[state.me]?.objection??'';render();$('#response')?.focus();return;
    case 'referee':case 'tableDecision':await move({type:action});return;
    case 'skipSoloReview':
    case 'worked':case 'defer':case 'retryPeerAI':case 'closeAIReview':await move({type:action});return;
    case 'revise':responseType='revise';reviewDraft=state.pending.supportOffer?.text??state.pending.challenge?.text??state.pending.explanation;render();$('#response')?.focus();return;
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

setInterval(()=>{
  if(document.hidden||busy||!state?.solo||state.turn!==0||state.phase!=='review')return;
  const p=state.pending;
  if(p?.autoRetryAt&&Date.now()>=p.autoRetryAt&&lastSoloAutoRetry!==p.uid){
    lastSoloAutoRetry=p.uid;
    move({type:'soloNext'}).then(saved=>{if(!saved&&state?.pending?.uid===p.uid)render();});
  }
},2000);
