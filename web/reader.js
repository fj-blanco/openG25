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
async function resource(path){
  const res=await fetch("../"+path,{credentials:"omit",referrerPolicy:"no-referrer"});
  if(!res.ok)stop("Cannot load the model. Check the connection and try again.");
  return res;
}
async function run({file,files,errors}){
  status("Loading projection engine",1);
  const bytes=await (await resource("openg25/project.wasm")).arrayBuffer();
  const api=(await WebAssembly.instantiate(bytes,{})).instance.exports;
  const mem=new Uint8Array(api.memory.buffer);
  const total=files.reduce((t,_,i)=>t+api.length(i),0);
  let progress=0,last=0;
  for(const [i,name] of files.entries()){
    const res=await resource("assets/"+name);
    const zip=name.endsWith(".gz")&&!res.headers.get("content-encoding")?.includes("gzip");
    let offset=api.address(i);
    const end=offset+api.length(i);
    await each(zip?res.body.pipeThrough(new DecompressionStream("gzip")):res.body, chunk=>{
      if(offset+chunk.length>end)stop("Unexpected model size.");
      mem.set(chunk,offset); offset+=chunk.length;
      progress+=chunk.length;
      const p=Math.floor(78*progress/total);
      if(p>last){last=p;status("Loading local model",p);}
    });
    if(offset!==end)stop("Incomplete model download. Please retry.");
  }
  if(!api.start())stop("Model and engine versions differ. Reload this page.");
  status("Reading your file locally",79);
  api.clear();
  const {stream,size,checksum}=await openFile(file);
  let n=0,hash=-1;
  await each(stream,chunk=>{
    n+=chunk.length;
    if(n>limit)stop("Please choose a file under 512 MiB uncompressed.");
    if(checksum!==undefined)for(const byte of chunk)hash=(hash>>>8)^crc[(hash^byte)&255];
    for(let i=0;i<chunk.length;i+=65536){
      const part=chunk.subarray(i,i+65536);
      mem.set(part,api.address(4));api.feed(part.length);
    }
    const p=size?79+Math.floor(n/size*13):80;
    if(p>last){status("Reading your file locally",p);last=p;}
  });
  if((size!==undefined&&n!==size)||(checksum!==undefined&&((~hash)>>>0)!==checksum))
    stop("Damaged file. Try a fresh copy.");
  status("Solving for 25 coordinates",94);
  const code=api.finish();
  const unpack=i=>[...new Float64Array(mem.buffer,api.address(i),api.length(i)/8)];
  const stats=unpack(6), coordinates=unpack(5);
  api.clear();
  if(code)stop(errors[code]+" ("+stats[2].toLocaleString("en")+" core SNPs)");
  if(!coordinates.every(Number.isFinite))stop("The projection is unstable.");
  postMessage({stats,coordinates});
}
onmessage=e=>run(e.data).catch(err=>postMessage({error:err.message||"Unable to read this file."}));
