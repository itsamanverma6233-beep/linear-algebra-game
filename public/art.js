// Draw the three concept cards as print-style mathematical illustrations.
export function drawHero(canvas) {
  const W=640,H=360,ratio=2;
  canvas.width=W*ratio;canvas.height=H*ratio;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const ink='#29233d';
  function line(x,y,xx,yy,color=ink,width=1) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function text(t,x,y,font,color=ink) {ctx.fillStyle=color;ctx.font=font;ctx.fillText(t,x,y);}
  function arrow(x,y,xx,yy) {
    line(x,y,xx,yy,ink,2.7);const angle=Math.atan2(yy-y,xx-x);
    for(const a of [-.48,.48])line(xx,yy,xx-10*Math.cos(angle+a),yy-10*Math.sin(angle+a),ink,2.7);
  }
  function card(cx,cy,angle,color,title,code,value,art) {
    ctx.save();ctx.translate(cx,cy);ctx.rotate(angle);
    const w=165,h=219;
    ctx.shadowColor='rgba(13,8,32,.46)';ctx.shadowBlur=17;ctx.shadowOffsetX=1;ctx.shadowOffsetY=10;
    ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,9);ctx.fill();
    ctx.shadowColor='transparent';ctx.translate(-w/2,-h/2);ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(7,7,w-14,h-14,5);ctx.stroke();
    text(code,16,24,'bold 9px monospace');text(String(value),139,26,'bold 15px monospace');
    line(8,35,w-8,35);line(8,167,w-8,167);
    ctx.save();ctx.beginPath();ctx.rect(8,36,149,130);ctx.clip();
    ctx.globalAlpha=.20;
    for(let n=14;n<167;n+=13){line(n,36,n,167,ink,.6);line(7,n+34,157,n+34,ink,.6);}
    ctx.globalAlpha=1;art();ctx.restore();
    text(title,15,195,'bold 22px Georgia');text('LINEAR ALGEBRA',16,207,'8px monospace');
    for(const x of [76,83,90]){ctx.beginPath();ctx.arc(x,7,2.2,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  card(180,176,-.32,'#cab7fc','Vector','M0–008',1,()=>{line(21,146,143,146);line(43,155,43,55);arrow(43,146,125,68);text('v',104,76,'italic 16px Georgia');});
  card(438,184,.30,'#ffb39b','Matrix','M0–004',1,()=>{
    for(let y=0;y<3;y++) for(let x=0;x<3;x++)text(String([[1,0,2],[0,1,3],[2,0,1]][y][x]),52+x*24,80+y*24,'18px monospace');
    for(const [x,d] of [[37,1],[129,-1]]){line(x,58,x,139,ink,2.6);line(x,58,x+d*8,58,ink,2.6);line(x,139,x+d*8,139,ink,2.6);}
  });
  card(305,164,-.095,'#c5efce','Basis','M4–124',2,()=>{
    const o=[76,118],u=[39,18],v=[-31,19],z=[0,-48];const pt=(i,j,k)=>[o[0]+i*u[0]+j*v[0],o[1]+i*u[1]+j*v[1]+k*z[1]];
    const face=(pts,col)=>{ctx.fillStyle=col;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1.6;ctx.stroke();};
    face([pt(0,0,1),pt(1,0,1),pt(1,1,1),pt(0,1,1)],'#e1f9de');face([pt(0,1,1),pt(1,1,1),pt(1,1,0),pt(0,1,0)],'#8eceac');face([pt(1,1,1),pt(1,0,1),pt(1,0,0),pt(1,1,0)],'#a8dfba');
    arrow(...pt(0,0,1),76,51);arrow(...pt(1,0,0),137,145);arrow(...pt(0,1,0),26,149);
    text('z',82,58,'italic 11px Georgia');text('x',138,145,'italic 11px Georgia');text('y',20,150,'italic 11px Georgia');
  });
}
