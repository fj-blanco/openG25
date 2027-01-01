"use strict";
// Marker metadata only. Selecting a brand never changes the projection.
// The model already holds the GRCh37 marker map. Sample rsIDs independently
// of their genotypes, then check the positions of the internal probes too.
function mfCheck(engine){
  const {mem,api}=engine;
  const map=new Uint32Array(mem.buffer,api.address(0),api.length(0)/4);
  if(map[0]!==0x3147504f || map[1]!==678540)return null;
  const anchors=new Map(), seen=new Set(), counts=new Uint32Array(23);
  const probes=new Uint32Array(23), hits=new Uint32Array(23);
  function locus(i){return ((map[i+2]>>>16)&31)*1e9+map[i+1];}
  for(let i=154;i<154+5*map[1];i+=5){
    const rs=map[i];
    if(rs && rs%64===0)anchors.set(rs,locus(i));
  }
  let rows=0,n=0,previous=0;
  function add(key,c,p){
    const pos=c*1e9+p;
    if(p<=0 || p>=1e9 || pos<previous || ++rows>800000)return false;
    previous=pos;
    if(/^mf\d+$/.test(key)){
      ++n;++probes[c];
      let a=0,b=map[1];
      while(a<b){
        const m=(a+b)>>>1;
        if(locus(154+5*m)<pos)a=m+1;else b=m;
      }
      if(a<map[1] && locus(154+5*a)===pos)++hits[c];
    }else if(/^rs\d+$/.test(key)){
      const rs=Number(key.slice(2));
      if(anchors.has(rs)){
        if(anchors.get(rs)!==pos)return false;
        if(!seen.has(rs)){seen.add(rs);++counts[c];}
      }
    }
    return true;
  }
  function valid(){
    if(rows<700000 || n<35000 || n>60000 || seen.size<2500)return false;
    for(let i=1;i<=22;++i){
      if(counts[i]<20 || probes[i]<250 || hits[i]<0.30*probes[i])return false;
    }
    return true;
  }
  return {add,valid,get rows(){return rows;}};
}

function chipReader(selection,engine) {
  let mf=null,grch37=false,blocked=false;
  const wegene = "WeGene", mofang = "23MoFang";
  const opening = [86028,565433,720240,721290,723918,752566,754105,754629,757734,772310,773091];
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let buffer="", header="", done=false, source="", evidence="", count=0;
  let list, length=0, possible=false, notes=0, total=0, declared=false;
  function line(s) {
    if(!s || done)return;
    if(s.startsWith("#")){
      // Never infer a build over an explicit assembly declaration.
      if(/assembly|build|reference|grch|hg[ _-]?\d|ncbi/i.test(s))declared=true;
      if(/build 37|grch37|hg19/i.test(s))grch37=true;
      if(/grch[ _-]?(?!37)\d|hg[ _-]?(?!19)\d|build[ _:=.-]*(?!37)\d|vcf|^#chrom\t/i.test(s))blocked=true;
      if(!count && notes<32768){
        notes+=s.length;
        if(/^##fileformat=vcf|^#chrom\t/i.test(s)){done=true;return;}
        if(/\bwegene\b|微基因/i.test(s))header=wegene;
        if(/\b23mo[ -]?fang\b|23魔方|\b23mf[_ -]v\d/i.test(s))header=mofang;
      }
      return;
    }
    const fields=s.trim().split(/[\s,;"]+/).filter(Boolean);
    const [key,c,p]=fields;
    if(!/^([1-9]|1\d|2[0-2])$/.test(c)||!/^\d+$/.test(p))return;
    if(!count){
      source=header||selection||"";
      evidence=header?"header":selection?"selected":"";
      if(fields.length!==4){done=true;return;}
      if(engine && /^mf\d+$/.test(key) && c==="1" && (p==="11063" || p==="564936") && header!==wegene){
        mf=mfCheck(engine);
        if(!mf){done=true;return;}
      }else if(key==="rs8179414" && c==="1" && p==="565400"){
        total=556750;
        list=new Uint8Array(13*1024*1024);
      }else if((key==="a012904"||key==="rs1482644816") && c==="1" && p==="11063"){
        total=771330;
        list=new Uint8Array(20*1024*1024);
      }else if(!source && c==="1" && +p===opening[0]){
        possible=true;
      }else{done=true;return;}
    }
    if(mf){
      if(fields.length!==4 || !mf.add(key,+c,+p)){mf=null;done=true;return;}
      ++count;return;
    }
    if(possible){
      if(c!=="1" || +p!==opening[count]){done=true;return;}
      if(++count===opening.length){source=mofang;evidence="prefix";done=true;}
      return;
    }
    if(++count>total || fields.length!==4){list=null;done=true;return;}
    const marker=key+"\t"+c+"\t"+p+"\n";
    const part=encoder.encodeInto(marker,list.subarray(length));
    if(part.read!==marker.length){list=null;done=true;return;}
    length+=part.written;
  }
  function feed(chunk){
    if(done)return;
    const rows=(buffer+decoder.decode(chunk,{stream:true})).split(/[\r\n]/);
    buffer=rows.pop();
    for(const s of rows){line(s);if(done)break;}
    if(buffer.length>65536){done=true;list=null;mf=null;}
  }
  async function finish(){
    if(!done)line(buffer+decoder.decode());
    if(mf && !blocked && (!declared || grch37) && mf.valid()){
      return {source:mofang,evidence:"mf",declared,confirmed:header===mofang,rows:mf.rows};
    }
    if(list && count===total){
      const hash=await crypto.subtle.digest("SHA-256",list.subarray(0,length));
      const hex=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,"0")).join("");
      if(hex==="d4494917c2e8869c4ee7b83aa5a286cb89bb33a01594b6e2333c55af3c6f1c1e")return {source:wegene,evidence:"list"};
      if(hex==="09eae1abf874c3a83b378d768ac27f7a7499a30beaef09f9e2d55b172d073d24")return {source:mofang,evidence:"probes",declared};
      if(hex==="967d92187fcfd9a56eb62fd56ed6c77728bcc95d99fb7054bc379b1b47f6324c")return {source:mofang,evidence:"rsids"};
    }
    return source?{source,evidence}:null;
  }
  return {feed,finish};
}
