// Pocket Peony 1.1.0 writer profile. Never display file text or decode an
// arbitrary image for preview. The only renderer input is the validated recipe.
;(function(root){
  'use strict'
  const limit=10*1024*1024
  const colours=[[254,185,178],[156,218,204],[255,246,223]]
  const requireOK=(ok,code='damaged')=>{if(!ok)throw Error(code)}
  const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i])
  const percent=v=>typeof v==='number'&&v>=0&&v<=1&&Math.round(v*100)/100===v
  const within=(a,b)=>Math.abs(a-b)<=1e-12
  function validate(raw){
    // The writer emits compact ASCII JSON. Exact re-serialization rejects
    // repeated keys (including escaped aliases), coercion and lossy numbers.
    let p
    try{p=JSON.parse(raw)}catch{throw Error('settings')}
    const test=ok=>requireOK(ok,'settings')
    test(p&&typeof p==='object'&&!Array.isArray(p)&&JSON.stringify(p)===raw)
    test(Object.keys(p).sort().join('|')==='bloom|box|elevation|layers|rgb|scale|separation|shift|source|version|yaw')
    test(Object.keys(p).length===11&&p.version===1&&['gallery','tour'].includes(p.source))
    test(same(p.box,[100,95,1000])&&colours.some(c=>same(p.rgb,c)))
    test(Number.isInteger(p.layers)&&p.layers>=1&&p.layers<=6&&percent(p.bloom)&&percent(p.separation))
    for(const k of ['yaw','elevation','scale','shift'])test(Number.isFinite(p[k]))
    // Yaw accumulates during rotation, so legitimate captures can be negative
    // or exceed one turn. Preserve the original radians within a finite bound.
    const tour=p.source==='tour',s=p.separation,b=1-p.bloom
    test(Math.abs(p.yaw)<=1e6&&p.elevation>=(tour?4*Math.PI/180:.065)&&p.elevation<=Math.PI/2)
    if(tour){
      test(p.bloom===.9&&p.layers===6)
      test(within(p.scale,.148-.062*s)&&within(p.shift,.82+.21*s))
    }else{
      test(s===0||s===1)
      const scale=s?Math.min(.145,.85/(p.layers*(1.38+1.02*b**1.25)+1.4)):.143+.072*b
      test(within(p.scale,scale)&&within(p.shift,s?1.03:.78+.43*b))
    }
    return p
  }
  const crcTable=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1
    return v
  })
  function crc(bytes){
    let n=0xffffffff
    for(let i=0;i<bytes.length;i++)n=(n>>>8)^crcTable[(n^bytes[i])&255]
    return (~n)>>>0
  }
  function parse(bytes){
    requireOK(bytes instanceof Uint8Array&&bytes.byteLength<=limit,'size')
    requireOK(bytes.length>=45&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b),'type')
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    let pos=8,chunks=0,recipe,stride,finished=false
    const pieces=[],seen=new Set()
    while(pos<bytes.length){
      requireOK(++chunks<=4096&&pos+12<=bytes.length)
      const n=data.getUint32(pos),start=pos+8,end=start+n
      requireOK(end+4<=bytes.length)
      const tag=String.fromCharCode(...bytes.subarray(start-4,start))
      requireOK(crc(bytes.subarray(start-4,end))===data.getUint32(end))
      if(chunks===1){
        requireOK(tag==='IHDR'&&n===13&&data.getUint32(start)===1200&&data.getUint32(start+4)===1600,'type')
        requireOK(bytes[start+8]===8&&[2,6].includes(bytes[start+9])&&
          bytes[start+10]===0&&bytes[start+11]===0&&bytes[start+12]===0,'type')
        stride=1200*(bytes[start+9]===6?4:3)+1
      }else if(tag==='tEXt'){
        requireOK(!recipe&&chunks===2&&n>12&&n<1024,'settings')
        const text=String.fromCharCode(...bytes.subarray(start,end))
        requireOK(text.startsWith('PocketPeony\0'),'missing')
        recipe=validate(text.slice(12))
      }else if(tag==='IDAT'){
        requireOK(n>0)
        pieces.push(bytes.subarray(start,end))
      }else if(tag==='IEND'){
        requireOK(n===0&&end+4===bytes.length&&pieces.length>0)
        finished=true
      }else{
        // Allow common canvas colour/resolution hints before the pixels only.
        const hints={sRGB:1,gAMA:4,pHYs:9,cHRM:32}
        requireOK(!pieces.length&&!seen.has(tag)&&Object.hasOwn(hints,tag)&&hints[tag]===n)
        seen.add(tag)
      }
      pos=end+4
    }
    requireOK(finished)
    requireOK(recipe,'missing')
    return {recipe,pieces,stride}
  }
  // Require exactly 1600 complete scanlines, with a legal filter per row.
  // Retain no uncompressed pixels. A valid chunk CRC alone is insufficient.
  function rows(stride){
    let count=0
    return {
      push(bytes){
        requireOK(count+bytes.length<=stride*1600)
        for(let i=(stride-count%stride)%stride;i<bytes.length;i+=stride)requireOK(bytes[i]<=4)
        count+=bytes.length
      },
      end(){requireOK(count===stride*1600)}
    }
  }
  async function read(file,signal){
    requireOK(file&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=limit,'size')
    requireOK((file.type===''||file.type==='image/png')&&/\.png$/i.test(file.name),'type')
    requireOK(typeof DecompressionStream==='function','browser')
    const bytes=new Uint8Array(await file.arrayBuffer())
    requireOK(!signal.aborted&&bytes.length===file.size)
    const {recipe,pieces,stride}=parse(bytes)
    const reader=new Blob(pieces).stream().pipeThrough(new DecompressionStream('deflate'),{signal}).getReader()
    const check=rows(stride)
    try{
      while(true){
        const {done,value}=await reader.read()
        if(done)break
        check.push(value)
      }
      check.end()
    }finally{await reader.cancel().catch(()=>{})}
    requireOK(!signal.aborted)
    return recipe
  }
  const api={limit,parse,rows,read}
  if(typeof module!=='undefined'&&module.exports)module.exports=api
  else root.PeonyRecipe=api
})(globalThis)
