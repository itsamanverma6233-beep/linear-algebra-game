// A head-to-tail construction for the basis u=(1,0), v=(1,1).
const coefficients = {u:2, v:3};
const signed = n => String(n).replace('-', '−');
const bound = 3;
let plateCount = 0;

function equation(a,b) {
  return signed(a) + 'u ' + (b < 0 ? '−' : '+') + ' ' + Math.abs(b) + 'v = (' + signed(a+b) + ', ' + signed(b) + ')';
}

function arrow(x1,y1,x2,y2,ink,open=false) {
  const length = Math.hypot(x2-x1,y2-y1);
  if (!length) return '';
  const dx = (x2-x1)/length, dy = (y2-y1)/length;
  const tip = 8, width = 3.8;
  const baseX = x2-tip*dx, baseY = y2-tip*dy;
  return `<g class="sp-${ink}"><path d="M${x1} ${y1} L${open ? x2 : baseX} ${open ? y2 : baseY}" fill="none" stroke="currentColor" stroke-width="${open ? 1.8 : 2.8}" ${open?'stroke-dasharray="5 4"':''}/>
    <path d="M${baseX-width*dy} ${baseY+width*dx} L${x2} ${y2} L${baseX+width*dy} ${baseY-width*dx}" fill="${open?'none':'currentColor'}" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></g>`;
}

function drawing(a,b,id) {
  const w=416,h=230,pad=24;
  const minX=Math.min(0,a,b,a+b), maxX=Math.max(0,a,b,a+b);
  const minY=Math.min(0,b), maxY=Math.max(0,b);
  const step= Math.min(43, (w-2*pad)/(maxX-minX+1.8), (h-2*pad)/(maxY-minY+1.4));
  const ox=(w-(maxX+minX)*step)/2, oy=(h+(maxY+minY)*step)/2;
  const x=n=>ox+n*step, y=n=>oy-n*step;
  let grid='',ticks='';
  for(let i=Math.ceil((7-ox)/step); x(i)<w-7; i++){
    grid+=`M${x(i)} 0v${h}`;
    if(i) ticks+=`<path d="M${x(i)} ${oy-2.6}v5.2"/><text x="${x(i)}" y="${h-7}" text-anchor="middle">${signed(i)}</text>`;
  }
  for(let j=Math.ceil((oy-h+16)/step); y(j)>7; j++){
    grid+=`M0 ${y(j)}h${w}`;
    if(j && y(j)>17) ticks+=`<path d="M${ox-2.6} ${y(j)}h5.2"/><text x="6" y="${y(j)-3}">${signed(j)}</text>`;
  }
  const span= a && b ? `<path fill="url(#${id}-hatch)" d="M${ox} ${oy} L${x(a)} ${oy} L${x(a+b)} ${y(b)} L${x(b)} ${y(b)}Z"/><path class="sp-construction" d="M${ox} ${oy}L${x(b)} ${y(b)}H${x(a+b)}"/>` : '';
  return `<defs><pattern id="${id}-hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M-1 1l2 -2m-2 7l7 -7m-2 7l2 -2" stroke="currentColor" stroke-width=".7"/></pattern></defs>
  <path class="sp-grid" d="${grid}"/><g class="sp-axes"><path d="M0 ${oy}H${w} M${ox} 0V${h}"/></g>
  <g class="sp-ticks">${ticks}</g>${span}
  ${arrow(ox,oy,x(a),oy,'u')}${arrow(x(a),oy,x(a+b),y(b),'v')}
  ${a && b ? arrow(ox,oy,x(a+b),y(b),'sum',true) : ''}
  <circle cx="${ox}" cy="${oy}" r="3.5" fill="var(--sp-paper)" stroke="var(--sp-pine)" stroke-width="1.5"/>
  <g class="sp-math-type"><text x="${w-9}" y="${oy-6}" text-anchor="end">x</text><text x="${ox+7}" y="16">y</text><text class="sp-origin" x="${ox-7}" y="${oy+14}" text-anchor="end">O</text></g>`;
}

function control(key, description) {
  return `<div class="sp-control sp-${key}" role="group" aria-label="Coefficient of ${key}">
    <span class="sp-key"><i>${key}</i> = ${description}</span>
    <div class="sp-stepper"><button type="button" data-sp-key="${key}" data-sp-change="-1" aria-label="Decrease coefficient of ${key}">−</button>
    <span class="sp-count" data-sp-count="${key}">${signed(coefficients[key])}</span>
    <button type="button" data-sp-key="${key}" data-sp-change="1" aria-label="Increase coefficient of ${key}">+</button></div>
  </div>`;
}

export function studyPlate() {
  const id='linear-combination-'+(++plateCount);
  const {u,v}=coefficients;
  return `<figure class="study-plate" data-study-plate id="${id}">
    <figcaption class="sp-heading"><strong>Build a linear combination</strong><span>Adjust the coefficients to move the endpoint.</span></figcaption>
    <div class="sp-body"><div class="sp-plot">
    <svg role="img" data-sp-geometry viewBox="0 0 416 230" aria-label="Head-to-tail vector addition. ${equation(u,v)}. Each grid square is one unit.">${drawing(u,v,id)}</svg>
    </div><div class="sp-instruments">
    ${control('u','(1, 0)')}${control('v','(1, 1)')}
    <div class="sp-result"><span>Resultant vector</span><output aria-live="polite" data-sp-equation>${equation(u,v)}</output></div>
    </div></div></figure>`;
}

function update(plate) {
  const {u,v}=coefficients;
  const result=equation(u,v);
  const geometry=plate.querySelector('[data-sp-geometry]');
  geometry.innerHTML=drawing(u,v,plate.id);
  geometry.setAttribute('aria-label','Head-to-tail vector addition. '+result+'. Each grid square is one unit.');
  plate.querySelector('[data-sp-equation]').textContent=result;
  for(const key of ['u','v']){
    plate.querySelector('[data-sp-count="'+key+'"]').textContent=signed(coefficients[key]);
  }
  for(const button of plate.querySelectorAll('[data-sp-change]')){
    button.disabled=Math.abs(coefficients[button.dataset.spKey]+Number(button.dataset.spChange))>bound;
  }
}

export function bindStudyPlate(root=document) {
  const plate=root.matches?.('[data-study-plate]')?root:root.querySelector('[data-study-plate]');
  if(!plate||plate.dataset.spBound)return;
  plate.dataset.spBound='true';
  update(plate);
  plate.addEventListener('click',e=>{
    const button=e.target.closest('[data-sp-key]');
    if(!button||button.disabled)return;
    const key=button.dataset.spKey;
    coefficients[key]=Math.max(-bound,Math.min(bound,coefficients[key]+Number(button.dataset.spChange)));
    update(plate);
  });
}
