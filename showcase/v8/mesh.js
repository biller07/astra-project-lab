(function(root,factory){
  const api=factory()
  if(typeof module==='object'&&module.exports)module.exports=api
  else root.BridgeAudit=api
})(globalThis,function(){
  'use strict'
  function check(ok,msg){if(!ok)throw Error(msg)}
  const sub=(a,b)=>a.map((v,i)=>v-b[i])
  const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
  const distance=(a,b)=>Math.hypot(...sub(a,b))
  const mean=points=>[0,1,2].map(j=>points.reduce((sum,p)=>sum+p[j],0)/points.length)
  const rotate=([x,y,z])=>[x,z,-y]
  const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a
  const triKey=t=>[...t].sort((a,b)=>a-b).join(':')
  function segments(face){return face.map((v,i)=>[v,face[(i+1)%face.length]])}
  function edges(faces){
    const used=new Map()
    for(const face of faces)for(const [a,b] of segments(face)){
      const id=edgeKey(a,b)
      const old=used.get(id)
      if(!old)used.set(id,{a,b,n:1})
      else{
        check(old.n===1&&a===old.b&&b===old.a,'edge incidence / winding')
        old.n++
      }
    }
    return [...used.values()]
  }
  const normal=(points,face)=>cross(sub(points[face[1]],points[face[0]]),sub(points[face[2]],points[face[0]]))
  function inspect(data){
    const {source,runs,pose}=data
    check(pose.span===12&&pose.rise===4&&pose.count===13&&pose.explode===0.45,'pose')
    check(runs.map(r=>r.key).join(',')==='z,y,ty','case order')
    check(source.points.length===156&&source.groups.length===19,'source size')
    check(source.groups.flatMap(g=>g.faces).length===116,'source polygons')
    for(const g of source.groups)check(edges(g.faces).every(e=>e.n===2),'source open')
    return runs.map(({key,assetUp,points,groups})=>{
      check(distance(assetUp,[0,1,0])===0&&assetUp.length===3,'scene up')
      check(points.length===156&&groups.length===19,'import size')
      check(points.every(p=>p.length===3&&p.every(Number.isFinite)),'position')
      const expected=key==='z'?source.points:source.points.map(rotate)
      let error=0
      const consumed=new Set()
      const pieces=source.groups.map(({name,faces})=>{
        const {indices}=groups.find(g=>g.name===name)||{}
        check(indices&&indices.length%3===0,'indices '+name)
        const ids=[...new Set(indices)]
        const vertices=[...new Set(faces.flat())]
        check(ids.length===vertices.length,'vertex count '+name)
        const remap=new Map()
        for(const v of vertices){
          const matches=ids.filter(i=>Number.isInteger(i)&&points[i]&&distance(points[i],expected[v])<=2e-6)
          check(matches.length===1&&!consumed.has(matches[0]),'position '+name)
          const id=matches[0]
          consumed.add(id)
          remap.set(v,id)
          error=Math.max(error,distance(points[id],expected[v]))
        }
        const triangles=[]
        for(let i=0;i<indices.length;i+=3)triangles.push(indices.slice(i,i+3))
        check(new Set(triangles.map(triKey)).size===triangles.length,'duplicate face')
        const importedEdges=edges(triangles)
        const boundary=importedEdges.filter(e=>e.n===1)
        const caps=[]
        let assigned=0
        for(const face of faces){
          const polygon=face.map(i=>remap.get(i))
          const member=triangles.filter(t=>t.every(i=>polygon.includes(i)))
          assigned+=member.length
          const cap=polygon.length===5
          const missing=cap&&key!=='ty'
          check(member.length===(missing?0:face.length-2),'coverage '+name)
          if(cap)caps.push({polygon,triangles:member})
          if(missing)continue
          const perimeter=segments(polygon).map(e=>edgeKey(...e)).sort()
          const rim=edges(member).filter(e=>e.n===1).map(e=>edgeKey(e.a,e.b)).sort()
          check(perimeter.join()===rim.join(),'perimeter '+name)
          const n=normal(points,polygon)
          for(const t of member)check(dot(normal(points,t),n)>0,'orientation '+name)
          if(key==='ty')for(let j=1;j<polygon.length-1;j++){
            check(member.some(t=>triKey(t)===triKey([polygon[0],polygon[j],polygon[j+1]])),'fan '+name)
          }
        }
        check(assigned===triangles.length,'unmatched face '+name)
        const holes=caps.filter(c=>c.triangles.length===0).flatMap(c=>segments(c.polygon).map(e=>edgeKey(...e)))
        check(holes.sort().join()===boundary.map(e=>edgeKey(e.a,e.b)).sort().join(),'opening '+name)
        const seat=name.endsWith('_seat')
        check(caps.length===(seat?2:0),'caps '+name)
        if(seat)for(const [i,cap] of caps.entries()){
          const expectedNormal=key==='z'?[0,-1,0]:[0,0,1]
          check(dot(normal(points,cap.polygon),expectedNormal)*(i===0?1:-1)>0,'end orientation')
        }
        return {name,ids,center:mean(ids.map(i=>points[i])),triangles,edges:importedEdges,boundary,caps}
      })
      const piece=name=>pieces.find(g=>g.name===name)
      const crown=piece('keystone')
      const vector=sub(crown.center,mean([piece('left_base').center,piece('right_base').center]))
      const angle=Math.acos(dot(vector,assetUp)/Math.hypot(...vector))*180/Math.PI
      const up=distance(vector.map(x=>x/Math.hypot(...vector)),[0,0,1])<1e-6?'+Z':'+Y'
      check(Math.abs(angle-(key==='z'?90:0))<1e-6&&up===(key==='z'?'+Z':'+Y'),'up direction')
      const axis=up==='+Y'?1:2
      const thickness=crown.ids.map(i=>points[i][3-axis])
      const depth=Math.max(...thickness)-Math.min(...thickness)
      check(Math.abs(depth-3.12)<2e-6&&Math.abs(crown.center[axis]-5.946806)<2e-6,'scale')
      const triangles=pieces.reduce((n,g)=>n+g.triangles.length,0)
      const open=pieces.reduce((n,g)=>n+g.boundary.length,0)
      check(triangles===(key==='ty'?236:224)&&open===(key==='ty'?0:20)&&consumed.size===156,'totals')
      return {key,up,angle,points,pieces,triangles,open,depth,height:crown.center[axis],error}
    })
  }
  return {inspect,rotate,mean,dot,cross,sub,distance,segments,normal}
})
