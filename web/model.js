// Only static model bytes cross this boundary. Cache verified compressed blocks
// so a cancelled download can resume without storing anything about a sample.
const MiB=1048576, blockSize=4*MiB, idleMs=25000;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function optionalStore(task){
  let timer;
  try{
    return await Promise.race([task(),new Promise(resolve=>{timer=setTimeout(resolve,3500);})]);
  }catch{return undefined;}
  finally{clearTimeout(timer);}
}
async function request(path,offset=0,reload=false){
  const controller=new AbortController();
  let timer;
  const timed=async operation=>{
    timer=setTimeout(()=>controller.abort(),idleMs);
    try{return await operation();}finally{clearTimeout(timer);}
  };
  try{
    const response=await timed(()=>fetch("../"+path,{
      credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal,
      cache:reload?"reload":"default",headers:offset?{Range:"bytes="+offset+"-"}:{}
    }));
    if(response.status===206){
      const range=response.headers.get("content-range")||"";
      if(!range.startsWith("bytes "+offset+"-"))throw Error("Wrong byte range");
    }else if(response.status!==200)throw Error("Model unavailable");
    return {response,timed,close:()=>controller.abort()};
  }catch(error){controller.abort();throw error;}
}
async function smallFile(path){
  for(let i=0;i<3;i++){
    try{
      const req=await request(path,0,i>0);
      return await req.timed(()=>req.response.arrayBuffer());
    }catch{
      if(i===2)throw Error("Could not load the projection engine. Check your connection and retry.");
      await pause(750*(i+1));
    }
  }
}
async function valid(data,hash){
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",data));
  return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("")===hash;
}
async function* blocks(name,meta,cache,report){
  const {size,hashes}=meta;
  const key=i=>new URL("../assets/cache/"+hashes[i],self.location.href).href;
  let offset=0,failures=0;
  // A local server may ignore Range. In that case discard the prefix already read.
  while(cache&&offset<size){
    const i=offset/blockSize;
    const bytes=await optionalStore(async()=>{
      const item=await cache.match(key(i));
      return item&&new Uint8Array(await item.arrayBuffer());
    });
    if(!bytes||bytes.length!==Math.min(blockSize,size-offset)||!await valid(bytes,hashes[i]))break;
    offset+=bytes.length;
    report(offset,0);
    yield bytes;
  }
  while(offset<size){
    let req;
    try{
      req=await request("assets/"+name+"?coordinates=1.0.0",offset,failures>0);
      const reader=req.response.body.getReader();
      let skip=req.response.status===200?offset:0;
      let part,filled=0;
      for(;;){
        const {value,done}=await req.timed(()=>reader.read());
        if(done)break;
        let pos=Math.min(skip,value.length);
        skip-=pos;
        report(offset+filled,value.length);
        while(pos<value.length){
          if(offset===size)throw Error("Unexpected model size");
          part??=new Uint8Array(Math.min(blockSize,size-offset));
          const n=Math.min(value.length-pos,part.length-filled);
          part.set(value.subarray(pos,pos+n),filled);
          pos+=n;filled+=n;
          if(filled!==part.length)continue;
          const i=offset/blockSize;
          if(!await valid(part,hashes[i]))throw Error("Invalid model block");
          if(cache&&!await optionalStore(async()=>{
            await cache.put(key(i),new Response(part));
            return true;
          }))cache=null;
          offset+=filled;filled=0;failures=0;
          report(offset,0);
          yield part;
          part=null;
        }
      }
      if(offset!==size)throw Error("Incomplete model");
    }catch(error){
      if(offset===size)throw error;
      if(++failures>2)throw Error("Model download interrupted. Check your connection and retry. Saved blocks will be reused.");
      report(offset,0,failures);
      await pause(1000*failures);
    }finally{req?.close();}
  }
}
function streamOf(parts){
  return new ReadableStream({
    async pull(controller){
      const item=await parts.next();
      if(item.done)controller.close();else controller.enqueue(item.value);
    },
    cancel(){return parts.return();}
  });
}
async function loadModel(files){
  status("Starting the projection engine",0);
  const [wasm,raw,cache]=await Promise.all([
    smallFile("openg25/project.wasm?v=1.0.2"),smallFile("assets/blocks.json?v=1.0.2"),
    optionalStore(()=>caches.open("openG25-model-1"))
  ]);
  const manifest=JSON.parse(new TextDecoder().decode(raw));
  const api=(await WebAssembly.instantiate(wasm,{})).instance.exports;
  const mem=new Uint8Array(api.memory.buffer);
  if(files.join(",")!=="map.gz,kits.gz,gaps.gz,dense.gz,refine.gz")stop("Model and page versions differ. Reload the page.");
  const total=files.reduce((t,file)=>t+manifest[file].size,0);
  const ready=files.map(()=>0),retries=files.map(()=>0);
  let last=-Infinity,network=0;
  function progress(i,done,bytes,retry=0){
    ready[i]=done;retries[i]=retry;network+=bytes;
    const now=performance.now();
    if(now-last<200&&!retry&&done<manifest[files[i]].size)return;
    last=now;
    const loaded=ready.reduce((a,b)=>a+b,0),attempt=Math.max(...retries);
    const text=attempt?"Reconnecting ("+attempt+"/2)":network?"Loading model":"Reading saved model";
    postMessage({text,percent:Math.floor(85*loaded/total),loaded,total,network});
  }
  async function load(i){
    const name=files[i];
    const input=streamOf(blocks(name,manifest[name],cache,(...args)=>progress(i,...args)));
    const data=name.endsWith(".gz")?input.pipeThrough(new DecompressionStream("gzip")):input;
    // Slots 3–5 are reserved for input, coordinates and statistics.
    const slot=[0,1,2,6,7][i];
    let offset=api.address(slot);
    const end=offset+api.length(slot);
    await each(data,chunk=>{
      if(offset+chunk.length>end)stop("Unexpected model size. Reload the page.");
      mem.set(chunk,offset);offset+=chunk.length;
    });
    if(offset!==end)stop("Incomplete model. Please retry.");
  }
  // Two concurrent streams keep memory bounded. Start the largest first.
  const queue=files.map((_,i)=>i).sort((a,b)=>manifest[files[b]].size-manifest[files[a]].size);
  async function drain(){while(queue.length)await load(queue.shift());}
  await Promise.all([drain(),drain()]);
  if(!api.start())stop("Model and engine versions differ. Reload this page.");
  // Drop saved blocks that belong to older models.
  if(cache)optionalStore(async()=>{
    const current=new Set(files.flatMap(file=>manifest[file].hashes));
    for(const item of await cache.keys())if(!current.has(item.url.split("/").pop()))await cache.delete(item);
  });
  return {api,mem};
}
