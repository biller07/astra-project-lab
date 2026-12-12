'use strict'
const assert = require('node:assert/strict')
const {build,toOBJ} = require('./geometry.js')
const {sample,capture,verify,replay,tolerance} = require('./precision.cjs')

const maxima = Object.fromEntries(Object.keys(tolerance).map(k=>[k,0]))
let runs=0, vertices=0, corners=0
function check(input) {
  const result = replay(input)
  runs++
  vertices+=result.vertices
  corners+=result.corners
  for (const k of Object.keys(maxima)) {
    assert(Number.isFinite(result.max[k]) && result.max[k]<=tolerance[k])
    maxima[k] = Math.max(maxima[k],result.max[k])
  }
}
// All 101 slider positions, including both sides of the keystone transition.
for (let i=0;i<=100;i++) check({...sample,explode:i/100})
for (const shape of [{span:6,rise:3,count:7},{span:18,rise:1.5,count:23},{span:9.5,rise:4.7,count:17}]) {
  for (const [yaw,pitch] of [[0,0],[90,0],[0,90],[-121,32],[65,71]]) {
    for (const explode of [.01,.10,.19,.20,.21,.45,.75,.99]) check({...shape,yaw,pitch,explode})
  }
}

const actual = capture(), obj = toOBJ(actual.frame.model)
const expected = verify({...actual,obj})
assert.equal(expected.vertices,156)
assert.equal(expected.parts,19)
assert.equal(expected.faces,58)
assert.equal(expected.corners,234)
assert.equal(expected.max.worldM,0)
assert(expected.max.svgAxis>0)
const different = toOBJ(build({...sample,explode:.46}))
const crossReference = obj.replace(/^f \d+ /m,'f 9 ')
const wrongVertex = obj.replace(/^v (\S+)/m,(_,v)=>'v '+(+v+1e-5))
const wrongFace = obj.replace(/^f (\d+) (\d+) /m,'f $2 $1 ')
const wrongSVG = actual.svg.replace(/(<g data-part="[^"]+"><path d="M)([\d.]+)/,(_,p,x)=>p+(+x+.03))
const defects = [
  [{obj:different},/world error/],
  [{obj:wrongVertex},/world error/],
  [{obj:crossReference},/invalid local index/],
  [{obj:wrongFace},/face topology/],
  [{obj:obj.replace(/^v \S+/m,'v NaN')},/invalid vertex/],
  [{obj:obj.replace('o stone_02','o stone_01')},/repeated object/],
  [{obj:obj.replace(/\nf [^\n]+\n$/,'\n')},/face count/],
  [{svg:wrongSVG},/SVG axis error/],
  [{svg:actual.svg.replace(/<g data-part="[^"]+">.*?<\/g>/,'')},/missing SVG face/],
  [{yaw:29},/projected error/],
  [{explode:.46},/offset error/]
]
for (const [change,message] of defects) assert.throws(()=>verify({...actual,obj,...change}),message)
// Depth is invisible in a 2D path. A stale pre-culling depth must still fail.
actual.frame.projected.get('keystone')[0][2] += .01
assert.throws(()=>verify({...actual,obj}),/projected error/)
console.log('Precision OK — '+runs+' poses, '+vertices+' vertices, '+corners+' face corners, '+(defects.length+1)+' rejected mutations')
console.log(JSON.stringify({maxima,tolerance}))
