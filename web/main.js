import {benchmarks} from "./bench.js?v=1.0.3";
import {historyPanel} from "./history.js?v=1.0.3";
import {parseRows} from "./references.js?v=1.0.3";
import {color,contours} from "./areas.js?v=1.0.3";
import {regionZoom,detailZoom,labelFor,longName,matches,normal,overview,pin,diamond,ink,periods} from "./labels.js?v=1.0.3";
const $ = id => document.getElementById(id);
const fmt = x => x.toFixed(5);
const num = x => x.toLocaleString("en");
const status = s => $("status").textContent=s;
const chart=$("chart"), ctx=chart.getContext("2d");
let allPoints=[],nested,pooled=[],builtIn=[],local=false,spread,regions,groups,factors,output="scaled";
let people=[], ancients=[], ranked=[], planes, info, worker, sample=null;
let pasted="";
const tabs=["plot","distances","past"];
const historyTools=historyPanel({
  download,notice:status,factors:()=>factors,
  target:()=>sample?{v:sample,name:pasted||(demo?"Example":"OpenG25_scaled")}:null,
  focus:p=>p?focusOn(p):!local,
  applyTarget:p=>{
    pasted=p.name;demo=false;
    show({coordinates:p.v});
    showPanel("distances");
  }
});
let zoom=1, dx=0, dy=0, drawn=[], selected, hovered, exporting=false, demo=false;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const performanceTools=benchmarks({
  current:()=>demo?null:sample,regional:()=>pooled,factors:()=>factors,distance,row
});
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const short=name=>local?name:longName(name);
function row(parent,values){
  const tr=parent.insertRow();
  for(const s of values)tr.insertCell().textContent=s;
  return tr;
}
function download(name,data){
  const a=document.createElement("a");
  a.download=name; a.href=URL.createObjectURL(data);a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function closest(){
  return (local?"Closest local row · ":"Closest modern reference · ")+short(ranked[0].name)+" ("+fmt(ranked[0].d)+")";
}
function rerank(){
  const rows=local||$("resolution").value==="detail"?people:pooled;
  ranked=sample?rows.map(p=>({...p,d:distance(p.v,sample)})).sort((a,b)=>a.d-b.d):rows;
  $("resolution").hidden=local;
  $("poolNote").textContent=local?"":rows===pooled?"Regional combines local groups by sample count. Choose Detailed to see them separately.":"Regions with more subdivisions have more chances to appear near the top.";
}
$("resolution").onchange=()=>{
  rerank();showPanel("distances");
  if(sample)status(closest());
};
function showPanel(id){
  const plot=id==="plot";
  $("graph").hidden=!plot;$("list").hidden=id!=="distances";
  $("ancientList").hidden=id!=="past";
  for(const tab of tabs){
    $(tab).classList.toggle("on",id===tab);
    $(tab).setAttribute("aria-pressed",id===tab);
  }
  if(plot)draw();
  else if(id==="past")historyTools.rank();
  else {table();$("nref").textContent=ranked.length+(local?" local rows":" populations");}
}
function table(){
  $("neighbors").replaceChildren();
  $("neighbors").closest(".tablebox").scrollTop=0;
  $("rankNote").textContent=sample?
    (local?"Closest local references in 25 dimensions":"Closest modern averages in 25 dimensions")+(demo?" for the example. ":". ")+(ranked.length>1?"Gap between first and second: "+fmt(ranked[1].d-ranked[0].d):"") :
    "Open a file or try the example to rank these reference populations.";
  $("export").disabled=!sample;
  const term=normal($("find").value);
  ranked.forEach((p,i)=>{
    if(!matches(p,term)&&!p.members?.some(name=>matches({name},term)))return;
    const tr=row($("neighbors"),[sample?i+1:"–",short(p.name),p.local?"–":p.n,sample?fmt(p.d):"–"]);
    if(p.members){
      const parts=p.members.map(longName).join(", ");
      tr.cells[1].title=parts;
      if(term&&!matches(p,term))tr.cells[1].append(" (includes "+p.members.filter(name=>matches({name},term)).map(longName).join(", ")+")");
    }
    tr.tabIndex=0;
    tr.onclick=()=>focusOn(p);
    tr.onkeydown=e=>{if(e.key==="Enter")focusOn(p);};
  });
}
function describe(p){
  if(!p)return "";
  if(p.ancient)return p.name+"  ·  "+p.period+"  ·  "+(p.dates?p.dates+"  ·  ":"")+"n = "+p.n;
  return p.user?p.name:p.local?short(p.name)+"  ·  local":short(p.name)+"  ·  n = "+p.n+(p.members?"  ·  click for regions":"");
}
function focusOn(p){
  const mode=$("region").value;
  if(p.ancient){
    $("ancient").checked=true;
    if(!p.views.includes(mode))$("region").value=p.views[0];
    showPanel("plot");fit();
    selected=p.name;$("locate").value=p.name;$("pointer").textContent=describe(p);
    return draw();
  }
  if(!p.local){
    if(!p.eu)$("region").value="World";
    else if(mode==="World"||regions[mode]&&!regions[mode].includes(p.name)&&!p.members?.every(key=>regions[mode].includes(key)))$("region").value="Classic";
  }
  showPanel("plot");fit();
  zoom=p.members?regionZoom:detailZoom;draw();
  selected=p.name;$("locate").value=short(p.name);$("pointer").textContent=describe(p);
  const marker=allPoints.find(q=>q.name===p.name);
  if(marker){
    const factor=p.local?1:p.members?2:p.eu?1.5:2;
    zoom*=factor;
    dx=(marker.cx-marker.px)*factor;dy=(marker.cy-marker.py)*factor;
  }
  draw();
}
function locate(){
  const q=normal($("locate").value);
  if(!q){fit();return;}
  const old=local?null:ancients.find(p=>normal(p.name)===q);
  if(old)return focusOn(old);
  const choices=people.filter(p=>matches(p,q));
  if(!local){
    const regional=pooled.find(p=>p.members&&(normal(short(p.name))===q||normal(p.name)===q));
    if(regional)return focusOn(regional);
  }
  const exact=choices.find(p=>normal(short(p.name))===q||normal(p.name)===q);
  if(!local&&!exact){
    const parent=groups.World.find(g=>normal(g.name)===q);
    if(parent){
      const inView=groups[$("region").value].some(g=>g.name===parent.name);
      if(!inView)$("region").value=groups.Classic.some(g=>g.name===parent.name)?"Classic":"World";
      showPanel("plot");fit();
      const p=drawn.find(point=>point.members&&point.name===parent.name);
      if(p)return expand(p);
    }
  }
  if(exact||choices.length===1)return focusOn(exact||choices[0]);
  $("pointer").textContent=choices.length?choices.length+" matches. Choose one name.":"No matching reference.";
}
$("locate").onkeydown=e=>{if(e.key==="Enter")locate();};
$("locate").oninput=()=>{
  if((local?people:[...people,...ancients]).some(p=>normal(short(p.name))===normal($("locate").value)))locate();
};
$("goto").onclick=locate;
$("clearFocus").onclick=fit;
function fit(){
  zoom=1;dx=0;dy=0;selected=null;$("locate").value="";$("pointer").textContent="";draw();
}
function draw(){
  if(!planes||$("graph").hidden)return;
  const W=chart.clientWidth,H=chart.clientHeight;
  if(!W||!H)return;
  const dpi=Math.max(2,window.devicePixelRatio);
  chart.width=W*dpi;chart.height=H*dpi;ctx.scale(dpi,dpi);
  ctx.fillStyle="white";ctx.fillRect(0,0,W,H);
  const region=$("region").value;
  const plane=region;
  const classic=plane==="Classic",eu=plane!=="World",[mu,a,b]=planes[plane];
  const list=local?people.slice():people.filter(p=>regions[region]?regions[region].includes(p.name):!eu||p.eu);
  const broad=!local&&zoom<regionZoom;
  const visible=broad?overview(list,groups[region]):!local&&zoom<detailZoom?overview(list,nested[region]):list;
  const own=sample?[{v:sample,name:demo?"Example":"You",user:true}]:[];
  const project=p=>{
    const v=p.v.map((x,i)=>x-mu[i]);
    return {...p,x:dot(v,a),y:dot(v,b)};
  };
  const past=!local&&$("ancient").checked?ancients.filter(p=>p.views.includes(region)):[];
  $("old").hidden=!past.length;
  const key=Object.keys(periods).filter(k=>past.some(p=>p.period===k));
  $("old").replaceChildren(...key.map(k=>{
    const item=document.createElement("span"),mark=document.createElement("canvas"),c=mark.getContext("2d");
    mark.width=mark.height=32;mark.className="gem";c.scale(2,2);diamond(c,8,8,false,k);
    item.append(mark," "+k);return item;
  }));
  const pts=visible.concat(past,own).map(project);
  const wide=W>460;
  const left=wide?53:38,right=W-15,top=18,bottom=H-35;
  const w=right-left,h=bottom-top;
  // Keep the frame fixed when a broad point splits into its regional rows.
  const extent=local?pts:list.concat(past,own,overview(list,groups[region]).filter(p=>p.members)).map(project);
  const ax=extent.map(p=>p.x),ay=extent.map(p=>p.y);
  // Reserve room for complete ellipses, even if the user later toggles them off.
  if(!local){
    for(const p of extent){
      const cov=p.cov||spread[plane][p.name];
      if(!cov||p.user)continue;
      const ex=Math.sqrt(cov[0]),ey=Math.sqrt(cov[2]);
      ax.push(p.x-ex,p.x+ex);ay.push(p.y-ey,p.y+ey);
    }
  }
  const xmin=Math.min(...ax),xmax=Math.max(...ax),ymin=Math.min(...ay),ymax=Math.max(...ay);
  let sx=.84*w/Math.max(.0005,xmax-xmin)*zoom,sy=.81*h/Math.max(.0005,ymax-ymin)*zoom;
  if(classic&&wide)sx=sy=Math.min(sx,sy);
  if(regions[region]){
    sx=Math.min(sx,sy*1.65);sy=Math.min(sy,sx*1.65);
  }
  center=[left+w/2,top+h/2];
  const cx=center[0]+dx,cy=center[1]+dy;
  const x=v=>cx+(v-(xmin+xmax)/2)*sx,y=v=>cy-(v-(ymin+ymax)/2)*sy;
  const tick=v=>{
    const p=10**Math.floor(Math.log10(v));
    return [1,2,2.5,5,10].find(i=>p*i>=v)*p;
  };
  const tx=tick((wide?78:60)/sx),ty=tick(55/sy);
  function stroke(x1,y1,x2,y2,zero=false){
    ctx.strokeStyle=zero?"#9aaabd":"#c3cad2";
    ctx.setLineDash(zero?[5,4]:[2,3]);ctx.lineWidth=.8;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);
  }
  ctx.font=(wide?"11":"10")+"px monospace";ctx.fillStyle="#3f5060";ctx.textAlign="center";
  const label=(n,i)=>i===0?"0":Number((n*i).toPrecision(8)).toString();
  for(let i=Math.ceil(((xmin+xmax)/2+(left-cx)/sx)/tx);x(i*tx)<right;i++){
    const u=x(i*tx);stroke(u,top,u,bottom,!i);ctx.fillText(label(tx,i),u,bottom+15);
  }
  ctx.textAlign="right";
  for(let i=Math.ceil(((ymin+ymax)/2+(cy-bottom)/sy)/ty);y(i*ty)>top;i++){
    const v=y(i*ty);stroke(left,v,right,v,!i);ctx.fillText(label(ty,i),left-6,v+4);
  }
  ctx.strokeStyle="#697989";ctx.lineWidth=1;ctx.strokeRect(left,top,w,h);
  ctx.fillStyle="#294259";ctx.textAlign="center";ctx.font="bold 11px Arial";
  const view=$("region").selectedOptions[0].textContent;
  ctx.fillText(view+" · PC1",left+w/2,H-5);
  ctx.textAlign="left";ctx.fillText("PC2",left,12);
  // The page has its own legend. A saved image needs one too.
  if(exporting&&wide){
    ctx.font="11px Arial";let u=left+40;
    for(const k of key){diamond(ctx,u,9,false,k);ctx.fillStyle=ink;ctx.fillText(k,u+9,13);u+=ctx.measureText(k).width+26;}
  }
  const points=pts.map(p=>({...p,px:x(p.x),py:y(p.y),cx:left+w/2,cy:top+h/2}));
  if(!local&&$("areas").checked)contours(ctx,points,spread[plane],sx,sy,selected,[left,top,w,h]);
  allPoints=points;
  drawn=points
    .filter(p=>p.px>=left&&p.px<=right&&p.py>=top&&p.py<=bottom);
  const priority=["Basque","Spanish","French","Italian","Russian","Greek","Finnish","Ukrainian","Han","Greenlander","Emirati","Lebanese","Madagascar","Puerto_Rican","Colombian_Medellin","Peruvian_Lima","Portuguese","Spanish_Alacant","Danish","Welsh","Irish","German_Busby","Scottish","Spanish_Catalonia","Spanish_Valencian_Community","Polish","Ukrainian_Lviv","English","Dutch","Spanish_Galicia","Spanish_Cantabria","Spanish_Castilla_y_Leon","Swedish","Sardinian","Italian_Tuscany","English_Cornwall","Czech","Greek_Central_Macedonia","Basque_Spanish","Finnish_East","French_Brittany","Russian_Ryazan","Serbian","Spanish_Valencia","Orcadian","French_South","Estonian","Maltese","Yoruba","Papuan","Japanese","Korean","Gujarati","Mayan","Somali_Kenya","Moroccan","Mongol","Han_Guangdong","Koryak","Lebanese_Christian","Tibetan","Mende_Sierra_Leone"];
  function importance(p){
    if(p.user)return 1e5;
    if(p.name===selected)return 1e4;
    if(p.local)return 1;
    if(p.ancient)return p.name===hovered?9e3:890;
    const i=priority.indexOf(p.name);
    return i<0?p.n:1000-i;
  }
  drawn.sort((a,b)=>importance(a)-importance(b));
  const rects=[];
  for(const p of drawn){
    const u=p.px,v=p.py;
    if(p.user){
      pin(ctx,u,v);
      rects.push([u-11,v-27,u+11,v]);
    }else if(p.ancient){
      diamond(ctx,u,v,p.name===selected||p.name===hovered,p.period);
    }else{
      const focus=p.name===selected;
      ctx.beginPath();
      ctx.arc(u,v,focus?5.7:p.members?4.7:3.7,0,Math.PI*2);
      ctx.strokeStyle="white";ctx.lineWidth=2.6;ctx.stroke();
      ctx.fillStyle=color(p.name);ctx.fill();
      ctx.strokeStyle=color(p.name);ctx.lineWidth=1;ctx.stroke();
      if(focus){
        ctx.beginPath();ctx.arc(u,v,9,0,Math.PI*2);
        ctx.strokeStyle="#171629";ctx.lineWidth=1.5;ctx.stroke();
      }
    }
    rects.push([u-4,v-4,u+4,v+4]);
  }
  let n=0;
  for(const p of drawn.slice().reverse()){
    const important=p.user||p.name===selected||p.ancient&&p.name===hovered;
    if(!important&&(!$("labels").checked||n>(wide?(zoom>=detailZoom?35:23)+(past.length?25:0):12)))continue;
    ctx.font=(important?"bold 13px":(p.ancient?"italic ":"")+(wide?"12px":"11px"))+" Arial";
    const text=p.ancient?p.name:important||!eu||local?short(p.name):labelFor(p.name), len=ctx.measureText(text).width;
    const e=important?13:7;
    const offsets=[[e,-6],[-len-e,-6],[-len/2,-14-e],[-len/2,e],[e,-19],[-len-e,e],[e,e],[-len-e,-19]];
    if(importance(p)>900&&!p.ancient){
      for(const gap of [22,38,53])
        for(const y of [-gap-7,gap-7,-7])
          offsets.push([gap,y],[-len-gap,y],[-len/2,y]);
    }
    for(let i=0;i<offsets.length;i++){
      const u=p.px+offsets[i][0],v=p.py+offsets[i][1];
      if(u<left+1||v<top+1||u+len>=right||v+14>bottom)continue;
      if(!important&&rects.some(([x1,y1,x2,y2])=>u-2<x2&&u+len+2>x1&&v<y2&&v+14>y1))continue;
      if(i>=8){
        ctx.beginPath();ctx.moveTo(p.px,p.py);
        ctx.lineTo(Math.max(u,Math.min(p.px,u+len)),v+7);
        ctx.lineWidth=.85;ctx.strokeStyle=color(p.name);ctx.stroke();
      }
      ctx.fillStyle=important?"#fff7ce":"rgba(255,255,255,.91)";ctx.fillRect(u-1,v,len+2,14);
      ctx.fillStyle=p.user?"#081c55":important?"#071f4e":p.ancient?ink:color(p.name);ctx.fillText(text,u,v+11);
      p.labelBox=[u,v,u+len,v+14];
      rects.push([u-3,v-2,u+len+3,v+16]);n++;break;
    }
  }
  $("nref").textContent=list.length+(local?" local rows":" populations")+(past.length?" · "+past.length+" ancient":"");
}
const touches=new Map();
let center=[0,0],gesture=null;
function nearby(e){
  const [x,y]=coords(e);
  for(const p of drawn){
    if(!p.labelBox)continue;
    const [l,t,r,b]=p.labelBox;
    if(x>=l&&x<=r&&y>=t&&y<=b)return p;
  }
  let nearest=null,best=15;
  for(const p of drawn){
    const d=Math.hypot(x-p.px,y-p.py);
    if(p.user&&Math.hypot(x-p.px,y-p.py+16)<10)return p;
    if(d<=best){nearest=p;best=d;}
  }
  return nearest;
}
function coords(e){
  const r=chart.getBoundingClientRect();
  return [e.clientX-r.left,e.clientY-r.top];
}
function scale(f,at=center,to=at){
  const before=zoom;
  zoom=Math.min(32,Math.max(1,zoom*f));
  const ratio=zoom/before;
  dx=to[0]-center[0]+(dx+center[0]-at[0])*ratio;
  dy=to[1]-center[1]+(dy+center[1]-at[1])*ratio;
  if(zoom===1)dx=dy=0;
  if(!local&&zoom<regionZoom){selected=null;$("locate").value="";}
  $("pointer").textContent="";
  draw();
}
function expand(p){
  selected=null;$("locate").value="";
  scale((zoom<regionZoom?3.6:8)/zoom,[p.px,p.py],center);
  $("pointer").textContent=short(p.name)+" · "+p.members.length+" groups";
}
function pointerState(){
  const [a,b]=touches.values();
  if(!a)return null;
  if(!b)return {mid:a,length:0};
  return {mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],length:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))};
}
chart.onpointerdown=e=>{
  chart.setPointerCapture(e.pointerId);
  touches.set(e.pointerId,coords(e));
  gesture={...pointerState(),start:coords(e),tap:touches.size===1};
};
chart.onpointermove=e=>{
  if(gesture&&touches.has(e.pointerId)){
    touches.set(e.pointerId,coords(e));
    const next=pointerState();
    const tap=gesture.tap&&Math.hypot(next.mid[0]-gesture.start[0],next.mid[1]-gesture.start[1])<4;
    if(gesture.length&&next.length)scale(next.length/gesture.length,gesture.mid,next.mid);
    else {
      dx+=next.mid[0]-gesture.mid[0];dy+=next.mid[1]-gesture.mid[1];draw();
    }
    gesture={...next,start:gesture.start,tap};
    return;
  }
  const p=nearby(e);
  const old=p?.ancient?p.name:undefined;
  if(old!==hovered){hovered=old;draw();}
  chart.style.cursor=p?.members?"zoom-in":p?"pointer":"crosshair";
  $("pointer").textContent=describe(p||allPoints.find(q=>q.name===selected));
};
chart.onpointerup=chart.onpointercancel=chart.onlostpointercapture=e=>{
  if(!touches.delete(e.pointerId))return;
  const tap=gesture?.tap&&e.type==="pointerup";
  gesture=touches.size?{...pointerState(),tap:false}:null;
  if(!tap)return;
  const p=nearby(e);
  if(p?.members)return expand(p);
  selected=p?.name;
  $("pointer").textContent=describe(p);$("locate").value=p&&!p.user?short(p.name):"";
  draw();
};
chart.onpointerleave=()=>{if(hovered){hovered=undefined;draw();}};
chart.addEventListener("wheel",e=>{
  if(e.ctrlKey||e.metaKey||!planes)return;
  const f=Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode===1?16:1)))*.003);
  if(zoom===1&&f<1)return;
  e.preventDefault();scale(f,coords(e));
},{passive:false});
$("plus").onclick=()=>scale(1.5);
$("minus").onclick=()=>scale(1/1.5);
$("areas").onchange=$("ancient").onchange=draw;$("fit").onclick=fit;$("labels").onchange=draw;$("region").onchange=fit;
$("png").onclick=()=>{
  const name="openG25-"+$("region").selectedOptions[0].textContent.replace(/ /g,"-")+".png";
  exporting=true;draw();chart.toBlob(b=>download(name,b));exporting=false;draw();
};
new ResizeObserver(draw).observe(chart);
$("find").oninput=table;
$("export").onclick=()=>{
  const text=["rank,population,n,distance",...ranked.map((p,i)=>[i+1,p.name,p.n,p.d.toFixed(7)].join(","))];
  download("openG25-distances.csv",new Blob([text.join("\n")],{type:"text/csv"}));
};
for(const id of tabs)$(id).onclick=()=>showPanel(id);
function phase(which){
  for(const id of ["empty","loading","loaded"])$(id).hidden=id!==which;
  $("err").hidden=true;$("open").disabled=which==="loading";
}
let timer,prepared=false;
function stopWorker(){
  clearInterval(timer);
  worker?.terminate();worker=null;prepared=false;
  $("prepare").disabled=!info;
  $("modelState").textContent="First download · 151 MiB";
}
function reset(){
  stopWorker();sample=null;demo=false;pasted="";
  historyTools.reset();performanceTools.clear();
  if(local)changePanel(builtIn);
  $("picker").value=$("find").value=$("coords").value="";
  for(const id of ["profile","match","counts","accuracy","err"])$(id).replaceChildren();
  rerank();if(!local)$("region").value="Classic";$("you").hidden=true;
  phase("empty");table();showPanel("plot");fit();status("Ready");
}
function coordinates(format){
  output=format;
  for(const id of ["scaled","unscaled"])$(id).setAttribute("aria-pressed",id===format);
  if(!sample)return;
  const values=format==="scaled"?sample:sample.map((x,i)=>x/factors[i]);
  const label=pasted?pasted.replace(/_(un)?scaled$/i,""):demo?"Example":"OpenG25";
  $("coords").value=label+"_"+format+","+values.map(v=>v.toFixed(format==="scaled"?7:8)).join(",");
}
for(const id of ["scaled","unscaled"])$(id).onclick=()=>coordinates(id);
function show({coordinates:values,stats,detected}){
  sample=values;
  $("checkResult").hidden=demo;
  rerank();
  if(!local)$("region").value=ranked[0].eu?"Classic":"World";
  phase("loaded");
  $("you").hidden=false;
  $("you").lastChild.textContent=demo?" Example":pasted?" Pasted row":" Your sample";
  if(pasted){
    $("profile").textContent="Pasted coordinates";
    $("match").textContent=pasted+" · 25 axes. No raw file was read.";
  }else if(demo){
    $("profile").textContent="Example coordinates";
    $("match").textContent="A synthetic point between French Brittany and Italian Tuscany. No DNA file was used.";
  }else{
    const [rows,matched,native,k,score,alt,conflicts,incompatible]=stats;
    const {name,benchmark:b}=info.profiles[k];
    if(detected){
      const {source,evidence}=detected;
      const verified=evidence==="list";
      $("profile").textContent=(evidence==="prefix" || (evidence==="mf" && !detected.confirmed)?"Possible ":"")+source+(verified?" · March 2016":"");
      $("match").textContent={
        header:"Source from file header. Chip version unknown.",
        selected:"Source selected manually. Chip version unknown.",
        prefix:"First markers match the example in the 23MoFang white paper. Source unconfirmed.",
        list:"Exact match to the published autosomal marker list.",
        mf:detected.inferred?"GRCh37 inferred from marker positions on all 22 autosomes.":"GRCh37 marker positions verified. Chip version unknown.",
        probes:detected.inferred?"GRCh37 inferred from an exact match to the Mothdna probe list.":"Matches the Mothdna probe list. Chip version unknown.",
        rsids:"Matches the Mothdna rsID list. Chip version unknown."
      }[evidence];
      $("accuracy").textContent=verified && name==="23andMe v4" && "1.0.0"==="1.0.0"?
        "2016 list vs. dense openG25 · simulated, n = 44. Median 0.00481, P95 0.00646. Group estimate only.":
        evidence==="mf" && detected.rows>=765000 && detected.rows<=775000 &&
        native>=170000 && native<=185000 && name==="Unrecognized array" && "1.0.0"==="1.0.0"?
        "Similar 23MoFang marker sets vs. dense openG25 · simulated, n = 44. Median 0.00709, P95 0.00934. Group estimate only.":
        evidence==="probes" && name==="Unrecognized array" && "1.0.0"==="1.0.0"?
        "Community list vs. dense openG25 · simulated, n = 44. Median 0.00705, P95 0.00927. Chip accuracy unverified.":
        "No benchmark for this marker set. You can compare your own Global25 row below.";
    }else{
      $("profile").textContent=name;
      $("match").textContent=k===0?"Broad coverage of the core panel.":k===17?"Partial coverage. No matching chip benchmark.":
        "Closest marker list ("+(score*100).toFixed(1)+"% similarity)."+(alt?" Also close to "+info.profiles[alt].name+".":"");
    }
    for(const [key,value] of [["Autosomal rows",rows],["Matched SNP calls",matched],["Core SNPs",native],["Conflicting sites",conflicts],["Incompatible rows",incompatible]]){
      if(!value)continue;
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=key;dd.textContent=num(value)+(key==="Core SNPs"?" ("+(100*value/299820).toFixed(1)+"%)":"");$("counts").append(dt,dd);
    }
    if(b&&!detected)$("accuracy").textContent=(b.source==="genome"?"Chip vs. dense openG25 · simulated":"Distance to published G25 · "+b.source)+", n = "+b.n+". Median "+fmt(b.median)+", P95 "+fmt(b.p95)+". Group estimate only.";
  }
  coordinates(output);
  table();showPanel("plot");fit();
  status((demo?"Example":"Complete")+" · "+closest());
}
function fail(message){
  reset();$("err").textContent=message;$("err").hidden=false;status("Stopped · "+message);
}
function open(file){
  if(file)start(file);
}
function start(file){
  const provider=$("provider").value;
  if(!prepared)reset();
  if(file)$("provider").value="";
  if(!info||!planes)return fail("Reference data unavailable. Reload the page.");
  if(!window.Worker||!window.WebAssembly||!window.DecompressionStream||!window.crypto?.subtle||!Blob.prototype.stream)
    return fail("Open the HTTPS link directly in a current browser such as Safari, Chrome or Firefox.");
  if(file&&!file.size)return fail("This file is empty. Choose a raw DNA file.");
  phase("loading");
  $("step").textContent=prepared?"Opening your file":"Starting the local engine";
  $("progress").value=0;
  $("transfer").textContent="";
  const hint="Keep this tab open. The first download can take several minutes.";
  $("wait").textContent=prepared?"":hint;
  let last=performance.now(),reading=prepared;
  const started=last;
  try{
    worker??=new Worker("web/reader.js?v=1.0.3");
    const current=worker;
    prepared=false;
    const active=()=>current===worker;
    timer=setInterval(()=>{
      if(!active())return;
      const idle=(performance.now()-last)/1000;
      if(idle>100)return fail("No progress for 100 seconds. Try again in a separate browser tab or on a computer.");
      if(idle>5)$("wait").textContent=reading?"Still reading locally. Large files can take a while.":
        "Waiting for model data · "+Math.floor(idle)+" s. Slow connections retry automatically.";
    },1000);
    worker.onmessage=({data})=>{
      if(!active())return;
      last=performance.now();
      if(data.error)return fail(data.error);
      if(data.ready){
        clearInterval(timer);prepared=true;
        phase("empty");$("prepare").disabled=true;
        $("modelState").textContent="Model ready";
        status("Ready · Open a raw file to calculate locally");
        return;
      }
      if(data.coordinates){stopWorker();return show(data);}
      $("progress").value=data.percent;
      $("step").textContent=data.text;
      reading=data.percent>=86;
      $("wait").textContent=reading?"":hint;
      if(data.total){
        const mb=n=>(n/1048576).toFixed(1);
        const elapsed=(last-started)/1000;
        const rate=elapsed>2&&data.network?" · "+mb(data.network/elapsed)+" MiB/s":"";
        $("transfer").textContent=mb(data.loaded)+" / "+mb(data.total)+" MiB"+rate;
      }else $("transfer").textContent="";
      status(data.text+" · "+data.percent+"%");
    };
    worker.onerror=()=>{if(active())fail("The worker stopped. Close other tabs and retry in a current browser outside this app.");};
    worker.onmessageerror=()=>{if(active())fail("Cannot read this file. Download it to this device first.");};
    worker.postMessage({file,provider,files:info.files,errors:info.errors});
  }catch{fail("Cannot start the reader. Open this site in your browser and choose a file saved on this device.");}
}
$("prepare").onclick=()=>start(null);
for(const id of ["reset","clear","cancel"])$(id).onclick=()=>{
  if(local)changePanel(builtIn);
  $("provider").value="";reset();
};
for(const id of ["choose","drop","open","another"])$(id).onclick=()=>$("picker").click();
$("picker").onchange=()=>open($("picker").files[0]);
$("demo").onclick=()=>{
  if(!people.length)return;
  reset();demo=true;
  const pos=n=>builtIn.find(p=>p.name===n).v;
  const a=pos("French_Brittany"),b=pos("Italian_Tuscany");
  show({coordinates:a.map((x,i)=>.6*x+.4*b[i])});
};
$("copy").onclick=async()=>{
  $("coords").select();
  try{await navigator.clipboard.writeText($("coords").value);status("Copied 25 coordinates");}
  catch{status("Press Ctrl+C or Command+C to copy");}
};
$("save").onclick=()=>download("openG25-"+output+".csv",new Blob([$("coords").value+"\n"],{type:"text/csv"}));
document.ondragover=e=>{e.preventDefault();$("drop").classList.add("drag");};
document.ondragleave=()=>$("drop").classList.remove("drag");
document.ondrop=e=>{
  e.preventDefault();$("drop").classList.remove("drag");
  if(e.dataTransfer.files.length!==1)return fail("Choose one file at a time.");
  open(e.dataTransfer.files[0]);
};
$("maximize").onclick=()=>document.body.classList.toggle("full");
for(const button of document.querySelectorAll("[data-info]"))button.onclick=()=>{
  const id=button.dataset.info;
  $("dialog").classList.toggle("wide",id==="results");
  if(id==="results")performanceTools.open(button.id==="checkResult"?"compareResults":"denseResults");
  $("panelError").textContent="";
  for(const el of document.querySelectorAll("article"))el.hidden=el.id!==id;
  $("title").textContent=id==="results"?"Benchmarks":id[0].toUpperCase()+id.slice(1);
  $("dialog").showModal();$(id).scrollTop=0;
};
$("ok").onclick=$("close").onclick=()=>$("dialog").close();
function refreshNames(){
  const options=local?people:[...people,...pooled.filter(p=>p.members),...ancients];
  $("available").replaceChildren(...options.map(p=>new Option(short(p.name),short(p.name))));
}
function changePanel(rows){
  people=rows;local=rows!==builtIn;
  rerank();
  $("panels").textContent=local?"Local CSV…":"References…";
  $("panelNote").textContent=local?"Using "+rows.length+" local rows. Clear or reload to remove them.":"7,839 samples · 507 regional or 536 detailed averages.";
  $("areas").parentElement.hidden=$("ancient").parentElement.hidden=local;
  $("areas").disabled=$("disp").hidden=local;
  $("mark").textContent=local?"Local reference":"Mean";
  $("restorePanel").disabled=!local;
  $("panelError").textContent=$("find").value="";
  refreshNames();fit();table();showPanel($("graph").hidden?"distances":"plot");
  status(sample?closest():"Ready");
}
$("restorePanel").onclick=()=>{changePanel(builtIn);$("dialog").close();};
$("importPanel").onclick=()=>$("referenceFile").click();
$("referenceFile").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";
  if(!file)return;
  const unscaled=$("inputScale").value==="unscaled";
  try{
    if(file.size>3145728)throw Error("Use a reference CSV smaller than 3 MiB.");
    const rows=parseRows(await file.text(),unscaled,factors);
    if(!$("dialog").open||$("references").hidden)return;
    changePanel(rows);$("dialog").close();
  }catch(error){$("panelError").textContent=error.message;}
};
async function asset(file){
  const r=await fetch("assets/"+file+"?v=1.0.3",{credentials:"omit"});
  if(!r.ok)throw Error();
  return file.endsWith(".json")?r.json():r.text();
}
try{
  const [meta,axes,text,areas,lists,scaling,hierarchy,subgroups,regionalCSV,oldCSV]=await Promise.all(["benchmarks.json","planes.json","populations.csv","spread.json","regions.json","scale.json","overview.json","regional.json","regional.csv","ancient.csv"].map(asset));
  spread=areas;regions=lists;factors=scaling;groups=hierarchy;
  info=meta;planes=axes;
  people=text.trim().split(/\r?\n/).slice(1).map(s=>{
    const [name,n,eu,...v]=s.split(",");
    return {name,n:+n,eu:eu==="1",v:v.map(Number)};
  });
  builtIn=people;nested=subgroups;
  const views={E:"Classic",N:"Northwest",S:"South",T:"East",W:"World"};
  const year=y=>y<0?-y+" BCE":y+" CE";
  const allGroups=oldCSV.trim().split(/\r?\n/).slice(1).map(s=>{
    const [name,n,from,to,period,where,...v]=s.split(",");
    const dates=from===""?"":from===to?year(+from):+from<0&&+to<0?-from+"–"+year(+to):+from>0?from+"–"+year(+to):year(+from)+"–"+year(+to);
    return {name,n:+n,dates,period,ancient:true,views:[...where].map(k=>views[k]),v:v.map(Number)};
  });
  ancients=allGroups.filter(p=>p.views.length);
  const byName=new Map(overview(builtIn,nested.World).map(p=>[p.name,p]));
  pooled=regionalCSV.trim().split(/\r?\n/).slice(1).map(s=>{
    const [name,n,eu,...v]=s.split(",");
    const p=byName.get(name);
    if(!p||p.n!==+n||p.eu!==(eu==="1")||v.length!==25||v.some((a,i)=>Math.abs(+a-p.v[i])>1.1e-7))throw Error();
    byName.delete(name);
    return {...p,v:v.map(Number)};
  });
  if(byName.size)throw Error();
  $("panels").disabled=$("paste").disabled=false;
  // Fetch the same public files for everyone, independently of any input.
  Promise.all([asset("samples.csv"),asset("ancient-index.json"),asset("aadr_groups.csv")])
    .then((data)=>historyTools.setup(allGroups,...data))
    .catch(()=>{
      $("past").title="Ancient data unavailable. Reload the page.";
      status("Ancient references unavailable. Reload to try again.");
    });
  refreshNames();
  for(const {name,benchmark:b} of info.profiles)if(b && b.source!=="genome")row($("metrics"),[name,b.n,fmt(b.median),fmt(b.p95)]);
  reset();
  function showLinkedResults(){
    if(location.hash==="#benchmarks")document.querySelector('nav [data-info="results"]').click();
  }
  window.addEventListener("hashchange",showLinkedResults);
  showLinkedResults();
}catch{fail("Cannot load reference data. Use a web server to open this page.");}
