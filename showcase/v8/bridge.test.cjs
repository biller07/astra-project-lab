'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name))
const data=require('./meshes.json')
const audit=require('./mesh.js')
const scene=require('./scene.js')
const film=require('./film.js')
const outputs=require('./build.cjs')
const models=audit.inspect(data)

test('pinned pose, source and plain indexed data only',()=>{
  assert.equal(createHash('sha256').update(read('meshes.json')).digest('hex'),
    '80c0c442c11522a4a4b641eddaf0633e9bfd12ba24341c925c21f7fe6d69732d')
  assert.deepEqual(data.pose,{span:12,rise:4,count:13,explode:.45})
  assert.deepEqual(data.experiment,{os:'macOS 26.5',reader:'Model I/O · MDLAsset',preserveTopology:false})
  for(const r of data.runs){
    assert.deepEqual(Object.keys(r),['key','assetUp','points','groups'])
    assert.deepEqual(r.assetUp,[0,1,0])
    assert.equal(r.groups.length,19)
    assert.equal(r.points.length,156)
  }
})

// Independent incidence counter, with neither the renderer nor a list of expected holes.
function rim(faces){
  const incidence=new Map()
  for(const face of faces){
    for(let i=0;i<face.length;i++){
      const j=face[i],k=face[(i+1)%face.length]
      const id=Math.min(j,k)*156+Math.max(j,k)
      incidence.set(id,(incidence.get(id)||0)+1)
    }
  }
  const boundary=[]
  for(const [n,count] of incidence){
    assert.ok(count===1||count===2)
    if(count===1)boundary.push([Math.floor(n/156),n%156])
  }
  return boundary
}
test('closed source and four missing planar pentagons identified solely by imported indices and depth',()=>{
  assert.equal(data.source.groups.flatMap(g=>g.faces).length,116)
  for(const g of data.source.groups)assert.equal(rim(g.faces).length,0)
  for(const [i,run] of data.runs.entries()){
    const k=i===0?1:2
    let openings=0,total=0
    for(const group of run.groups){
      const seat=group.name.endsWith('_seat')
      const tris=[]
      for(let i=0;i<group.indices.length;i+=3)tris.push(group.indices.slice(i,i+3))
      total+=tris.length
      const edges=rim(tris)
      if(!seat){
        assert.equal(tris.length,12)
        assert.equal(edges.length,0)
        continue
      }
      const depth=v=>run.points[v][k]
      for(const sign of [-1,1]){
        const onEnd=v=>Math.abs(depth(v)-sign*1.848)<1e-6
        const loop=edges.filter(e=>e.every(onEnd))
        assert.equal(loop.length,i===2?0:5)
        if(loop.length){
          openings++
          const ids=loop.flat()
          assert.equal(new Set(ids).size,5)
          assert.ok(ids.every(v=>ids.filter(t=>t===v).length===2))
        }
        assert.equal(tris.filter(t=>t.every(onEnd)).length,i===2?3:0)
      }
      assert.equal(tris.length,i===2?16:10)
      assert.equal(edges.length,i===2?0:10)
    }
    assert.equal(openings,i===2?0:4)
    assert.equal(total,i===2?236:224)
  }
})

test('all transformed points, winding and coordinate axes agree with the 45% model',()=>{
  const [z,y,ty]=data.runs
  const keys=pts=>pts.map(p=>p.join(',')).sort()
  assert.deepEqual(keys(z.points.map(([x,y,z])=>[x,z,-y])),keys(y.points))
  assert.deepEqual(keys(y.points),keys(ty.points))
  assert.deepEqual(models.map(m=>[m.up,m.angle,m.open,m.triangles]),
    [['+Z',90,20,224],['+Y',0,20,224],['+Y',0,0,236]])
  for(const m of models){
    assert.equal(m.height.toFixed(6),'5.946806')
    assert.equal(m.depth.toFixed(2),'3.12')
    assert.ok(m.error<4.56e-7)
  }
})
test('bad pose, incorrect rotation, missing face, reversed winding, duplicate and wrong scene up all fail',()=>{
  const failures=[
    d=>d.pose.explode=.4,
    d=>d.runs[1].points=d.runs[0].points,
    d=>d.runs[2].groups[13].indices.splice(0,3),
    d=>d.runs[2].groups[16].indices.reverse(),
    d=>d.runs[2].groups[0].indices.copyWithin(3,0,3),
    d=>d.runs[1].assetUp=[0,0,1]
  ]
  for(const change of failures){
    const altered=structuredClone(data)
    change(altered)
    assert.throws(()=>audit.inspect(altered))
  }
})
test('the orbit uses a matched camera, the quarter-turn lands on the actual control',()=>{
  const opts={width:600,height:404}
  const control=scene.projection(models[1],{...opts,mode:'world'})
  const rotated=scene.projection(models[0],{...opts,mode:'world',turn:-90})
  const signature=v=>v.map(p=>p.map(x=>Math.round(x*1e5)).join()).sort()
  assert.deepEqual(signature(rotated.points),signature(control.points))
  for(const side of ['left','right']){
    for(const az of [-180,-90,-25,0,42,90,180]){
      const views=models.map(m=>scene.projection(m,{...opts,side,az,el:az%180?13:0}))
      const seats=views.map(v=>signature(v.seat.ids.map(i=>v.points[i])))
      assert.deepEqual(seats[0],seats[1])
      assert.deepEqual(seats[1],seats[2])
    }
  }
  for(const model of models)for(const mode of ['world','seat']){
    for(let az=-180;az<=180;az++){
      const v=scene.projection(model,{...opts,mode,az,el:mode==='world'?18:az%180?13:0,zoom:mode==='world'?.94:az%180?1.07:2.06})
      for(const p of v.pieces)for(const i of p.ids){
        const [x,y]=v.points[i]
        assert.ok(x>=0&&x<=600&&y>=0&&y<=404)
      }
    }
  }
})
test('all 912 frame states and ten caption stops, including the rotation and its measured endpoints',()=>{
  assert.equal(film.frames/film.fps,38)
  assert.equal(film.cues.length,10)
  assert.equal(film.stills.length,10)
  for(let n=0;n<film.frames;n++){
    const s=film.state(n)
    assert.equal(s.caption,film.cues[s.i][1])
    assert.equal(film.state(film.stills[s.i]).i,s.i)
    assert.ok(s.turn<=0&&s.turn>=-90)
  }
  assert.equal(Math.abs(film.state(192).turn),0)
  assert.equal(film.state(233).turn,-90)
})
test('HTML and captions rebuild exactly without media, remote scripts or network requests',()=>{
  for(const [file,value] of Object.entries(outputs()))assert.ok(read(file).equals(Buffer.from(value)),file)
  const html=read('bridge.html').toString()
  assert.doesNotMatch(html,/<(?:script|link|img)\b[^>]*(?:src|href)=|https?:\/\/|fetch\(|\.mp4\b/i)
  assert.ok(html.includes(film.title))
  const cues=read('bridge.zh-Hans.vtt').toString().trim().split('\n\n').slice(1)
  let start='00:00:00.000'
  for(const [i,cue] of cues.entries()){
    const [times,text]=cue.split('\n'), [from,to]=times.split(' --> ')
    assert.equal(from,start)
    assert.equal(text,film.cues[i][1])
    start=to
  }
  assert.equal(start,'00:00:38.000')
})
