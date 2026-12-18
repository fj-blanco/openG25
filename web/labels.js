// The overview is a drawing layer. All ranking and exports retain individual groups.
export const detailZoom=2;
export function overview(points,groups){
  const lookup=new Map(points.map(p=>[p.name,p]));
  const parents=[];
  for(const {name,members,cov} of groups){
    const children=members.map(key=>lookup.get(key));
    if(children.some(p=>!p))continue;
    const n=children.reduce((t,p)=>t+p.n,0);
    const v=children[0].v.map((_,i)=>children.reduce((t,p)=>t+p.n*p.v[i],0)/n);
    parents.push({name,n,v,cov,members,eu:children.every(p=>p.eu)});
    for(const key of members)lookup.delete(key);
  }
  return [...parents,...lookup.values()];
}

const aliases={
  Spanish_Alacant:"Spanish Alicante (Alacant)",Spanish_Castello:"Spanish Castellón",
  Spanish_Castilla_y_Leon:"Spanish Castilla y León",Spanish_Andalucia:"Spanish Andalucía",
  Spanish_Aragon:"Spanish Aragón",Spanish_Cataluna:"Spanish Cataluña",
  Spanish_Pais_Vasco:"Basque Country (Spain)",Spanish_Castilla_La_Mancha:"Spanish Castilla-La Mancha",
  Spanish_IBS:"Spanish (IBS)",Finnish_FIN:"Finnish (FIN)",British_GBR:"British (GBR)",
  Italian_Tuscany_TSI:"Italian Tuscany (TSI)",Basque_French:"Basque (France)",Basque_Spanish:"Basque (Spain)",
  German_Tartu:"German (Tartu)",French_South:"Southern France",
  Mexican_Los_Angeles:"Mexican ancestry (Los Angeles)",Colombian_Medellin:"Colombian (Medellín)"
};
export function longName(s){return Object.hasOwn(aliases,s)?aliases[s]:s.replace(/_/g," ");}
export function normal(s){
  return s.replace(/_/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
export const matches=(p,q)=>normal(p.name).includes(q)||normal(longName(p.name)).includes(q);
export function labelFor(s){
  if(s==="Spanish_Alacant")return "Alicante";
  if(s==="Greek_Central_Macedonia")return "Greek Macedonia";
  if(s==="Italian_North")return "Northern Italy";
  if(s==="French_South"||s==="Spanish_IBS"||s==="Italian_Jew")return longName(s);
  return longName(s).replace(/^(Spanish|Italian|Ukrainian|Russian|French|Greek) /,"");
}

// Tip lies at the exact projected point. Draw after the other marks.
export function pin(ctx,x,y){
  ctx.save();
  ctx.translate(x,y);
  ctx.beginPath();ctx.moveTo(0,0);
  ctx.bezierCurveTo(-2,-5,-9,-10,-9,-16);
  ctx.arc(0,-16,9,Math.PI,2*Math.PI);
  ctx.bezierCurveTo(9,-10,2,-5,0,0);
  ctx.closePath();
  ctx.lineJoin="round";
  ctx.strokeStyle="#fff";ctx.lineWidth=5;ctx.stroke();
  ctx.fillStyle="#ffcf32";ctx.fill();
  ctx.strokeStyle="#081c55";ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.arc(0,-16,3.8,0,2*Math.PI);
  ctx.fillStyle="#081c55";ctx.fill();
  ctx.restore();
}
