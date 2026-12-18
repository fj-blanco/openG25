// Each mark is a population average. Only covariance summaries enter the contours.
const colors=["#1568a5","#ac4328","#037548","#76449f","#a26b00","#a2386b","#007786","#4646b4","#657916","#846032","#0870a6","#be3542"];
export function color(name){
  let h=0;
  for(const c of name)h=(h*31+c.charCodeAt(0))>>>0;
  return colors[h%colors.length];
}
export function contours(ctx,points,field,sx,sy,selected,clip){
  ctx.save();
  ctx.beginPath();ctx.rect(...clip);ctx.clip();
  const active=points.find(p=>p.name===selected);
  for(const p of active?[...points.filter(p=>p!==active),active]:points){
    const cov=p.cov||field[p.name];
    if(!cov||p.user)continue;
    const a=cov[0]*sx*sx,b=-cov[1]*sx*sy,c=cov[2]*sy*sy;
    const gap=Math.hypot(a-c,2*b);
    const major=Math.sqrt(Math.max(0,(a+c+gap)/2));
    const minor=Math.sqrt(Math.max(0,(a+c-gap)/2));
    const focus=p===active;
    const hue=color(p.name);
    ctx.beginPath();
    ctx.ellipse(p.px,p.py,major,minor,Math.atan2(2*b,a-c)/2,0,Math.PI*2);
    ctx.fillStyle=hue+(focus?"40":active?"08":"18");ctx.fill();
    ctx.lineWidth=focus?2.3:1;
    ctx.strokeStyle=hue+(focus?"ff":active?"38":"9c");ctx.stroke();
  }
  ctx.restore();
}
