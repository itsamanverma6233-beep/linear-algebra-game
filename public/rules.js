import {DECK} from './deck.js';

export const MODULES = ['Foundations','Linear systems','Transformations','Matrix algebra','Vector spaces','Eigenvalues','Orthogonality','Symmetric matrices'];
export const DIRECTIONS = [[0,-1],[1,0],[0,1],[-1,0]];
export const key = (x,y) => x + ',' + y;

export function connected(board,x,y,mode) {
  const result=[];
  DIRECTIONS.forEach(([dx,dy],side)=>{
    for (let step=1;;step++) {
      const pos=key(x+dx*step,y+dy*step);
      if (!(pos in board)) break;
      result.push({pos,side,step,id:board[pos]});
      if (mode!=='strict') break;
    }
  });
  return result;
}
export function points(id,links) {
  return links.reduce((sum,c)=>sum+DECK[c.id].points+(c.step===1?DECK[id].pips[c.side]:0),DECK[id].points);
}
export function available(board) {
  const cells=new Set();
  for (const pos of Object.keys(board)) {
    const [x,y]=pos.split(',').map(Number);
    for (const [dx,dy] of DIRECTIONS) {
      const next=key(x+dx,y+dy);
      if (!(next in board)) cells.add(next);
    }
  }
  return [...cells];
}
