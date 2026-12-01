// Render the row-array syntax used by lessons and semicolon-separated deck notation.
const matrixPattern=/\[\s*\[[^\[\]]+\](?:\s*,\s*\[[^\[\]]+\])*\s*\]|\[[^\[\];]+(?:;[^\[\];]+)+\]/g;
const matrixCell=/^[\p{L}\p{N}+−\-./√∞²³⁻¹₀₁₂₃₄₅₆₇₈₉*]+$/u;

export function formatMatrices(value,escape){
  const text=String(value??'');
  let html='',end=0;
  for(const match of text.matchAll(matrixPattern)){
    const literal=match[0],nested=/^\[\s*\[/.test(literal);
    const lines=nested?[...literal.matchAll(/\[([^\[\]]+)\]/g)].map(row=>row[1]):literal.slice(1,-1).split(';');
    const rows=lines.map(line=>line.trim().split(nested||line.includes(',')?/\s*,\s*/:/\s+/));
    const columns=rows[0].length;
    if(rows.length>12||columns>12||!rows.every(row=>row.length===columns&&row.every(cell=>cell.length<=24&&matrixCell.test(cell))))continue;
    const description=rows.length+' by '+columns+' matrix. '+rows.map((row,index)=>'Row '+(index+1)+', '+row.join(', ')).join('. ');
    const cells=rows.flat().map(cell=>'<span>'+escape(cell)+'</span>').join('');
    html+=escape(text.slice(end,match.index))+
      '<span class="math-matrix" role="math" aria-label="'+escape(description)+'"><span class="math-matrix-cells" aria-hidden="true" style="--matrix-cols:'+columns+'">'+cells+'</span></span>';
    end=match.index+literal.length;
  }
  return html+escape(text.slice(end));
}
