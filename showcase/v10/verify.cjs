// Offline checks for the distributed film. Node 24, no packages.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const {test}=require('node:test')
const {inflateSync,crc32}=require('node:zlib')
const {file,get,text,digest,readCard,extract,compose}=require('./build.cjs')
const {Porcelain}=require('./src/flower.js')
const {parts,fps,frames,seconds,rad,frame,vtt}=require('./src/score.js')
const {data:log,buffers}=extract()
// PNG scanline reconstruction adapted from Pocket Peony's card test.
function paeth(a,b,c){
  const p=a+b-c, da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c)
  return da<=db&&da<=dc?a:db<=dc?b:c
}
function decode(png){
  assert.deepEqual(Array.from(png.subarray(24,29)),[8,6,0,0,0])
  const chunks=[],tags=[]
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i),end=i+n+8,tag=png.toString('ascii',i+4,i+8)
    assert.equal(crc32(png.subarray(i+4,end)),png.readUInt32BE(end))
    if(tag==='IDAT')chunks.push(png.subarray(i+8,end))
    else tags.push(tag)
    i=end+4
  }
  assert.deepEqual(tags,['IHDR','tEXt','IEND'])
  const stride=4800, image=Buffer.alloc(stride*1600)
  const raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:image.length+1600})
  assert.equal(raw.length,image.length+1600)
  for(let i=0,j=0;i<raw.length;){
    const filter=raw[i++]
    assert(filter<=4)
    for(let x=0;x<stride;x++,j++){
      const a=x>=4?image[j-4]:0,b=image[j-stride]||0,c=x>=4?image[j-stride-4]||0:0
      const add=filter===0?0:filter===1?a:filter===2?b:filter===3?(a+b)>>1:paeth(a,b,c)
      image[j]=raw[i++]+add
    }
  }
  return image
}
function replay(png,settings){
  const p=readCard(png)
  if(settings)assert.deepEqual(p,settings)
  const output=decode(png),[x,y,size]=p.box
  const image={width:size,height:size,data:new Uint8ClampedArray(size*size*4)}
  Porcelain.renderer(Porcelain.model(p.bloom,p.separation,p.layers))(image,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
  let pixels=0,different=0
  for(let i=0;i<size*size;i++){
    const offset=4*((y+Math.floor(i/size))*1200+x+i%size)
    if(image.data[4*i+3]!==255)continue
    pixels++
    if(image.data[4*i]!==output[offset]||image.data[4*i+1]!==output[offset+1]||
       image.data[4*i+2]!==output[offset+2]||output[offset+3]!==255)different++
  }
  return {pixels,different}
}

function rgba(p,size){
  const data=new Uint8ClampedArray(4*size*size)
  const mesh=Porcelain.model(p.bloom,p.separation,p.layers)
  const image={data,width:size,height:size}
  Porcelain.renderer(mesh)(image,p.yaw,p.elevation,p.rgb,p.scale*size,p.shift)
  return data
}
function screen(p,ref){assert.equal(digest(rgba(p,ref.size)),ref.rgbaSHA256)}
test('local entry, English cue times, MIT license, pins and byte-identical build',()=>{
  assert.equal(log.before,'80a9425fb74374005e5d1b48023a450264c74e33')
  assert.equal(log.after,'5da68433e67c1ca527bf745bb1d7da0885fad1c0')
  for(const name of ['flower.js','recipe.js'])assert.equal(digest(get('src/'+name)),log.sources[name])
  const html=text('peony.html'),entry=text('index.html')
  assert.ok(html.includes(text('LICENSE')))
  for(const doc of [entry,html])assert.doesNotMatch(doc,/https?:\/\/|file:\/\/|<input[^>]*type="file"|<script[^>]+src=|fetch\(|localStorage|XMLHttpRequest/)
  for(const [,ref] of (entry+text('README.md')).matchAll(/(?:href="|src="|poster="|\]\()([^")]+)["\)]/g)){
    assert.ok(!ref.includes('..')&&fs.statSync(file(ref)).isFile(),ref)
  }
  assert.deepEqual([...entry.matchAll(/<li>00:(\d\d) ·/g)].map(m=>Number(m[1])*fps),parts.map(p=>p.at))
  const cover=get('cover.png')
  assert.equal(cover.readUInt32BE(16),1280)
  assert.equal(cover.readUInt32BE(20),720)
  for(const [name,b] of Object.entries(compose(extract())))assert.ok(b.equals(get(name)),name)
  assert.throws(()=>extract(html+'\nconst cards={}\n'))
  assert.throws(()=>extract(html.replace('const observations=','const missing=')))
})
test('two embedded cards, exact mesh projections, independent preview, cancel and horizontal turns',()=>{
  assert.deepEqual(log.start.view.rgb,[254,185,178])
  assert.equal(log.start.view.elevation,62*Math.PI/180)
  for(const [id,r] of Object.entries(log.runs)){
    const p=readCard(buffers[id]),whole=id==='celadon'
    assert.deepEqual([r.oldFileInputs,r.newFileInputs],[0,1])
    assert.deepEqual(p,r.input.view)
    assert.equal(p.layers,whole?6:5)
    assert.equal(Porcelain.model(p.bloom,p.separation,p.layers).petalCount,whole?50:44)
    assert.equal(p.separation,whole?0:1)
    assert.equal(p.yaw,whole?.78:.49)
    assert.equal(p.elevation,whole?46*Math.PI/180:.065)
    assert.deepEqual(p.rgb,[156,218,204])
    assert.deepEqual(replay(buffers[id],p),{pixels:whole?327284:125260,different:0})
    screen(p,r.oldCanvas)
    screen(log.start.view,r.before)
    assert.equal(r.preview.model.size,440)
    screen(p,r.preview.model)
    assert.deepEqual(r.before,r.cancel)
    screen(p,r.applied)
    assert.deepEqual(r.returned,r.input)
    assert.equal(r.turns.length,whole?8:1)
    let yaw=p.yaw
    for(const turn of r.turns){
      yaw+=.14;assert.equal(turn.yaw,yaw);assert.equal(turn.elevation,p.elevation)
      screen({...p,yaw},turn.frame)
    }
    assert.deepEqual(r.turned.view,{...p,yaw})
    assert.equal(r.turned.sha256,r.turns.at(-1).pngSHA256)
    const turned=rgba(r.turned.view,1000)
    let count=0
    for(let i=3;i<turned.length;i+=4)if(turned[i]===255)count++
    assert.equal(count,whole?338023:126116)
    const bad=Buffer.from(buffers[id]);bad[56]^=1
    assert.throws(()=>readCard(bad))
    const stripped=Buffer.concat([bad.subarray(0,33),bad.subarray(45+bad.readUInt32BE(33))])
    assert.throws(()=>readCard(stripped),/missing/)
    console.log(id,r.input.pixels,'opaque pixels checked, elevation after turning',r.turned.view.elevation)
  }
})
test('angle counterexample is explicitly a reconstruction, not a release',()=>{
  const low=log.runs.low
  assert.equal(low.sliderDegrees,'4')
  const received=low.turned.view
  assert.equal(received.yaw,.63)
  const gap=4-rad(received.elevation)
  assert.ok(gap>.275&&gap<.276)
  const size=1000
  const actual=rgba(received,size),clamp=rgba({...received,elevation:4*Math.PI/180},size)
  let changed=0,mask=0
  for(let i=0;i<actual.length;i+=4){
    if(actual[i+3]!==clamp[i+3])mask++
    if(actual[i]!==clamp[i]||actual[i+1]!==clamp[i+1]||actual[i+2]!==clamp[i+2]||actual[i+3]!==clamp[i+3])changed++
  }
  assert.ok(changed>mask&&mask>0)
  console.log('Illustration at 1000 × 1000, 4° vs 0.065 rad, different RGBA pixels',changed,'mask changes',mask)
  assert.match(parts[7].line,/1\.2\.0 发布前/)
})
test('1008 frames with bounded easing, real key poses and continuous VTT cues',()=>{
  assert.deepEqual([seconds,fps,frames,parts.length],[42,24,1008,10])
  const {celadon:c,low:l}=log.runs
  let last=0
  for(let i=0;i<frames;i++){
    const f=frame(i,log)
    assert.ok(f.id===last||f.id===last+1)
    last=f.id
    const origin=f.id===3?log.start.view:(f.id>=6&&f.id<=8?l:c).input.view
    assert.deepEqual(f.pose,{...origin,yaw:f.pose.yaw})
    assert.ok(f.pose.yaw>=origin.yaw&&f.pose.yaw<=c.turned.view.yaw)
    assert.ok(f.progress>=0&&f.progress<=1)
  }
  assert.equal(last,9)
  assert.deepEqual(frame(25*fps-1,log).pose,c.turned.view)
  assert.deepEqual(frame(39*fps-1,log).pose,l.turned.view)
  const text=get('peony.zh-Hans.vtt').toString()
  assert.equal(text,vtt())
  const pairs=[...text.matchAll(/00:00:(\d+)\.000 --> 00:00:(\d+)\.000/g)]
  assert.equal(pairs.length,10)
  let end=0
  for(const [,start,finish] of pairs){assert.equal(+start,end);assert.ok(+finish>end);end=+finish}
  assert.equal(end,42)
})
test('one silent AVC video track, exact durations, 42 IDR frames and byte ranges',()=>{
  const b=get('peony.mp4'),u=i=>b.readUInt32BE(i)
  function boxes(from,end){
    const result={}
    while(from<end){
      const len=u(from),key=b.toString('ascii',from+4,from+8)
      assert.ok(len>=8&&from+len<=end&&!Object.hasOwn(result,key),key)
      result[key]={i:from+8,end:from+len}
      from+=len
    }
    return result
  }
  const child=box=>boxes(box.i,box.end)
  const root=boxes(0,b.length),trak=child(child(root.moov).trak)
  const media=child(trak.mdia),tables=child(child(media.minf).stbl)
  assert.equal(b.toString('ascii',media.hdlr.i+8,media.hdlr.i+12),'vide')
  assert.equal(u(trak.tkhd.end-8)/65536,1280)
  assert.equal(u(trak.tkhd.end-4)/65536,720)
  const scale=u(media.mdhd.i+12)
  assert.equal(u(media.mdhd.i+16)/scale,seconds)
  assert.equal(b.toString('ascii',tables.stsd.i+12,tables.stsd.i+16),'avc1')
  assert.equal(u(tables.stts.i+4),1)
  assert.equal(u(tables.stts.i+8),frames)
  assert.equal(scale/u(tables.stts.i+12),fps)
  assert.equal(u(tables.stsz.i+8),frames)
  assert.equal(u(tables.stss.i+4),seconds)
  let at=u(tables.stco.i+8)
  assert.equal(at,root.mdat.i)
  for(let i=0;i<frames;i++){
    const end=at+u(tables.stsz.i+12+4*i)
    if(i%fps===0)assert.equal(u(tables.stss.i+8+4*(i/fps)),i+1)
    let picture=false
    while(at<end){
      const len=u(at),type=b[at+4]&31
      assert.ok(len>0&&at+4+len<=end)
      if(type===1||type===5){assert.equal(type===5,i%fps===0);picture=true}
      at+=len+4
    }
    assert.ok(picture)
  }
  assert.equal(at,root.mdat.end)
})
