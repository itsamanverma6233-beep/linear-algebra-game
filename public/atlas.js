// Small chapter plates share the geometry of the larger mathematical figures.
const glyphs=[
  '<path d="M7 38h49M16 46V6M16 38l31-27m-9 1 10-2-2 10"/><path d="M16 38h31V11" stroke-dasharray="2 3"/>',
  '<path d="M7 40 53 9M8 12l46 28M14 44V5M5 36h54"/><circle cx="31" cy="24" r="3" fill="currentColor"/>',
  '<path d="m7 39 17-28h30L37 39zM12.7 29.7h30M18.3 20.3h30M17 39l17-28M27 39l17-28"/>',
  '<path d="M14 8H9v33h5m34-33h5v33h-5"/><g fill="currentColor" stroke="none"><circle cx="21" cy="16" r="3"/><circle cx="39" cy="16" r="2"/><circle cx="21" cy="32" r="2"/><circle cx="39" cy="32" r="3"/></g>',
  '<path d="m7 24 24-12 24 12-24 12zM7 30l24 12 24-12M7 18 31 6l24 12-24 12z"/>',
  '<path d="M6 36 55 12M9 17l39 18" stroke-dasharray="2 3"/><path d="m12 33 34-17-6 1m6-1-3 5M12 33l16-8-5 0m5 0-2 4"/>',
  '<path d="m8 30 42-16m-25 10 7 18M25 24l-7-18m7 17 7-2 3 7-7 3"/>',
  '<path d="M11 41 52 7" stroke-dasharray="2 3"/><path d="m15 10 4 17 10-12zM46 37l-17-1 10-10z"/>'
];
export const inks=['#cbdcbc','#f3c995','#a9cbd7','#c0c0db','#efe3ad','#eaa48b','#b5cee1','#edc1bd'];
export const emblem=i=>'<svg class="emblem" viewBox="0 0 62 48" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[i]+'</svg>';
export function tableEtching(){
  const lines=[];
  for(let i=-1000;i<1700;i+=54){
    lines.push('<path d="M'+i+' 500l820-580M'+i+' 500l-820-580"/>');
  }
  return '<svg class="etching" viewBox="0 0 880 440" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width=".7">'+lines.join('')+'</g><g stroke="currentColor"><ellipse cx="440" cy="234" rx="359" ry="121"/><ellipse cx="440" cy="234" rx="365" ry="125" stroke-dasharray="1 9"/></g></svg>';
}
