'use strict'
// Replay one pose. OBJ parsing, rigid offsets, camera rotation and SVG path
// checks are separate from the writer and renderer being exercised.
const assert = require('node:assert/strict')
const {build, toOBJ} = require('./geometry.js')
const {render} = require('./view.js')
const sample = {span:12, rise:4, count:13, explode:0.45, yaw:30, pitch:20}
const tolerance = {worldM:1e-9, offsetM:1e-9, projected:1e-9, svgAxis:0.0050001}

// Arch Studio's OBJ subset: named objects, XYZ vertices and positive global indices.
function parseOBJ(text) {
  const parts = new Map()
  let current, total = 0
  for (const line of text.split(/\r?\n/)) {
    const clean = line.split('#')[0].trim()
    if (!clean) continue
    const [type,...args] = clean.split(/\s+/)
    if (type==='o') {
      assert(args.length===1 && /^[\w-]+$/.test(args[0]) && !parts.has(args[0]),'invalid or repeated object')
      current = {start:total+1, vertices:[], faces:[]}
      parts.set(args[0],current)
    } else if (type==='v') {
      assert(current && args.length===3 && args.every(s => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) &&
        Number.isFinite(+s)),'invalid vertex')
      current.vertices.push(args.map(Number))
      total++
    } else if (type==='f') {
      assert(current && args.length>=3 && args.every(s=>/^[1-9]\d*$/.test(s)),'invalid face')
      const indices = args.map(i=> Number(i)-current.start)
      assert(indices.every(i=>i>=0 && i<current.vertices.length) &&
        new Set(indices).size===indices.length,'invalid local index')
      current.faces.push(indices)
    } else throw Error('unsupported OBJ record')
  }
  assert(parts.size>0,'empty OBJ')
  for (const part of parts.values()) {
    assert(part.faces.length && new Set(part.faces.flat()).size===part.vertices.length,'incomplete OBJ')
  }
  return parts
}

// Start from the closed profiles. Independently reconstruct each translation
// and rotate with two successive planar rotations (yaw, then pitch).
function reference({span,rise,count,yaw,pitch}) {
  const rest = build({span,rise,count,explode:0})
  const a = yaw*Math.PI/180, b = pitch*Math.PI/180
  function rotate([x,y,z]) {
    const u = x*Math.cos(a)+y*Math.sin(a), near = x*Math.sin(a)-y*Math.cos(a)
    return [u, near*Math.sin(b)-z*Math.cos(b), near*Math.cos(b)+z*Math.sin(b)]
  }
  function pose(t) {
    const k = 0.17*Math.max(0,(100*t-20)/80)
    return new Map(rest.parts.map(part => {
      const mean = i => part.vertices.reduce((sum,v)=>sum+v[i],0)/part.vertices.length
      const dx = mean(0)*k
      const dz = (mean(2)+0.1325*span)*k + (part.kind==='key' ? 0.09*span*Math.min(5*t,1) : 0)
      return [part.id,part.vertices.map(([x,y,z]) => [x+dx,y,z+dz])]
    }))
  }
  const ends = [0,1].flatMap(t=>[...pose(t).values()].flat().map(rotate))
  const extent = i => {
    const values = ends.map(v=>v[i]), lo = Math.min(...values), hi = Math.max(...values)
    return {size:hi-lo,center:(lo+hi)/2}
  }
  const x = extent(0), y = extent(1)
  const s = Math.min(918/x.size,475/y.size)
  function project(v) {
    const [u,w,d] = rotate(v)
    return [500+s*(u-x.center),263+s*(w-y.center),s*d]
  }
  return {pose,project}
}

const distance = (v,w) => Math.hypot(...v.map((n,i)=>n-w[i]))
function front([a,b,c]) {
  return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]) < -1e-6
}
function verify({obj,svg,frame,...params}) {
  const decoded = parseOBJ(obj)
  const ref = reference(params), expected = ref.pose(params.explode)
  assert.equal(decoded.size,expected.size,'object count')
  assert.equal(frame.model.parts.length,decoded.size,'scene object count')
  assert.equal(frame.projected.size,decoded.size,'projected object count')
  const max = {worldM:0, offsetM:0, projected:0, svgAxis:0}
  let vertices = 0, faces = 0, corners = 0
  const visible = new Map()
  for (const part of frame.model.parts) {
    const orig = expected.get(part.id), mesh = decoded.get(part.id)
    const screen = frame.projected.get(part.id)
    assert(mesh && orig && screen,'missing part '+part.id)
    for (const v of [mesh.vertices,screen,part.vertices]) assert.equal(v.length,orig.length,'vertex count')
    assert.equal(mesh.faces.length,part.faces.length,'face count')
    const projected = mesh.vertices.map((point,i)=>{
      vertices++
      max.worldM = Math.max(max.worldM,distance(point,part.vertices[i]))
      max.offsetM = Math.max(max.offsetM,distance(point,orig[i]))
      const p = ref.project(point)
      max.projected = Math.max(max.projected,distance(p,screen[i]))
      return p
    })
    const polygons = []
    mesh.faces.forEach((face,i)=>{
      assert.deepEqual(face,Array.from(part.faces[i]),'face topology '+part.id)
      const pts = face.map(j=>projected[j])
      if (front(pts)) polygons.push(pts)
    })
    visible.set(part.id,polygons)
  }
  assert(max.worldM<=tolerance.worldM,'world error '+max.worldM+' m')
  assert(max.offsetM<=tolerance.offsetM,'offset error '+max.offsetM+' m')
  assert(max.projected<=tolerance.projected,'projected error '+max.projected)

  // Read filled faces from the actual SVG. Ignore the duplicate outline paths,
  // decorative ground shadows, dimension marks and the dashed reference arc.
  for (const [,id,d] of svg.matchAll(/<g data-part="([^"]+)"><path d="M([^"]+)Z" fill="rgb\(/g)) {
    const pts = d.split('L').map(pair=>pair.split(',').map(Number))
    assert(pts.every(p=>p.length===2 && p.every(Number.isFinite)),'invalid SVG coordinates')
    const pending = visible.get(id)
    assert(pending && pending.length,'unexpected SVG face '+id)
    const errors = pending.map(poly=>poly.length!==pts.length ? Infinity :
      Math.max(...pts.flatMap((p,i)=>p.map((x,j)=>Math.abs(x-poly[i][j])))))
    const best = Math.min(...errors)
    assert(best<=tolerance.svgAxis,'SVG axis error '+best+' for '+id)
    max.svgAxis = Math.max(max.svgAxis,best)
    pending.splice(errors.indexOf(best),1)
    faces++
    corners+=pts.length
  }
  assert(faces && [...visible.values()].every(list=>!list.length),'missing SVG face')
  return {parts:decoded.size,vertices,faces,corners,max,tolerance}
}

function capture(params=sample) {
  const model = build(params)
  let frame
  const svg = render(model,{...params,onFrame:f=>{frame=f}})
  return {...params,frame,svg}
}
function replay(params=sample,obj) {
  const scene = capture(params)
  return verify({...scene,obj:obj ?? toOBJ(scene.frame.model)})
}
module.exports = {sample,tolerance,parseOBJ,verify,capture,replay}
if (require.main===module) {
  const flag = process.argv[2]
  if (flag==='--sample-obj') process.stdout.write(toOBJ(build(sample)))
  else {
    assert(!flag || flag==='--stdin','usage: node precision.cjs [--sample-obj|--stdin]')
    const obj = flag ? require('node:fs').readFileSync(0,'utf8') : undefined
    console.log(JSON.stringify({input:sample,...replay(sample,obj)},null,2))
  }
}
