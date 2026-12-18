import {parseRows} from "./references.js";
import {color,contours} from "./areas.js";
import {detailZoom,labelFor,longName,matches,normal,overview,pin} from "./labels.js";
const $ = id => document.getElementById(id);
const fmt = x => x.toFixed(5);
const num = x => x.toLocaleString("en");
const status = s => $("status").textContent=s;
const chart=$("chart"), ctx=chart.getContext("2d");
let builtIn=[],local=false,spread,regions,groups,factors,output="scaled";
let people=[], ranked=[], planes, info, worker, sample=null;
let zoom=1, dx=0, dy=0, drawn=[], selected, demo=false;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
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
function showPanel(id){
  const plot=id==="plot";
  $("graph").hidden=!plot;$("list").hidden=plot;
  for(const tab of ["plot","distances"]){
    $(tab).classList.toggle("on",id===tab);
    $(tab).setAttribute("aria-pressed",id===tab);
  }
  if(plot)draw();else {table();$("nref").textContent=people.length+(local?" local rows":" populations");}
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
    if(!matches(p,term))return;
    const tr=row($("neighbors"),[sample?i+1:"–",short(p.name),p.local?"–":p.n,sample?fmt(p.d):"–"]);
    tr.tabIndex=0;
    tr.onclick=()=>focusOn(p);
    tr.onkeydown=e=>{if(e.key==="Enter")focusOn(p);};
  });
}
function describe(p){
  if(!p)return "";
  return p.user?p.name:p.local?short(p.name)+"  ·  local":short(p.name)+"  ·  n = "+p.n+(p.members?"  ·  click for regions":"");
}
function focusOn(p){
  const mode=$("region").value;
  if(!p.local){
    if(!p.eu)$("region").value="World";
    else if(mode==="World"||regions[mode]&&!regions[mode].includes(p.name))$("region").value="Classic";
  }
  showPanel("plot");fit();
  zoom=detailZoom;draw();
  selected=p.name;$("locate").value=short(p.name);$("pointer").textContent=describe(p);
  const marker=drawn.find(q=>q.name===p.name);
  if(marker){
    const factor=p.local?1:p.eu?2.8:4;
    zoom*=factor;
    dx=(marker.cx-marker.px)*factor;dy=(marker.cy-marker.py)*factor;
  }
  draw();
}
function locate(){
  const q=normal($("locate").value);
  if(!q){fit();return;}
  const choices=people.filter(p=>matches(p,q));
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
  if(people.some(p=>normal(short(p.name))===normal($("locate").value)))locate();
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
  const broad=!local&&zoom<detailZoom;
  const visible=broad?overview(list,groups[region]):list;
  const own=sample?[{v:sample,name:demo?"Example":"You",user:true}]:[];
  const project=p=>{
    const v=p.v.map((x,i)=>x-mu[i]);
    return {...p,x:dot(v,a),y:dot(v,b)};
  };
  const pts=visible.concat(own).map(project);
  const wide=W>460;
  const left=wide?53:38,right=W-15,top=18,bottom=H-35;
  const w=right-left,h=bottom-top;
  // Keep the frame fixed when a broad point splits into its regional rows.
  const extent=local?pts:list.concat(own,overview(list,groups[region]).filter(p=>p.members)).map(project);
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
  ctx.fillText(view+(plane==="Europe"?" · axis 1":" · PC1"),left+w/2,H-5);
  ctx.textAlign="left";ctx.fillText(plane==="Europe"?"Axis 2":"PC2",left,12);
  const points=pts.map(p=>({...p,px:x(p.x),py:y(p.y),cx:left+w/2,cy:top+h/2}));
  if(!local&&$("areas").checked)contours(ctx,points,spread[plane],sx,sy,selected,[left,top,w,h]);
  drawn=points
    .filter(p=>p.px>=left&&p.px<=right&&p.py>=top&&p.py<=bottom);
  const priority=["Basque","Spanish","French","Italian","Russian","Greek","Finnish","Ukrainian","Han","Greenlander","Lebanese","Madagascar","Puerto_Rican","Colombian_Medellin","Peruvian_Lima","Portuguese","Spanish_Alacant","Danish","Welsh","German_Tartu","Scottish","Polish","Ukrainian_Lviv","English","Dutch","Spanish_Galicia","Spanish_Cantabria","Spanish_Castilla_y_Leon","Swedish","Sardinian","Italian_Tuscany","English_Cornwall","Czech","Greek_Central_Macedonia","Basque_Spanish","Finnish_East","French_Brittany","Russian_Ryazan","Serbian","Spanish_Valencia","Orcadian","French_South","Estonian","Maltese","Yoruba","Papuan","Japanese","Korean","Gujarati","Mayan","Somali_Kenya","Moroccan","Mongol","Han_Guangdong","Koryak","Lebanese_Christian","Tibetan","Mende_Sierra_Leone"];
  function importance(p){
    if(p.user)return 1e5;
    if(p.name===selected)return 1e4;
    if(p.local)return 1;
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
    const important=p.user||p.name===selected;
    if(!important&&(!$("labels").checked||n>(wide?(zoom>=detailZoom?35:23):12)))continue;
    ctx.font=(important?"bold 13px":wide?"12px":"11px")+" Arial";
    const text=important||!eu||local?short(p.name):labelFor(p.name), len=ctx.measureText(text).width;
    const e=important?13:7;
    const offsets=[[e,-6],[-len-e,-6],[-len/2,-14-e],[-len/2,e],[e,-19],[-len-e,e],[e,e],[-len-e,-19]];
    if(importance(p)>900){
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
      ctx.fillStyle=p.user?"#081c55":important?"#071f4e":color(p.name);ctx.fillText(text,u,v+11);
      rects.push([u-3,v-2,u+len+3,v+16]);n++;break;
    }
  }
  $("nref").textContent=list.length+(local?" local rows":" populations");
}
const touches=new Map();
let center=[0,0],gesture=null;
function nearby(e){
  const [x,y]=coords(e);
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
  if(!local&&zoom<detailZoom){selected=null;$("locate").value="";}
  $("pointer").textContent="";
  draw();
}
function expand(p){
  selected=null;$("locate").value="";
  scale(3.6/zoom,[p.px,p.py],center);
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
  chart.style.cursor=p?.members?"zoom-in":p?"pointer":"crosshair";
  $("pointer").textContent=describe(p||people.find(q=>q.name===selected));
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
chart.addEventListener("wheel",e=>{
  if(e.ctrlKey||e.metaKey||!planes)return;
  const f=Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode===1?16:1)))*.003);
  if(zoom===1&&f<1)return;
  e.preventDefault();scale(f,coords(e));
},{passive:false});
$("plus").onclick=()=>scale(1.5);
$("minus").onclick=()=>scale(1/1.5);
$("areas").onchange=draw;$("fit").onclick=fit;$("labels").onchange=draw;$("region").onchange=fit;
$("png").onclick=()=>chart.toBlob(b=>download("openG25-"+$("region").value+".png",b));
new ResizeObserver(draw).observe(chart);
$("find").oninput=table;
$("export").onclick=()=>{
  const text=["rank,population,n,distance",...ranked.map((p,i)=>[i+1,p.name,p.n,p.d.toFixed(7)].join(","))];
  download("openG25-distances.csv",new Blob([text.join("\n")],{type:"text/csv"}));
};
for(const id of ["plot","distances"])$(id).onclick=()=>showPanel(id);
function phase(which){
  for(const id of ["empty","loading","loaded"])$(id).hidden=id!==which;
  $("err").hidden=true;$("open").disabled=which==="loading";
}
function reset(){
  worker?.terminate();worker=null;sample=null;demo=false;
  $("picker").value=$("find").value=$("coords").value="";
  for(const id of ["profile","match","counts","accuracy","err"])$(id).replaceChildren();
  ranked=people;if(!local)$("region").value="Classic";$("you").hidden=true;
  phase("empty");table();showPanel("plot");fit();status("Ready");
}
function coordinates(format){
  output=format;
  for(const id of ["scaled","unscaled"])$(id).setAttribute("aria-pressed",id===format);
  if(!sample)return;
  const values=format==="scaled"?sample:sample.map((x,i)=>x/factors[i]);
  $("coords").value=(demo?"Example_":"OpenG25_")+format+","+values.map(v=>v.toFixed(format==="scaled"?7:8)).join(",");
}
for(const id of ["scaled","unscaled"])$(id).onclick=()=>coordinates(id);
function show({coordinates:values,stats}){
  sample=values;
  ranked=people.map(p=>({...p,d:distance(p.v,sample)})).sort((a,b)=>a.d-b.d);
  if(!local)$("region").value=ranked[0].eu?"Classic":"World";
  phase("loaded");
  $("you").hidden=false;
  $("you").lastChild.textContent=demo?" Example":" Your sample";
  if(demo){
    $("profile").textContent="Example coordinates";
    $("match").textContent="A synthetic point between French Brittany and Italian Tuscany. No DNA file was used.";
  }else{
    const [rows,matched,native,k,score,alt,conflicts,incompatible]=stats;
    const {name,benchmark:b}=info.profiles[k];
    $("profile").textContent=name;
    $("match").textContent=k===0?"Broad coverage of the core panel.":k===16?"Partial coverage. No matching chip benchmark.":
      "Closest marker list ("+(score*100).toFixed(1)+"% similarity)."+(alt?" Also close to "+info.profiles[alt].name+".":"");
    for(const [key,value] of [["Autosomal rows",rows],["Matched SNP calls",matched],["Core SNPs",native],["Conflicting sites",conflicts],["Incompatible rows",incompatible]]){
      if(!value)continue;
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=key;dd.textContent=num(value);$("counts").append(dt,dd);
    }
    if(b)$("accuracy").textContent="G25 error · "+b.source+", n = "+b.n+". Median "+fmt(b.median)+", P95 "+fmt(b.p95)+". Group estimate only.";
  }
  coordinates(output);
  table();showPanel("plot");fit();
  status((demo?"Example":"Complete")+" · Closest reference: "+short(ranked[0].name)+" ("+fmt(ranked[0].d)+")");
}
function fail(message){
  reset();$("err").textContent=message;$("err").hidden=false;status("Could not read the file");
}
function open(file){
  if(!file)return;
  reset();
  if(!info||!planes)return fail("Reference data unavailable. Reload the page.");
  if(!window.DecompressionStream||!window.WebAssembly)return fail("This browser lacks WebAssembly or decompression support.");
  phase("loading");$("step").textContent="Starting the local engine";$("progress").value=0;
  worker=new Worker("web/reader.js");
  worker.onmessage=({data})=>{
    if(data.error)return fail(data.error);
    if(data.coordinates){worker.terminate();worker=null;return show(data);}
    $("progress").value=data.percent;$("step").textContent=data.text+" · "+data.percent+"%";status(data.text);
  };
  worker.onerror=()=>fail("The worker stopped. Try a current desktop browser with more free memory.");
  worker.postMessage({file,files:info.files,errors:info.errors});
}
for(const id of ["reset","clear","cancel"])$(id).onclick=()=>{
  if(local)changePanel(builtIn);
  reset();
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
  $("panelError").textContent="";
  for(const el of document.querySelectorAll("article"))el.hidden=el.id!==id;
  $("title").textContent=id==="results"?"Benchmarks":id[0].toUpperCase()+id.slice(1);
  $("dialog").showModal();$(id).scrollTop=0;
};
$("ok").onclick=$("close").onclick=()=>$("dialog").close();
function refreshNames(){
  $("available").replaceChildren(...people.map(p=>new Option(short(p.name),short(p.name))));
}
function changePanel(rows){
  people=rows;local=rows!==builtIn;
  ranked=sample?people.map(p=>({...p,d:distance(p.v,sample)})).sort((a,b)=>a.d-b.d):people;
  $("panels").textContent=local?"Local CSV…":"References…";
  $("panelNote").textContent=local?"Using "+rows.length+" local rows. Clear or reload to remove them.":"Using 459 openG25 population averages.";
  $("areas").parentElement.hidden=local;
  $("areas").disabled=$("disp").hidden=local;
  $("mark").textContent=local?"Local reference":"Mean";
  $("restorePanel").disabled=!local;
  $("panelError").textContent=$("find").value="";
  refreshNames();fit();table();showPanel($("graph").hidden?"distances":"plot");
  status(sample?"Closest reference: "+short(ranked[0].name)+" ("+fmt(ranked[0].d)+")":"Ready");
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
  const r=await fetch("assets/"+file,{credentials:"omit"});
  if(!r.ok)throw Error();
  return file.endsWith(".json")?r.json():r.text();
}
try{
  const [meta,axes,text,areas,lists,scaling,hierarchy]=await Promise.all(["benchmarks.json","planes.json","populations.csv","spread.json","regions.json","scale.json","overview.json"].map(asset));
  spread=areas;regions=lists;factors=scaling;groups=hierarchy;
  info=meta;planes=axes;
  people=text.trim().split(/\r?\n/).slice(1).map(s=>{
    const [name,n,eu,...v]=s.split(",");
    return {name,n:+n,eu:eu==="1",v:v.map(Number)};
  });
  builtIn=people;
  $("panels").disabled=false;
  refreshNames();
  for(const {name,benchmark:b} of info.profiles)if(b)row($("metrics"),[name,b.n,fmt(b.median),fmt(b.p95)]);
  reset();
}catch{fail("Cannot load reference data. Use a web server to open this page.");}
