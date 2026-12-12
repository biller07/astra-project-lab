'use strict'
const assert=require('node:assert/strict')
const {build,toOBJ}=require('./geometry.js')
const {render}=require('./view.js')
const {state,act,describe,draw,fromQuery}=require('./pairs.js')
const defaults={span:12,rise:4,count:13}
const cases=[[6,3],[6.5,3.2],[12,4],[13.5,1.5],[18,1.5],[18,9]]
const supportIds=['left_seat','left_pier','left_base','right_seat','right_pier','right_base']
const ids=(svg,name)=>new Set([...svg.matchAll(new RegExp('data-'+name+'="(\\w+)"','g'))].map(m=>m[1]))
const name=i=>'stone_'+String(i).padStart(2,'0')
let views=0,states=0,mirrored=0,maxError=0
function near(x,y){
  maxError=Math.max(maxError,Math.abs(x-y))
  assert.ok(Math.abs(x-y)<1e-10)
}
for(const bad of ['', '?span=8&rise=2&count=8','?span=12&rise=4&count=9&count=7',
  '?span=6&rise=3.1&count=7','?span=6.1&rise=2&count=7','?span=6&rise=2&count=25',
  '?span=9&rise=x&count=7','?span=8&rise=2','?span=8&rise=1.45&count=11']){
  assert.deepEqual(fromQuery(bad),defaults)
}
for(const x of [-1,1.1,8,NaN])assert.throws(()=>state(defaults,x),RangeError)
for(const [span,rise] of cases)for(let count=7;count<=23;count+=2){
  const p={span,rise,count},n=(count-1)/2,ref=build(p),key=ref.parts[n]
  const radius=span*span/(8*rise)+rise/2
  const halfAngle=2*Math.atan2(2*rise,span)
  assert.deepEqual(fromQuery('?'+new URLSearchParams(p)),p)
  const frames=[null,null]
  let s=state(p)
  for(let i=0;i<=n+1;i++){
    const k=Math.min(i,n),done=i===n+1,remaining=done?0:count-2*k
    assert.deepEqual([s.step,s.placed,s.pairs,s.count,s.done,s.remaining],[i,k,n,count,done,remaining])
    const want=new Set(supportIds)
    for(let j=1;j<=k;j++){want.add(name(j));want.add(name(count+1-j))}
    if(done)want.add('keystone')
    const expectedNext=done?[]:i===n?['keystone']:[name(i+1),name(count-i)]
    assert.deepEqual(s.next.map(x=>x.id),expectedNext)
    assert.deepEqual(s.latest.map(x=>x.id),done?['keystone']:i?[name(k),name(count+1-k)]:[])
    assert.deepEqual(s.solid.parts,ref.parts.filter(x=>want.has(x.id)))
    assert.deepEqual(s.open,ref.parts.filter(x=>!want.has(x.id)))
    assert.deepEqual(s.full,ref)
    near(s.gap,done?0:2*radius*Math.sin(halfAngle*remaining/count))
    near(s.chord,2*radius*Math.sin(halfAngle/count))
    near(s.outer,2*(radius+ref.thickness)*Math.sin(halfAngle/count))
    assert(s.outer>s.chord)
    assert(describe(s).every(t=>t.length>0 && !/NaN|undefined/.test(t)))
    if(i===n)near(s.gap,key.vertices[1][0]-key.vertices[0][0])
    if(i>0&&!done){
      const [left,right]=s.latest.map(x=>x.vertices)
      for(const [a,b] of [1,0,3,2,5,4,7,6].entries()){
        near(left[a][0],-right[b][0])
        near(left[a][1],right[b][1])
        near(left[a][2],right[b][2])
        mirrored++
      }
      near(s.gap,right[0][0]-left[1][0])
      if(k===1){
        // Inner ends start on the two seats. Depth differs from the stones.
        for(const [side,point] of [['left',left[0]],['right',right[1]]]){
          const seat=s.supports.find(a=>a.id===side+'_seat')
          assert(seat.vertices.some(v=>v[0]===point[0] && v[2]===point[2]))
        }
      }
    }
    if(i===0)assert.equal(act(s,'undo'),s)
    if(i!==n)assert.equal(act(s,'key'),s)
    if(i>=n)assert.equal(act(s,'pair'),s)
    assert.deepEqual(act(s,'restart'),state(p))
    for(const iso of [false,true]){
      const svg=draw(s,iso)
      assert.doesNotMatch(svg,/undefined|NaN|Infinity/)
      assert.deepEqual(ids(svg,'part'),want)
      assert.deepEqual(ids(svg,'slot'),new Set(s.open.map(x=>x.id)))
      assert.deepEqual([...svg.matchAll(/data-slot="(\w+)" data-next/g)].map(m=>m[1]),expectedNext)
      if(!done)assert(svg.indexOf('data-next')>svg.lastIndexOf('data-part='))
      assert.equal((svg.match(/data-slot=/g)||[]).length,remaining)
      assert.equal(svg.includes('data-gap="'+s.gap.toFixed(3)+'"'),!done)
      const box=svg.match(/viewBox="([^"]+)"/)[1]
      frames[+iso]??=box
      assert.equal(box,frames[+iso])
      if(done){
        const original=render(ref,{yaw:iso?27:0,pitch:iso?18:0,dims:false})
        assert.equal(svg.split('</title>')[1],original.split('</title>')[1])
      }
      views++
    }
    if(!done){
      const next=act(s,i===n?'key':'pair')
      assert(next.gap<s.gap)
      assert.deepEqual(act(next,'undo'),s)
      s=next
    }
    states++
  }
  assert.equal(toOBJ(s.solid),toOBJ(ref))
  for(let k=0;k<count-1;k++){
    const a=s.ring[k].vertices,b=s.ring[k+1].vertices
    for(const [u,v] of [[1,0],[2,3],[5,4],[6,7]])assert.deepEqual(a[u],b[v])
  }
}
const diagram=require('./pairs-demo.cjs')
const saved=require('node:fs').readFileSync(require('node:path').join(__dirname,'pairs.svg'),'utf8')
assert.equal(diagram(),saved)
console.log('Pairs OK — '+cases.length*9+' bridges, '+states+' states, '+views+' SVGs, '+mirrored+
  ' reflected vertex pairs, max absolute coordinate or chord error '+maxError+' m (< 1e-10 m)')
