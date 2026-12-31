// Plain coordinate rows. Reference values and labels stay in memory.
export function parseRows(text, unscaled, factors, limit=3000){
  const rows=[], labels=new Set();
  for(const [index,line] of text.split(/\r?\n/).entries()){
    if(!line.trim())continue;
    const [name,...fields]=line.split(",").map(x=>x.trim());
    const fail=reason=>{throw Error("Row "+(index+1)+". "+reason);};
    if(fields.length!==25)fail("Expected a label and 25 comma-separated values.");
    const maxLength=limit>3000?160:80;
    if(name.length>maxLength||!/^[\p{L}\p{N}_][\p{L}\p{M}\p{N} _.'’():/+%-]*$/u.test(name))
      fail("Start the name with a letter, number or underscore. Use plain text, up to "+maxLength+" characters.");
    const key=name.normalize("NFC").toLowerCase().replace(/_/g," ");
    if(labels.has(key))fail("Choose a different name for each row.");
    const v=fields.map((cell,i)=>{
      if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(cell))
        fail("Expected numeric coordinates. Omit the header.");
      const x=Number(cell)*(unscaled?factors[i]:1);
      if(!Number.isFinite(x)||Math.abs(x)>2)fail("Coordinate out of range. Check the scale.");
      return x;
    });
    rows.push({name,v,local:true,n:null});
    labels.add(key);
    if(rows.length>limit)fail("Expected at most "+limit+" rows.");
  }
  if(!rows.length)throw Error("Choose a file containing at least one row.");
  return rows;
}
