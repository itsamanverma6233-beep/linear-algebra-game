import { DECK } from './deck.js';
import { MODULES } from './rules.js';

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const svg = body => '<svg class="cf-plate" aria-hidden="true" viewBox="0 0 220 136" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
const path = (d, attrs='') => '<path d="'+d+'" '+attrs+'/>';
const line = (a,b,attrs='') => path('M'+a+'L'+b,attrs);
const linework = (lines,attrs='') => '<g '+attrs+'>'+lines.join('')+'</g>';
const solid = 'fill="currentColor" stroke="none"';
const tint = 'fill="var(--cf-shade)" stroke="currentColor" stroke-width="1.6"';
const hair = 'stroke-width=".9" opacity=".56"';
const dashed = 'stroke-width="1" stroke-dasharray="3 4" opacity=".68"';
const node = (p,r=2.6) => '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" '+solid+'/>';
const ring = (p,r,attrs='') => '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" '+attrs+'/>';
const plus = (a,b) => [a[0]+b[0],a[1]+b[1]];
const scale = (v,k) => [v[0]*k,v[1]*k];
function arrow(a,b,width=2.5) {
  const theta=Math.atan2(b[1]-a[1],b[0]-a[0]),size=4.7+width;
  const wing=angle=>[b[0]-size*Math.cos(theta+angle),b[1]-size*Math.sin(theta+angle)];
  return line(a,b,'stroke-width="'+width+'"')+path('M'+b+'L'+wing(.46)+'L'+wing(-.46)+'Z',solid);
}
function label(x,y,s,attribute='') {
  return '<text x="'+x+'" y="'+y+'" stroke="none" fill="currentColor" font-family="Georgia, serif" font-size="14" font-style="italic" '+attribute+'>'+escape(s)+'</text>';
}
function plane(o,u,v,steps=5) {
  const corners=[o,plus(o,u),plus(plus(o,u),v),plus(o,v)];
  const mesh=[];
  for(let i=1;i<steps;i++){
    const a=plus(o,scale(u,i/steps)),b=plus(o,scale(v,i/steps));
    mesh.push(line(a,plus(a,v)),line(b,plus(b,u)));
  }
  return path('M'+corners.join('L')+'Z',tint)+linework(mesh,hair);
}
function basis() {
  const o=[105,112],u=[66,-26],v=[-51,-31],w=[0,-51];
  return line([19,105],[195,36],dashed)+line([37,70],[185,130],dashed)+
    plane(plus(o,w),u,v,6)+plane(o,v,w,6)+plane(o,u,w,6)+
    arrow(o,plus(o,scale(u,1.43)))+arrow(o,plus(o,scale(v,1.48)))+
    arrow(o,plus(o,scale(w,1.98)),2.2)+node(o)+
    label(202,82,'u')+label(15,64,'v')+label(111,18,'w');
}
function eigen() {
  const o=[108,66];
  let contours='';
  for(let i=0;i<=8;i++){
    const rx=32+7*i;
    contours+='<ellipse cx="108" cy="66" rx="'+rx+'" ry="39" stroke-width="'+(i===8?2.3:i===0?1.7:.85)+'" opacity="'+(i===8||i===0?1:.6)+'"/>';
  }
  return '<g transform="rotate(-15 108 66)">'+
    line([7,66],[209,66],dashed)+line([108,13],[108,121],dashed)+
    contours+arrow(o,[196,66],2.8)+arrow(o,[140,66],3.2)+node(o)+
    node([76,66],2)+label(138,58,'v')+label(188,57,'Av')+'</g>';
}
function perpendicular(unit=false) {
  const o=[102,89],u=[72,-36],v=unit?[-36,-72]:[-30,-60],corner=plus(plus(o,u),v);
  const rightMark=plus(o,scale(u,.14)),markEnd=plus(o,scale(v,.14));
  return ring(o,43,dashed)+line(plus(o,scale(u,-1)),plus(o,scale(u,1.36)),hair)+
    line(plus(o,scale(v,-.58)),plus(o,scale(v,1.35)),hair)+
    plane(o,u,v,6)+line(o,corner,dashed)+
    path('M'+rightMark+'L'+plus(rightMark,scale(v,.14))+'L'+markEnd,'stroke-width="2"')+
    arrow(o,plus(o,scale(u,1.2)),3.1)+arrow(o,plus(o,scale(v,1.2)),3.1)+node(o)+
    label(193,52,'u')+label(54,17,'v');
}
function axes(){
  return line([14,104],[207,104],hair)+line([52,126],[52,12],hair);
}
function vectors(kind) {
  const o=[52,104],u=[68,-16],v=[28,-55];
  const a=plus(o,u),b=plus(o,v),sum=plus(a,v);
  if(kind==='zero')return axes()+ring(o,5,'stroke-width="2"')+node(o,2)+label(61,98,'0');
  if(kind==='depend')return axes()+line([19,118],[203,41],dashed)+arrow(o,[179,51],2.8)+arrow(o,[115.5,77.5],3.1)+node(o)+label(117,71,'v')+label(178,44,'2v');
  if(kind==='single')return axes()+line([52,35],[153,35],dashed)+line([153,35],[153,104],dashed)+arrow(o,[153,35],3.2)+node(o)+label(158,37,'v');
  if(kind==='unit')return ring([95,69],43,'stroke-width="1.2"')+line([41,69],[151,69],hair)+line([95,17],[95,120],hair)+arrow([95,69],[129.4,43.2],3)+node([95,69])+label(128,32,'‖u‖ = 1');
  const backdrop=kind==='span'?plane(o,u,v,5):line(a,sum,dashed)+line(b,sum,dashed);
  return axes()+backdrop+arrow(o,a)+arrow(o,b)+node(o)+(kind==='sum'?arrow(o,sum,3):'')+label(a[0]+6,a[1]+3,'u')+label(b[0]-13,b[1]-4,'v');
}
function cells(values,highlight) {
  const rows=values.length,cols=values[0].length;
  const step=Math.min(32,136/cols,93/rows),left=110-cols*step/2,top=68-rows*step/2;
  let body='';
  values.forEach((row,y)=>row.forEach((value,x)=>{
    const cx=left+step*(x+.5),cy=top+step*(y+.5);
    if(highlight?.(x,y))body+='<rect x="'+(cx-step*.44)+'" y="'+(cy-step*.44)+'" width="'+step*.88+'" height="'+step*.88+'" fill="var(--cf-shade)" stroke="none"/>';
    body+=label(cx,cy+step*.23,value,'text-anchor="middle" style="font-size:'+step*.73+'px;font-style:normal"');
  }));
  return body+path('M'+(left+2)+','+top+'h-8v'+(rows*step)+'h8 M'+(left+cols*step-2)+','+top+'h8v'+(rows*step)+'h-8','stroke-width="2.1"');
}
function mapped(type){
  const o=[65,103];
  let u=[69,0],v=[26,-66];
  if(type==='reflection'){u=[-55,0];v=[0,-60];o[0]=111;}
  if(type==='contraction'){u=[38,0];v=[0,-38];}
  if(type==='expansion'){u=[101,0];v=[0,-78];}
  if(type==='identity'){u=[59,0];v=[0,-59];}
  return line([12,o[1]],[206,o[1]],hair)+line([o[0],125],[o[0],12],hair)+path('M'+o+'h59v-59h-59Z',dashed)+plane(o,u,v,5)+arrow(o,plus(o,u))+arrow(o,plus(o,v))+node(o);
}
function projection() {
  const o=[40,106],p=[143,106],v=[143,28];
  return line([10,106],[210,106],hair)+path('M'+o+'L'+v+'L'+p+'Z',tint)+
    line(v,p,dashed)+path('M133,106v-10h10','stroke-width="1.7"')+
    arrow(o,v,3)+arrow(o,p,3)+node(o)+label(148,30,'v');
}
function system(type){
  const first=line([31,107],[183,31],'stroke-width="2.6"');
  if(type==='parallel')return axes()+first+line([36,122],[188,46],'stroke-width="2.6"');
  if(type==='coincident')return axes()+first+line([31,107],[183,31],'stroke="var(--cf-paper)" stroke-width="1.3" stroke-dasharray="6 6"');
  return axes()+first+line([57,19],[154,116],'stroke-width="2.4"')+node([107,69],4)+ring([107,69],8,'stroke-width="1.2"');
}
function norm(){
  return path('M47,102h122v-72Z',tint)+path('M156,102v-13h13','stroke-width="1.5"')+
    arrow([47,102],[169,30],3)+label(102,122,'a')+label(179,71,'b')+label(99,61,'‖v‖');
}
function angle(){
  const o=[52,110];
  return path('M'+o+'l36,-12a38,38 0 0 0 -16,-20Z',tint)+arrow(o,[186,66],2.6)+
    arrow(o,[101,27],2.6)+node(o)+label(95,84,'θ')+label(187,60,'u')+label(105,25,'v');
}
function symmetry(){
  const values=[['a','b','c'],['b','d','e'],['c','e','f']];
  return cells(values,(x,y)=>x===y);
}
// Individual plates illustrate the named object. Symbol plates keep exact examples
// and long theorem statements legible without adding a possible gameplay answer.
const plates=new Map();
function assign(ids,draw){for(const id of ids)plates.set(id,draw);}
assign([124,110,117,131,132],basis);
assign([137,136,144],eigen);
assign([164,165,166,172,175,178],perpendicular);
assign([180],()=>perpendicular(true));
assign([7,128,51],()=>vectors('single'));
assign([83,112,42],()=>vectors('zero'));
assign([43,2],()=>vectors('sum'));
assign([44,113,115,116,126],()=>vectors('span'));
assign([46,99],()=>vectors('independent'));
assign([47],()=>vectors('depend'));
assign([161],()=>vectors('unit'));
assign([1,14,15,22,23,40,48],()=>system('intersect'));
assign([16],()=>system('parallel'));
assign([41],()=>system('coincident'));
assign([53,62,63,70,71,86,90,92,93,95],()=>mapped('shear'));
assign([66,67],()=>mapped('reflection'));
assign([72],()=>mapped('contraction'));
assign([73,74],()=>mapped('expansion'));
assign([76,80,81,125],()=>mapped('identity'));
assign([68,69,91,94,114,122,179,181,182],projection);
assign([158,159,160,167],norm);
assign([157,173,174],angle);
assign([184,185,188],symmetry);
const sample=[['1','2','0'],['0','3','1']];
assign([3,6,11,109],()=>cells(sample));
assign([4],()=>cells(sample,(_x,y)=>y===0));
assign([5,32],()=>cells(sample,(x)=>x===0));
assign([8],()=>cells([['2','−1','3']]));
assign([9],()=>cells([['2'],['−1'],['3']]));
assign([77,78,141],()=>cells([['2','0','0'],['0','3','0'],['0','0','1']],(x,y)=>x===y));
assign([82],()=>cells([['0','0'],['0','0']]));
assign([24,25,27,31,33,38,142],()=>cells([['2','1','3'],['0','4','5'],['0','0','1']],(x,y)=>x===y));
assign([26,29],()=>cells([['1','0','2'],['0','1','3']],(x,y)=>x===y));
assign([108],()=>cells([['a','b'],['c','d']]));
const inscriptions = {
  0:'ax + by = c',10:'α ∈ ℝ',12:'dim(ℝ³) = 3',13:'S₁ = S₂',17:'[ A | b ]',
  18:'R₂ ← R₂ − R₁',19:'R₂ ← R₂ + cR₁',20:'Rᵢ ⇄ Rⱼ',21:'Rᵢ ← cRᵢ, c ≠ 0',
  34:'[ A | b ]',35:'x₁',36:'t ∈ ℝ',37:'xₙ, …, x₁',45:'Ax = 0',
  50:'[ 0  0 | 0 ]',52:'Ax = b',58:'T : V → W',59:'T : V → W',60:'T(V)',61:'T(V)',
  64:'T(V) = W',65:'Tu = Tv ⇒ u = v',75:'[ T(e₁)  T(e₂) ]',84:'AB',85:'Aᵀ',
  89:'A⁻¹',107:'Σⱼ aᵢⱼ Cᵢⱼ',111:'ℝⁿ',118:'Col A',119:'rank A',120:'dim Nul A',
  121:'nullity A',123:'T(V)',127:'x = Σ cᵢbᵢ',129:'[x]ᴮ',130:'P',133:'dim Col A',
  134:'dim Nul A',135:'rank A + nullity A = n',138:'det(λI − A) = 0',139:'λ ≠ 0',
  140:'P⁻¹AP',143:'PDP⁻¹',145:'PDP⁻¹',147:'λ₁ ≠ λ₂',148:'λ ∈ ℝ',162:'‖u − v‖',
  170:'QᵀQ = I',183:'q₁, q₂, …',190:'QDQᵀ',191:'QᵀAQ'
};
function inscription(s) {
  const size=Math.min(39,325/Math.max(s.length,1));
  return path('M29,31h13m-13,0v8 M191,105h-13m13,0v-8',hair)+
    label(110,71,s,'text-anchor="middle" dominant-baseline="middle" style="font-size:'+size+'px"');
}
const matrixLiteral = name => /^\[.*;.*\]$/.test(name);
const symbolsOnly = name => /^(det\(|[uAxQ(ℝ{‖]|dist \(|[−0-9])/.test(name) && !/\s(?:is|has|maps|matrix|form|row|of|an|only|a|or)\s/i.test(name);
function statement(s) {
  const lines=[];
  // Keep polynomial factors and inner products together across line breaks.
  const words=s.startsWith('det(') ? s.match(/det\([^)]+\)|\([^()]+\)|[^\s()]+/g) : s.split(' ');
  for(const word of words){
    const i=lines.length-1;
    if(i<0 || lines[i].length+word.length>16 || (word==='=' && lines[i].length>7))lines.push(word);
    else lines[i]+=' '+word;
  }
  const length=Math.max(...lines.map(l=>l.length));
  const size=Math.min(lines.length>2?22:32,305/length);
  return lines.map((l,i)=>label(110,70+(i-(lines.length-1)/2)*(size+4),l,'text-anchor="middle" dominant-baseline="middle" style="font-size:'+size+'px"')).join('');
}
const edgeName=['top','right','bottom','left'];
const signed=n=>n>0?'+'+n:n<0?'−'+Math.abs(n):'0';
const cache=new Map();
export function cardFace(id,{compact=false}={}) {
  const card=DECK[id];
  if(!card)return '';
  const cacheKey=id+'/'+compact;
  if(cache.has(cacheKey))return cache.get(cacheKey);
  let title=card.statement||card.name, drawing;
  if(matrixLiteral(title)){
    const rows=title.slice(1,-1).split(';').map(r=>r.trim().split(/\s+/));
    drawing=cells(rows);
    title='Matrix';
  }else if(plates.has(+id)){
    drawing=plates.get(+id)();
  }else if(inscriptions[id]){
    drawing=inscription(inscriptions[id]);
  }else{
    drawing=statement(title);
    title=symbolsOnly(title)?'Expression':'Statement';
  }
  const bonuses=card.pips.map((n,i)=>edgeName[i]+' '+signed(n)).join(', ');
  const desc=card.name+', '+card.code+', '+card.points+' base '+(card.points===1?'point':'points')+'. Edge bonuses: '+bonuses+'.';
  const edges=card.pips.map((n,i)=>'<span class="cf-pip cf-'+edgeName[i]+'" aria-hidden="true">'+signed(n)+'</span>').join('');
  const result='<span class="cf-face cf-m'+card.module+(compact?' cf-compact':'')+'" role="img" aria-label="'+escape(desc)+'" title="'+escape(desc)+'">'+
    '<span class="cf-frame" aria-hidden="true"></span>'+edges+
    '<span class="cf-composition" aria-hidden="true"><span class="cf-caption" aria-hidden="true"><span>'+escape(card.code)+'</span><span class="cf-points">'+card.points+' <span>PT'+(card.points===1?'':'S')+'</span></span></span>'+
    '<span class="cf-drawing" aria-hidden="true">'+svg(drawing)+'</span>'+
    '<span class="cf-type'+(title.length>32?' cf-long':title.length>19?' cf-medium':'')+'" aria-hidden="true"><span class="cf-title">'+escape(title)+'</span><span class="cf-module">'+escape(MODULES[card.module])+'</span></span></span></span>';
  cache.set(cacheKey,result);
  return result;
}
