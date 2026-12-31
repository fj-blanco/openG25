"use strict";
// Marker metadata only. Selecting a brand never changes the projection.
// A four-column layout is shared by many providers. Only an exact list earns a benchmark.
function chipReader(selection) {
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
      if(key==="rs8179414" && c==="1" && p==="565400"){
        total=556750;
        list=new Uint8Array(13*1024*1024);
      }else if((key==="a012904"||key==="rs1482644816") && c==="1" && p==="11063"){
        total=771330;
        list=new Uint8Array(20*1024*1024);
      }else if(!source && c==="1" && +p===opening[0]){
        possible=true;
      }else{done=true;return;}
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
    if(buffer.length>65536){done=true;list=null;}
  }
  async function finish(){
    if(!done)line(buffer+decoder.decode());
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
