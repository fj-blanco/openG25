"use strict";
// One job per worker. Fetch the same static files for every input, before reading it.
const limit = 512 * 1024 * 1024;
const status = (text, percent) => postMessage({text, percent});
const stop = message => { throw new Error(message); };
const crc = Array.from({length: 256}, (_, n) => {
  for (let i=0; i<8; i++) n=(n>>>1)^((n&1)?0xedb88320:0);
  return n;
});
async function openFile(file) {
  const magic = new Uint8Array(await file.slice(0,4).arrayBuffer());
  if (magic[0]===31 && magic[1]===139)
    return {stream:file.stream().pipeThrough(new DecompressionStream("gzip"))};
  if (magic[0]!==80 || magic[1]!==75) return {stream:file.stream(), size:file.size};
  // Locate the directory even if the compressor used a data descriptor.
  const tail = new DataView(await file.slice(-65557).arrayBuffer());
  let end=tail.byteLength-22;
  while (end>=0 && tail.getUint32(end,true)!==0x06054b50) end--;
  if(end<0) stop("Incomplete ZIP. Extract the text file and open it directly.");
  const length=tail.getUint32(end+12,true), offset=tail.getUint32(end+16,true);
  if (length>1048576 || offset+length>file.size) stop("Extract this ZIP and choose one raw file.");
  const dir=new DataView(await file.slice(offset,offset+length).arrayBuffer());
  let member;
  for(let i=0;i<length;){
    if(dir.getUint32(i,true)!==0x02014b50) stop("Invalid ZIP directory.");
    const n=dir.getUint16(i+28,true);
    const name=new TextDecoder().decode(new Uint8Array(dir.buffer,i+46,n));
    if(!name.endsWith("/")&&!name.startsWith("__MACOSX/")){
      if(member) stop("This ZIP contains several files. Extract it and choose a single raw file.");
      const at=dir.getUint32(i+42,true), method=dir.getUint16(i+10,true);
      if(dir.getUint16(i+8,true)&1 || ![0,8].includes(method)) stop("Please extract this ZIP first.");
      const local=new DataView(await file.slice(at,at+30).arrayBuffer());
      if(local.getUint32(0,true)!==0x04034b50) stop("Damaged ZIP header.");
      const start=at+30+local.getUint16(26,true)+local.getUint16(28,true);
      const data=file.slice(start,start+dir.getUint32(i+20,true)).stream();
      member={stream:method?data.pipeThrough(new DecompressionStream("deflate-raw")):data,
              size:dir.getUint32(i+24,true), checksum:dir.getUint32(i+16,true)};
    }
    i+=46+n+dir.getUint16(i+30,true)+dir.getUint16(i+32,true);
  }
  return member || stop("The ZIP is empty.");
}
async function each(stream, callback){
  const reader=stream.getReader();
  try {
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      callback(value);
    }
  } finally {reader.releaseLock();}
}
importScripts("model.js?v=1.1.0","chips.js?v=1.1.0");
let engine;
async function run({file,files,errors,provider},retry37=""){
  if(!engine)engine=await loadModel(files);
  if(!file){postMessage({ready:true});return;}
  const {api,mem}=engine;
  let last=85;
  status("Reading your file locally",86);
  api.clear();
  if(retry37){
    const build=new TextEncoder().encode("# GRCh37\n");
    mem.set(build,api.address(3));api.feed(build.length);
  }
  const {stream,size,checksum}=await openFile(file);
  const chip=chipReader(provider,engine);
  let n=0,hash=-1,nextReport=0;
  await each(stream,chunk=>{
    n+=chunk.length;
    if(n>limit)stop("Please choose a file under 512 MiB uncompressed.");
    if(checksum!==undefined)for(const byte of chunk)hash=(hash>>>8)^crc[(hash^byte)&255];
    for(let i=0;i<chunk.length;i+=65536){
      const part=chunk.subarray(i,i+65536);
      chip.feed(part);
      mem.set(part,api.address(3));api.feed(part.length);
    }
    const p=size?86+Math.floor(n/size*7):86;
    if(p>last||n>=nextReport){
      status("Reading locally · "+(n/MiB).toFixed(1)+" MiB",p);
      last=p;nextReport=n+4*MiB;
    }
  });
  if((size!==undefined&&n!==size)||(checksum!==undefined&&((~hash)>>>0)!==checksum))
    stop("Damaged file. Try a fresh copy.");
  status("Solving for 25 coordinates",94);
  const code=api.finish();
  const unpack=i=>[...new Float64Array(mem.buffer,api.address(i),api.length(i)/8)];
  const stats=unpack(5), coordinates=unpack(4);
  api.clear();
  const detected=await chip.finish();
  if(retry37){
    if(detected?.evidence!==retry37||detected.declared)stop("Marker list changed. Reopen the original file.");
    detected.inferred=true;
  }else if(detected?.evidence==="mf" && !detected.declared && (code===0 || code===2)){
    status("GRCh37 detected. Reading additional markers locally",94);
    return run({file,files,errors,provider},"mf");
  }else if(code===2 && stats[0] && detected?.evidence==="probes" && !detected.declared){
    // The full ordered probe/position list matches the GRCh37 reference.
    // Reopen locally only after a failed projection. Never retry by brand.
    return run({file,files,errors,provider},"probes");
  }
  if(code && detected && code===2 && !stats[0])stop(detected.source+" needs a raw chip file with genotype calls in the fourth column. A marker list alone has no DNA calls.");
  if(code)stop(errors[code]+" ("+stats[2].toLocaleString("en")+" core SNPs)");
  if(!coordinates.every(Number.isFinite))stop("The projection is unstable.");
  postMessage({stats,coordinates,detected});
}
onmessage=e=>run(e.data).catch(err=>{
  const message=!engine&&err instanceof RangeError?
    "Not enough memory. Close other tabs or try a desktop browser.":
    engine&&err instanceof TypeError?"Cannot unpack this file. Extract it and open the text file directly.":
    err.message||"Unable to read this file.";
  postMessage({error:message});
});
