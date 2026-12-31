// Aggregate named children once. A pooled row replaces every child in its level.
export const regionZoom=2, detailZoom=5;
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
  Moldova_Caplani:"Moldova · Căplani (Ștefan Vodă)",
  Lebanese_Maronite_North_Mountains:"North Lebanese Mountain Maronites",
  Lebanese_Orthodox_Christian_Beirut:"Lebanese Christians (Beirut, OLC)",
  Turkish_Unspecified:"Turkey (region unspecified)",
  Spanish_Tartu:"Spain (Tartu collection)",Ukrainian_Tartu:"Ukraine (Tartu collection)",
  Lebanese_Christian_combined:"Lebanese Christian (combined)",
  Greek_Central:"Central Greece",Greek_Thessaly:"Thessaly",
  Serbian_Bosnia:"Serbs from Bosnia",
  Spanish_Alacant:"Spanish Alicante (Alacant)",Spanish_Castello:"Spanish Castellón",
  Spanish_Castilla_y_Leon:"Spanish Castilla y León",Spanish_Andalucia:"Spanish Andalucía",
  Spanish_Aragon:"Spanish Aragón",Spanish_Cataluna:"Spanish Cataluña",
  Spanish_Pais_Vasco:"Basque Country (Spain)",Spanish_Castilla_La_Mancha:"Spanish Castilla-La Mancha",
  Spanish_IBS:"Spain (IBS, region unknown)",Spanish_Busby:"Spain (Busby collection)",
  Spanish_Catalonia:"Spanish Catalonia",Spanish_Valencian_Community:"Spanish Valencian Community",
  Spanish_Unspecified:"Spain (region unspecified)",Spanish_Baleares:"Spanish Balearic Islands",
  Spanish_Catalunya_Central:"Spanish Central Catalonia",Spanish_Peri_Catalonia:"Spanish Peri-Catalonia",
  Spanish_Penedes:"Spanish Penedès",Spanish_Barcelones:"Spanish Barcelonès",
  English_Kent:"English Kent",Orcadian:"Orcadian (Orkney)",German_Busby:"German (Busby)",
  Italian_Toscana:"Italian Tuscany",Italian_Lombardia:"Italian Lombardy",Finnish_FIN:"Finnish (FIN)",
  Mongol_Inner_Mongolia_combined:"Mongol (Inner Mongolia)",Japanese_combined:"Japanese",
  Dai_combined:"Dai",Yoruba_combined:"Yoruba",Fulani_Ziniare:"Fulani Ziniaré",
  Italian_Tuscany_TSI:"Italian Tuscany (TSI)",Basque_French:"Basque (France)",Basque_Spanish:"Basque (Spain)",
  French_South:"Southern France",
  Mexican_Los_Angeles:"Mexican ancestry (Los Angeles)",Colombian_Medellin:"Colombian (Medellín)"
};
export function longName(s){return Object.hasOwn(aliases,s)?aliases[s]:s.replace(/_/g," ");}
export function normal(s){
  return s.replace(/_/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
const aliasesSearch={Moldova_Caplani:"Moldovan Moldavian Kaplani",Spanish_Catalonia:"catalunya cataluna cataluña",Spanish_Valencian_Community:"comunitat valenciana comunidad valenciana",Spanish_Alacant:"alicante",Spanish_Girona:"gerona",Spanish_Cataluna:"catalonia catalunya"};
export const matches=(p,q)=>normal(p.name).includes(q)||normal(longName(p.name)).includes(q)||
  (Object.hasOwn(aliasesSearch,p.name)&&normal(aliasesSearch[p.name]).includes(q));
export function labelFor(s){
  if(s==="Moldova_Caplani")return "Căplani";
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

// Ancient averages use an outlined diamond, so they never read as a modern reference.
export const periods={
  Foragers:"#4a3aa7",Neolithic:"#1baf7a","Copper Age":"#eda100",
  "Bronze Age":"#c92a2a","Iron Age":"#2a78d6","Roman era and later":"#e9a3c9"
};
export const ink="#222a33";
export function diamond(ctx,x,y,focus,period){
  const r=focus?7:5;
  ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();
  ctx.strokeStyle="white";ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle=periods[period];ctx.fill();
  ctx.strokeStyle=ink;ctx.lineWidth=focus?2.2:1.2;ctx.stroke();
}
