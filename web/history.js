import {catalog,filterRows,individual} from "./catalog.js?v=1.0.1";
import {parseRows} from "./references.js?v=1.0.1";

const $=id=>document.getElementById(id);
const showNum=n=>n.toLocaleString("en");
const dec=x=>x.toFixed(8);
const size=50;
function button(text,label,action){
  const b=document.createElement("button");
  b.textContent=text;b.title=label;b.setAttribute("aria-label",label);b.onclick=action;
  return b;
}
function detail(cell,p){
  const small=document.createElement("small");
  small.textContent=p.meta;
  small.title=p.study||p.members?.join(", ")||p.key;
  cell.append(small);
}
export function historyPanel({download,target,applyTarget,factors,focus,notice}){
  let db,picked=[],results=[],page=0;
  const save=(name,rows)=>download("openG25-"+name+".csv",new Blob([rows.map(r=>r.map(x=>{
    const v=String(x).replace(/^(?=\s*[=+@-])/,"'");
    return /[",\n\r]/.test(v)?'"'+v.replaceAll('"','""')+'"':v;
  }).join(",")).join("\n")+"\n"],{type:"text/csv"}));
  function setup(ancient,samples,index,extra){
    db={...catalog(ancient,samples,index,extra),imported:[]};
    for(const option of $("pastSet").options){
      if(option.value!=="imported")option.textContent+=" ("+showNum(db[option.value].length)+")";
    }
    for(const period of new Set(ancient.map(p=>p.period))){
      $("period").add(new Option(period,period));
    }
    $("past").disabled=false;
  }
  function setLocal(rows){
    db.imported=rows;
    const o=$("pastSet").querySelector('[value="imported"]');
    o.hidden=!rows.length;
    o.textContent="Local CSV ("+showNum(rows.length)+")";
    $("pastSet").value=rows.length?"imported":"groups";
    $("pastFind").value="";
    $("forgetPast").hidden=!rows.length;
    $("period").value="";
  }
  function resetHistory(){
    $("inputDialog").close();wipe();
    if(!db)return;
    page=0;results=[];picked=[];
    setLocal([]);
    $("pastBody").replaceChildren();
    $("pastCount").textContent=$("pastPage").textContent=$("pastHint").textContent="";
  }
  function rank(){
    const t=target(),kind=$("pastSet").value;
    $("period").hidden=kind!=="groups";
    const period=kind==="groups"?$("period").value:"";
    results=db[kind].filter(p=>!period||p.period===period).map(p=>({p,d:t?Math.hypot(...p.v.map((x,i)=>x-t.v[i])):null}));
    if(t)results.sort((a,b)=>a.d-b.d||a.p.name.localeCompare(b.p.name));
    results.forEach((entry,k)=>entry.rank=t?k+1:"–");
    $("pastHint").textContent={
      groups:"Click an underlined group to see it on the plot. Choose Individuals to search by sample ID.",
      aadr:"One AADR group per row. Dates span the included samples. This panel may overlap the curated groups.",
      persons:"Core coverage measures observed markers. A nearby individual need not represent a whole group. Dates are approximate.",
      ak:"Exact IDs in Akbari et al. (2026), Table S1. These samples had earlier publications. Coordinates use AADR genotypes.",
      imported:"Local rows only. Labels, ages and provenance are unverified. These rows stay separate from the built-in panel."
    }[kind];
    filter();
  }
  function filter(){
    page=0;
    const matches=new Set(filterRows(results.map(x=>x.p),$("pastFind").value));
    picked=results.filter(x=>matches.has(x.p));
    rows();
  }
  function rows(){
    const t=target(),start=page*size;
    $("pastCount").textContent=(t?"Distances from "+t.name+" · 25 scaled axes":"Try an example or paste coordinates to rank references")+
      " · "+showNum(picked.length)+" of "+showNum(results.length)+(picked.length<results.length?" · ranks kept":"");
    $("nref").textContent=showNum(results.length)+" references";
    $("pastBody").replaceChildren();
    for(const {p,d,rank} of picked.slice(start,start+size)){
      const tr=$("pastBody").insertRow();
      tr.insertCell().textContent=rank;
      const label=tr.insertCell();
      if(p.plot&&focus()){
        const b=button(p.name,"Show "+p.name+" on the PCA plot",()=>focus(p.plot));
        b.className="inline";label.append(b);
      }else label.textContent=p.name;
      detail(label,p);
      tr.insertCell().textContent=p.local?"–":p.n;
      tr.insertCell().textContent=d===null?"–":d.toFixed(6);
    }
    $("pastBody").closest(".tablebox").scrollTop=0;
    $("pastPage").textContent=picked.length?showNum(start+1)+"–"+showNum(Math.min(start+size,picked.length))+" of "+showNum(picked.length):"No matches";
    $("pastNext").disabled=start+size>=picked.length;
    $("pastPrev").disabled=!page;
    $("pastExport").disabled=!picked.length||!t;
  }
  $("period").onchange=rank;
  $("pastSet").onchange=()=>{$("period").value="";$("pastFind").value="";rank();};
  $("pastFind").oninput=filter;
  $("pastPrev").onclick=()=>{page--;rows();};
  $("pastNext").onclick=()=>{page++;rows();};
  $("pastExport").onclick=()=>save("ancient-distances",[
    ["rank","reference","sample_count","description","study","distance"],
    ...picked.map(({p,d,rank})=>[rank,p.key,p.local?"":p.n,p.meta,p.study||"",dec(d)])]);
  let loadingSources=false,request=0;
  function wipe(){
    request++;
    $("pasteRow").value=$("pastFile").value=$("inputError").textContent="";
    $("rowScale").value="scaled";
    $("useRows").disabled=false;
  }
  function dialog(isPanel){
    wipe();loadingSources=isPanel;
    $("inputTitle").textContent=isPanel?"Load ancient references":"Paste coordinates";
    $("inputGuide").textContent=isPanel?"Choose a local CSV or paste rows. One label and 25 values per line, no header. Up to 25,000 rows. The list stays separate from openG25.":"Paste one row with a label followed by 25 comma-separated values. Use the same scale as the row.";
    $("pastFile").hidden=!isPanel;
    $("useRows").textContent=isPanel?"Load references":"Use coordinates";
    $("inputDialog").showModal();
    $("pasteRow").focus();
  }
  $("paste").onclick=()=>dialog(false);
  $("pastLoad").onclick=()=>dialog(true);
  $("forgetPast").onclick=()=>{setLocal([]);rank();};
  $("inputClose").onclick=$("inputCancel").onclick=()=>$("inputDialog").close();
  $("inputDialog").onclose=wipe;
  $("useRows").onclick=async()=>{
    const token=++request,file=$("pastFile").files[0];
    const unscaled=$("rowScale").value==="unscaled";
    $("useRows").disabled=true;
    try{
      let text=$("pasteRow").value;
      if(file&&text.trim())throw Error("Choose one file or paste rows.");
      if(file?.size>12*1024*1024||text.length>12*1024*1024)throw Error("Choose a file smaller than 12 MiB.");
      if(file)text=await file.text();
      if(request!==token||!$("inputDialog").open)return;
      const refs=parseRows(text,unscaled,factors(),loadingSources?25000:1);
      $("inputDialog").close();
      if(loadingSources){
        setLocal(refs.map(p=>individual(p.name,p.v)));
        rank();notice("Local references loaded");
      }else applyTarget(refs[0]);
    }catch(e){
      if(token===request){$("inputError").textContent=e.message;$("useRows").disabled=false;}
    }
  };
  return {setup,reset:resetHistory,rank};
}
