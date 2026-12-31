// Names are display labels. Keys refer to exact source rows, never fuzzy matches.
const labels={
  France_GrandEst_IA2:"France · Grand Est, Iron Age II", France_Mesolithic:"France · Mesolithic",
  "Iron_Gates_hunter-gatherers":"Iron Gates · hunter-gatherers",
  "Motala_hunter-gatherers":"Motala · hunter-gatherers",
  "Spain_Chalcolithic":"Spain · Chalcolithic",
  "Bell_Beaker_Bohemia":"Bohemia · Bell Beaker",
  "Unetice_Bohemia":"Bohemia · Únětice",
  "Sintashta":"Southern Urals · Sintashta",
  "El_Argar":"Spain · El Argar",
  "Nuragic_Sardinia":"Sardinia · Nuragic",
  "Latvia_Bronze_Age":"Latvia · Bronze Age",
  "Wielbark_Poland":"Poland · Wielbark",
  "Iceland_settlers":"Iceland · settlers",
  "Swat_Iron_Age":"Swat · Iron Age",
  "Tarim_Xiaohe":"Tarim · Xiaohe",
  "Baikal_Eneolithic":"Baikal · Eneolithic",
  "Yellow_River_Late_Neolithic":"Yellow River · Late Neolithic",
  "Hanben_Taiwan":"Taiwan · Hanben",
  "Latte_period_Guam":"Guam · Latte period",
  "Kenya_Pastoral_Neolithic":"Kenya · Pastoral Neolithic",
  "Christian_Nubia":"Nubia · Christian period",
  "Archaic_Cuba":"Cuba · Archaic period",
  "Ceramic_Age_Hispaniola":"Hispaniola · Ceramic Age",
  "Lapa_do_Santo_Brazil":"Brazil · Lapa do Santo",
  "Laramate_Peru":"Peru · Laramate",
  "Anatolia_Neolithic":"Anatolia · Neolithic",
  "Latvia_hunter-gatherers":"Latvia · hunter-gatherers",
  "LBK_farmers":"Central Europe · LBK farmers",
  "Britain_Neolithic":"Britain · Neolithic",
  "Yamnaya":"Steppe · Yamnaya",
  "Bell_Beaker_England":"England · Bell Beaker",
  "Corded_Ware_Bohemia":"Bohemia · Corded Ware",
  "Punic_Tunisia":"Tunisia · Punic period",
  "Spain_Iron_Age":"Spain · Iron Age",
  "Imperial_Rome":"Rome · Imperial period",
  "England_Iron_Age":"England · Iron Age",
  "Anglo-Saxon_England":"England · Anglo-Saxon period",
  "Viking_Age_Sweden":"Sweden · Viking Age",
  "Etruscan":"Italy · Etruscan",
  "Rome_Iron_Age_and_Republic":"Rome · Iron Age and Republic",
  "Croatia_Iron_Age":"Croatia · Iron Age",
  "Bulgaria_Iron_Age":"Bulgaria · Iron Age",
  "La_Tene_Bohemia":"Bohemia · La Tène",
  "Minoan_Crete":"Crete · Minoan",
  "Levant_Bronze_Age":"Levant · Bronze Age",
  "Armenia_Late_Bronze_Age":"Armenia · Late Bronze Age",
  "Zagros_Neolithic":"Zagros · Neolithic"
};
function norm(s){
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
const aliases={France_Mesolithic:"WHG",Georgia_KotiasKlde_Mesolithic_KK1_SG:"CHG",
  Anatolia_Neolithic:"Anatolia N",Zagros_Neolithic:"Iran N",LBK_farmers:"EEF",Yamnaya:"Steppe EMBA",
  Spain_Iron_Age:"Iberian IA",Canary_Guanche_gun011_SG:"Guanche"};
const indexed=p=>({...p,terms:norm([p.name,p.key,p.meta,p.country,p.study,aliases[p.key.replaceAll(".","_")]].join(" "))});
export function filterRows(rows,text){
  const words=norm(text).split(" ");
  return rows.filter(p=>words.every(w=>p.terms.includes(w)));
}
const date=bp=>{
  const y=Math.round((1950-bp)/10)*10;
  return y<0?-y+" BCE":y>0?y+" CE":"1 CE";
};
export const individual=(name,v)=>indexed({name,key:name,n:1,meta:"Local CSV · metadata unverified",v,local:true});
export function catalog(ancient,samples,akbari,extra){
  const ids=new Set(akbari.study);
  const groups=ancient.map(p=>{
    const key=p.name.replaceAll(" · "," ").replaceAll(" ","_");
    return indexed({...p,key,plot:p.views.length?p:null,name:labels[key]||p.name,meta:[p.period,p.dates].filter(Boolean).join(" · ")});
  });
  const aadr=extra.trim().split(/\r?\n/).slice(1).map(line=>{
    const [key,n,from,to,...v]=line.split(",");
    const year=x=>+x<0?-x+" BCE":+x+" CE";
    return indexed({key,name:key.replaceAll("_"," "),n:+n,v:v.map(Number),
      meta:"AADR · c. "+year(from)+(from===to?"":" – "+year(to))});
  });
  const persons=[];
  for(const line of samples.trim().split(/\r?\n/).slice(1)){
    // Fixed openG25 v1.0 table. The build checks that fields are unquoted.
    const [id,pop,country,bp,cov,,,study,...cells]=line.split(",");
    if(+bp===0)continue;
    const v=cells.map(Number);
    if(!(Number(bp)>0&&+cov>=.4&&+cov<=1)||v.length!==25||!v.every(Number.isFinite))throw Error("Invalid ancient row.");
    const key=pop+"_"+id;
    const name=key==="Canary_Guanche_gun011.SG"?"Canary Islands · Guanche (gun011.SG)":
               key==="Georgia_KotiasKlde_Mesolithic_KK1.SG"?"Georgia · Kotias Klde (KK1.SG)":pop.replaceAll("_"," ")+" · "+id;
    const run=akbari.ena[id];
    const meta=country+" · c. "+date(+bp)+" · "+(100*cov).toFixed(1)+"% core"+(run?" · "+run:"");
    persons.push(indexed({id,run,pop,key,name,country,bp:+bp,study,v,meta,n:1,ak:ids.has(id)}));
  }
  const ak=persons.filter(p=>p.ak);
  if(ak.length!==ids.size||new Set(persons.map(p=>p.id)).size!==persons.length)throw Error("Ancient index mismatch.");
  const all=[...groups,...persons],byKey=new Map(all.map(p=>[p.key,p]));
  if(byKey.size!==all.length)throw Error("Missing or repeated source.");
  return {groups,persons,ak,aadr};
}
