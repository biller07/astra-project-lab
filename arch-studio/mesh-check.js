// Independent reader for the Arch Studio OBJ dialect. No model or view imports.
;(function (root) {
  'use strict'
  const sub = (a,b) => a.map((x,i)=>x-b[i])
  const add = (a,b) => a.map((x,i)=>x+b[i])
  const mul = (v,s) => v.map(x=>s*x)
  const norm = v => Math.hypot(...v)
  const unit = v => mul(v,1/(norm(v)||1))
  const mean = points => mul(points.reduce(add),1/points.length)
  const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0)
  const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u]
  const requireValid = (ok,reason) => { if (!ok) throw new Error(reason) }
  const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

  function read(source) {
    const parts = new Map()
    let part, total=0
    for (const line of source.split(/\r?\n/)) {
      const record = line.split('#')[0].trim()
      if (!record) continue
      const [type,...values] = record.split(/\s+/)
      if (type==='o') {
        const id = values[0]
        requireValid(values.length===1 && /^[a-z0-9_]+$/.test(id) && !parts.has(id),'invalid object')
        part = {id,first:total+1,vertices:[],faces:[]}
        parts.set(id,part)
      } else if (type==='v') {
        requireValid(part && values.length===3 && values.every(x=>number.test(x) && Number.isFinite(+x)),
          'invalid vertex')
        part.vertices.push(values.map(Number))
        total++
      } else if (type==='f') {
        requireValid(part && values.length>=3 && values.every(x=>/^[1-9]\d*$/.test(x)),'invalid face')
        const local = values.map(x=>Number(x)-part.first)
        requireValid(local.every(i=>i>=0 && i<part.vertices.length),'index outside object')
        part.faces.push(local)
      } else throw new Error('unsupported record')
    }
    return parts
  }

  // The keystone and both end supports are identifiable even when exploded.
  // Derive axes from landmarks, not the header. Use norm-based dimensions so
  // rotating the entire model is distinguishable from rescaling its coordinates.
  function inspect(source,{span,count,up='Z'}) {
    requireValid(up==='Y' || up==='Z','expected Y or Z up')
    requireValid(Number.isFinite(span) && span>0 && Number.isInteger(count) &&
      count>=7 && count<=23 && count%2===1,'expected span and odd block count')
    const parts = read(source)
    const widths = new Map()
    for (let i=1;i<=count;i++) {
      widths.set(i===(count+1)/2 ? 'keystone' : 'stone_'+String(i).padStart(2,'0'),0.26)
    }
    for (const side of ['left','right']) {
      widths.set(side+'_base',0.332)
      widths.set(side+'_pier',0.284)
      widths.set(side+'_seat',0.308)
    }
    requireValid(parts.size===widths.size && [...widths.keys()].every(id=>parts.has(id)),'unexpected parts')
    for (const {id,vertices} of parts.values()) {
      requireValid(vertices.length===8 || (id.endsWith('_seat') && vertices.length===10),'vertex count')
    }
    const key = parts.get('keystone')
    const left = parts.get('left_base'), right = parts.get('right_base')
    const l = mean(left.vertices), r = mean(right.vertices)
    const x = unit(sub(r,l)), z = unit(sub(mean(key.vertices),mean([l,r])))
    const y = unit(sub(key.vertices[4],key.vertices[0]))
    const axes = {x,y,z}
    const depth = norm(sub(key.vertices[4],key.vertices[0]))
    const declaration = source.split(/\r?\n/,1)[0].trim()
    const unitsDeclared = /\|\s*metres\s*,/.test(declaration)
    // Match both the label and the actual geometry to an explicit target.
    // axes.x/y/z describe the original span, depth and height in file space.
    const upDeclared = /,\s*([YZ]) up$/.exec(declaration)?.[1]===up
    const expectedUp = up==='Y' ? [0,1,0] : [0,0,1]
    const expectedDepth = up==='Y' ? [0,0,-1] : [0,1,0]
    let axisError = Math.max(norm(sub(x,[1,0,0])),norm(sub(z,expectedUp)))
    let lengthError = 0
    const length = (delta,ratio) => {
      lengthError = Math.max(lengthError,Math.abs(norm(delta)-ratio*span))
    }
    for (const base of [left,right]) {
      length(sub(base.vertices[1],base.vertices[0]),.199)
      length(sub(base.vertices[2],base.vertices[1]),.035)
    }
    const counts = {parts:parts.size,vertices:0,faces:0,edges:0}
    const defects = {inward:[],degenerate:[],zeroArea:[],warped:[],openEdges:0,coDirected:0,unused:0}
    let frontNormal
    for (const {id,vertices,faces} of parts.values()) {
      const center = mean(vertices), n = vertices.length/2
      counts.vertices+=vertices.length
      counts.faces+=faces.length
      for (let i=0;i<n;i++) {
        const delta = sub(vertices[i+n],vertices[i])
        length(delta,widths.get(id))
        axisError = Math.max(axisError,norm(sub(unit(delta),expectedDepth)))
      }
      const size = Math.max(...vertices.map(v=>norm(sub(v,center))))
      const eps = size*1e-9, areaEps = size*size*1e-12
      const edges = new Map(), used = new Set()
      faces.forEach((indices,k)=>{
        const tag = id+'#'+(k+1)
        const points = indices.map(i=>vertices[i])
        const middle = mean(points)
        let normal = [0,0,0], collapsed = new Set(indices).size!==indices.length
        for (let j=0;j<indices.length;j++) {
          const next = (j+1)%indices.length
          const a = indices[j], b = indices[next]
          used.add(a)
          const edge = Math.min(a,b)+'/'+Math.max(a,b)
          if (!edges.has(edge)) edges.set(edge,[])
          edges.get(edge).push(a<b ? 1 : -1)
          const p = points[j], q = points[next], prev = points[(j+points.length-1)%points.length]
          const u = sub(q,p), v = sub(prev,p)
          // Include zero-length edges and collinear corners on nonzero-area faces.
          if (norm(u)<=eps || norm(cross(u,v))<=areaEps) collapsed=true
          normal = add(normal,cross(sub(p,middle),sub(q,middle)))
        }
        if (norm(normal)/2<=areaEps) {
          defects.zeroArea.push(tag)
          collapsed=true
        }
        if (collapsed) {
          defects.degenerate.push(tag)
          return
        }
        const outward = unit(normal)
        if (id==='keystone' && k===0) frontNormal=outward
        if (points.some(p=>Math.abs(dot(outward,sub(p,middle)))>eps)) defects.warped.push(tag)
        // These classroom components are convex. A valid front points away from the interior.
        if (dot(outward,sub(middle,center))<=eps) defects.inward.push(tag)
      })
      counts.edges+=edges.size
      defects.unused+=vertices.length-used.size
      for (const uses of edges.values()) {
        if (uses.length!==2) defects.openEdges++
        else if (uses[0]===uses[1]) defects.coDirected++
      }
    }
    const checks = {
      axis:upDeclared && axisError<=1e-9,
      units:unitsDeclared && lengthError<=span*1e-9,
      winding:!defects.inward.length && !defects.coDirected,
      degenerate:!defects.degenerate.length && !defects.warped.length,
      closed:!defects.openEdges && !defects.unused
    }
    return {ok:Object.values(checks).every(Boolean),checks,counts,defects,axes,axisError,
      depth,expectedDepth:.26*span,lengthError,upDeclared,unitsDeclared,key,frontNormal}
  }

  // Mutate only a fresh copy of the exported text. Header, index base and
  // original model remain intact. None of these variants reaches the downloader.
  function inject(source,mode) {
    if (mode==='clean') return source
    requireValid(['axis','units','winding','degenerate'].includes(mode),'unknown sample')
    let key=false, vertex=0, face=0
    return source.split('\n').map(line=>{
      if (line.startsWith('o ')) key=line.trim()==='o keystone'
      if (line.startsWith('v ')) {
        const [x,y,z] = line.slice(2).trim().split(/\s+/).map(Number)
        if (mode==='axis') return 'v '+[x,z,-y].join(' ')
        if (mode==='units') return 'v '+[x,y,z].map(n=>n*1000).join(' ')
        if (key && mode==='degenerate' && [0,1,4,5].includes(vertex++)) return 'v '+[0,y,z].join(' ')
      }
      if (key && mode==='winding' && line.startsWith('f ') && face++===0) {
        return 'f '+line.slice(2).trim().split(/\s+/).reverse().join(' ')
      }
      return line
    }).join('\n')
  }

  // A normalized axonometric sketch of the decoded keystone. Choose visible
  // sides by their geometric position so even a reversed face can be inspected.
  function plot({key,depth,expectedDepth,defects,frontNormal},{blind=false}={}) {
    const vertices = key.vertices, center = mean(vertices)
    const eye = unit([.86,-1,.60]), right = unit([1,.86,0]), down = cross(right,eye)
    const uv = v => [dot(v,right),dot(v,down)]
    const points = vertices.map(v=>uv(sub(v,center)))
    const range = i => {
      const values = points.map(p=>p[i])
      const lo = Math.min(...values), hi = Math.max(...values)
      return {mid:(lo+hi)/2,width:hi-lo}
    }
    const x = range(0), y = range(1)
    const s = Math.min(206/x.width,142/y.width)
    const projected = points.map(([u,v])=>[176+(u-x.mid)*s,104+(v-y.mid)*s])
    const pair = p=>p.map(n=>n.toFixed(2)).join(',')
    const poly = ids=>ids.map(i=>pair(projected[i])).join(' ')
    const ink='#234a47', red='#a5311d', gold='#c16a36'
    let art = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 222" stroke-linejoin="round" stroke-linecap="round" font-family="Arial, sans-serif">'
    for (const face of key.faces) {
      art+='<polygon points="'+poly(face)+'" stroke="#899c96" stroke-dasharray="3 4" fill="none"/>'
    }
    key.faces.forEach((face,i)=>{
      const pts=face.map(j=>vertices[j]), a=mean(pts)
      let normal=[0,0,0]
      for (let j=0;j<pts.length;j++) {
        normal=add(normal,cross(sub(pts[j],a),sub(pts[(j+1)%pts.length],a)))
      }
      if (dot(normal,sub(a,center))*dot(normal,eye)<=0) return
      const wrong=!blind && defects.inward.includes('keystone#'+(i+1))
      const fill=wrong?'#ffa58a':i===0?'#ef985f':Math.abs(unit(normal)[2])>.7?'#ffe0b6':'#c48b5a'
      art+='<polygon points="'+poly(face)+'" stroke="'+(wrong?red:'#69472f')+'" stroke-width="1.6" fill="'+fill+'"/>'
    })
    function arrow(from,delta,color,width) {
      const to=add(from,delta), [u,v]=unit(delta), k=width*2.4
      const barb=sign=>pair(add(to,[(-u+sign*v*.55)*k,(-v-sign*u*.55)*k]))
      return '<path d="M'+pair(from)+' L'+pair(to)+' M'+barb(-1)+' L'+pair(to)+' L'+barb(1)+'" fill="none" stroke="'+color+'" stroke-width="'+width+'"/>'
    }
    if (frontNormal) {
      const origin=mean(key.faces[0].map(i=>projected[i])).slice(0,2)
      const clr=!blind && defects.inward.length?red:ink
      art+=arrow(origin,mul(uv(frontNormal),39),clr,3)
      art+='<circle cx="'+origin[0]+'" cy="'+origin[1]+'" r="3.8" fill="'+clr+'"/>'
    }
    if (!blind && defects.zeroArea.includes('keystone#3')) {
      art+='<polyline points="'+poly([0,4])+'" stroke="'+red+'" stroke-width="4"/>'
      for (const i of [0,4]) art+='<circle cx="'+projected[i][0]+'" cy="'+projected[i][1]+'" r="5" stroke="'+red+'" stroke-width="2.5" fill="#fff"/>'
    }
    for (const [i,v] of [[1,0,0],[0,1,0],[0,0,1]].entries()) {
      const base=[30,160], vector=unit(uv(v)), label=add(base,mul(vector,31))
      const clr=[gold,ink,'#4679a4'][i]
      art+=arrow(base,mul(vector,20),clr,1.7)
      art+='<text text-anchor="middle" x="'+label[0]+'" y="'+(label[1]+4)+'" fill="'+clr+'" font-size="12" font-weight="bold">'+'XYZ'[i]+'</text>'
    }
    // Before a guess, leave only the geometry, orientation and measured normal.
    if (blind) return art+'</svg>'
    const ratio = depth/expectedDepth
    return art+'<text x="165" y="212" text-anchor="middle" font-weight="bold" font-size="14" fill="'+(Math.abs(ratio-1)>1e-8?red:ink)+'">'+Number(depth.toFixed(4))+' m   /   '+Number(ratio.toFixed(4))+'×</text></svg>'
  }

  const api = {inspect,inject,plot}
  if (typeof module!=='undefined' && module.exports) module.exports=api
  else root.ArchMesh=api
})(globalThis)

// Pipe an exported OBJ into the independent checker. Never echo input records.
if (typeof module!=='undefined' && require.main===module) {
  const [span,count] = process.argv.slice(2,4).map(Number)
  const up = process.argv[4] ?? 'Z'
  if (!span || !count || process.argv.length>5 || require('node:tty').isatty(0)) {
    console.error('Usage: node mesh-check.js SPAN_M BLOCK_COUNT [Z|Y] < sample.obj')
    process.exitCode=2
  } else {
    try {
      const {key,frontNormal,...report} = module.exports.inspect(require('node:fs').readFileSync(0,'utf8'),{span,count,up})
      console.log(JSON.stringify(report,null,2))
      if (!report.ok) process.exitCode=1
    } catch (error) {
      console.error('Invalid Arch Studio OBJ: '+error.message)
      process.exitCode=2
    }
  }
}
