import {parseRows} from "./references.js?v=1.1.0";
import {longName} from "./labels.js?v=1.1.0";

const $=id=>document.getElementById(id);
export function benchmarks({current,regional,factors,distance,row}) {
  const box=$("results"), form=$("comparison");
  const views=box.querySelectorAll("[data-view]");
  function view(id) {
    for(const button of views) {
      const active=button.dataset.view===id;
      button.setAttribute("aria-pressed",active);
      button.classList.toggle("on",active);
      $(button.dataset.view).hidden=!active;
    }
    $("benchVersion").hidden=id==="compareResults";
    box.scrollTop=0;
  }
  for(const button of views)button.onclick=()=>{clear();view(button.dataset.view);};
  for(const gallery of box.querySelectorAll(".figures")){
    const choices=gallery.querySelector("select"), pictures=gallery.querySelectorAll("a");
    const back=document.createElement("button"), next=document.createElement("button");
    const label=gallery.querySelector("label");
    function choose(i){
      choices.selectedIndex=(i+pictures.length)%pictures.length;
      pictures.forEach((p,k)=>p.hidden=k!==choices.selectedIndex);
    }
    for(const [button,offset,tip] of [[back,-1,"Previous"],[next,1,"Next"]]){
      button.textContent=offset<0?"◀":"▶";
      button.setAttribute("aria-label",tip+" figure");
      button.onclick=()=>choose(choices.selectedIndex+offset);
    }
    choices.onchange=()=>choose(choices.selectedIndex);
    label.after(back,next);
    const note=document.createElement("small");
    note.textContent="Select the image to see it full size.";
    gallery.append(note);
  }
  function forget(){
    $("compareError").textContent=$("compareText").textContent=$("compareValue").textContent="";
    $("compareOutput").hidden=true;
    $("compareList").replaceChildren();
  }
  form.oninput=form.onreset=forget;
  form.onsubmit=e=>{
    e.preventDefault();forget();
    const ours=current();
    if(!ours)return;
    try{
      const input=$("compareRow").value.trim(), unscaled=$("compareScale").value==="unscaled";
      const label=input.split(",",1)[0].trim();
      if((!unscaled && /_unscaled$/i.test(label))||(unscaled && /_scaled$/i.test(label)))
        throw Error("The row label and the selected scale differ. Check the scale.");
      const other=parseRows(input,unscaled,factors(),1)[0].v;
      const list=regional().map(p=>({name:p.name,a:distance(ours,p.v),b:distance(other,p.v)}));
      list.sort((a,b)=>a.a-b.a);
      const nearest=list.reduce((a,b)=>a.b<b.b?a:b);
      const rank=p=>1+list.filter(r=>r.b<p.b).length;
      for(const p of list.slice(0,5))row($("compareList"),[longName(p.name),p.a.toFixed(5),rank(p)]);
      $("compareValue").textContent="Distance between rows · "+distance(ours,other).toFixed(6)+" (25 scaled axes)";
      $("compareText").textContent="Closest to Global25 · "+longName(nearest.name)+" ("+nearest.b.toFixed(5)+"). "+
        (rank(list[0])===1?"The first match agrees.":"Your first openG25 match ranks "+rank(list[0])+" in Global25.");
      $("compareOutput").hidden=false;
    }catch(err){$("compareError").textContent=err.message;}
  };
  function clear(){form.reset();}
  $("dialog").addEventListener("close",clear);
  function open(id){
    clear();
    form.hidden=!current();
    $("compareHint").textContent=form.hidden?
      "First open a raw file or paste an openG25 row in the main window. Then return here to compare it with a Global25 row.":
      "Paste a label followed by 25 comma-separated values. Use the scale of the row you paste.";
    view(id);
  }
  return {open,clear};
}
