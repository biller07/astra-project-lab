'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const {build,toOBJ} = require('./geometry.js')
const {inspect,inject,plot} = require('./mesh-check.js')
const {sample,verify,capture} = require('./precision.cjs')

function verdict(obj,params,expected=[]) {
  const result = inspect(obj,{span:params.span,count:params.count})
  assert.deepEqual(Object.keys(result.checks).filter(k=>!result.checks[k]),expected)
  assert.equal(result.ok,expected.length===0)
  return result
}
const modes=['axis','units','winding','degenerate']
let checked=0,blind=0
function checkBlind(report) {
  const svg=plot(report,{blind:true})
  // The only text in a prompt drawing is its coordinate triad.
  assert.deepEqual([...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1]),['X','Y','Z'])
  assert.doesNotMatch(svg,/a5311d|ffa58a|<polyline|×|<title|<desc|aria-|data-|NaN|Infinity/)
  for(const [,x,y] of svg.matchAll(/([\d.-]+),([\d.-]+)/g)) {
    assert(+x>=0 && +x<=330 && +y>=0 && +y<=222,'diagram clipping')
  }
  blind++
}
for(const span of [6,9.5,12,18]) {
  for(const rise of [1.5,span/2-.1,span/2]) {
    for(let count=7;count<=23;count+=2) {
      for(const explode of [0,.10,.20,.45,1]) {
        const p={span,rise,count,explode}
        const mesh=build(p)
        const original=toOBJ(mesh)
        const yFile=toOBJ(mesh,{up:'Y',triangles:true})
        const zFile=toOBJ(mesh,{triangles:true})
        // Rotate back to the original basis. Names, face order and every
        // coordinate must round trip exactly, including the assembly offsets.
        const restored=yFile.replace('metres, Y up','metres, Z up')
          .replace(/^v (.+)$/gm,(_,s)=>{
            const [x,y,z]=s.split(' ').map(Number)
            return 'v '+[x,-z,y].join(' ')
          })
        assert.equal(restored,zFile)
        assert.equal(zFile.replace(/^f .+\n/gm,''),original.replace(/^f .+\n/gm,''))
        assert(zFile.split('\n').filter(l=>l.startsWith('f ')).every(l=>l.split(' ').length===4))
        const zReport=inspect(zFile,{span,count})
        assert(zReport.ok)
        assert.equal(zReport.counts.faces,2*zReport.counts.vertices-4*zReport.counts.parts)
        const yReport=inspect(yFile,{span,count,up:'Y'})
        assert(yReport.ok)
        assert(yReport.axes.z[1]>.999999 && yReport.axes.y[2]<-.999999)
        assert(yReport.frontNormal[2]>.999999)
        const report=verdict(original,p)
        checkBlind(report)
        assert.equal(report.counts.parts,count+6)
        assert.equal(report.counts.faces,(count+6)*6+(rise<span/2 ? 2 : 0))
        assert.equal(report.counts.vertices-report.counts.edges+report.counts.faces,2*report.counts.parts)
        for(const mode of modes) {
          const copy=inject(original,mode)
          assert.notEqual(copy,original)
          assert.equal(copy.split('\n')[0],original.split('\n')[0],'header unchanged')
          const r=verdict(copy,p,[mode])
          checkBlind(r)
          if(mode==='axis') assert(Math.abs(r.axes.z[1]-1)<1e-10)
          if(mode==='units') assert(Math.abs(r.depth/r.expectedDepth-1000)<1e-8)
          if(mode==='winding') {
            assert.deepEqual(r.defects.inward,['keystone#1'])
            assert.equal(r.defects.coDirected,4)
          }
          if(mode==='degenerate') {
            assert.equal(r.defects.degenerate.length,3)
            assert.deepEqual(r.defects.zeroArea,['keystone#3'])
          }
        }
        checked++
      }
    }
  }
}
const obj=toOBJ(build(sample))
const good=verdict(obj,sample)
assert.deepEqual(good.counts,{parts:19,vertices:156,faces:116,edges:234})
assert.equal(good.depth,3.12)
assert.equal(inject(obj,'clean'),obj)
verify({...capture(sample),obj})
for(const mode of ['clean',...modes]) {
  const svg=plot(inspect(inject(obj,mode),sample))
  assert.match(svg,/^<svg .*<\/svg>$/)
  assert.doesNotMatch(svg,/NaN|Infinity|<script|href=/)
}
// A cyclic shift keeps the same winding. Reversing every face preserves edge
// pairing, so the checker also has to use geometry to detect an inside-out shell.
verdict(obj.replace(/^f (\d+) (.*)$/gm,'f $2 $1').replaceAll('\n','\r\n'),sample)
const reversed=obj.replace(/^f (.+)$/gm,(_,s)=>'f '+s.split(' ').reverse().join(' '))
const insideOut=verdict(reversed,sample,['winding'])
assert.equal(insideOut.defects.inward.length,116)
assert.equal(insideOut.defects.coDirected,0)
const missing=verdict(obj.replace(/^f .+\n/m,''),sample,['closed'])
assert.equal(missing.defects.openEdges,4)
verdict(obj.replace('metres','millimetres'),sample,['units'])
verdict(obj.replace('Z up','Y up'),sample,['axis'])
verdict(obj,{...sample,span:13},['units'])
verdict(inject(inject(obj,'axis'),'units'),sample,['axis','units'])
assert.throws(()=>inspect(obj.replace(/^f \d+/m,'f 9'),sample),/outside object/)
assert.throws(()=>inspect(obj.replace(/^v \S+/m,'v NaN'),sample),/invalid vertex/)
assert.throws(()=>inspect(obj.replace('stone_01','stone_02'),sample),/invalid object/)
assert.throws(()=>inspect(obj.replace(/^f \d+/m,'f 0'),sample),/invalid face/)

// Separate process with no geometry or renderer imports. Report status is
// 0 for a pass, 1 for diagnosed faults, 2 for malformed or unsupported input.
function cli(input,code,...extra) {
  const result=spawnSync(process.execPath,[path.join(__dirname,'mesh-check.js'),'12','13',...extra],{input,encoding:'utf8'})
  assert.equal(result.status,code,result.stderr)
  if(code!==2) assert.equal(JSON.parse(result.stdout).ok,code===0)
}
cli(obj,0)
const yFile=toOBJ(build(sample),{up:'Y',triangles:true})
assert.throws(()=>toOBJ(build(sample),{up:'X'}),RangeError)
cli(yFile,0,'Y')
cli(yFile,1) // Default checker still expects Z.
cli(obj,1,'Y')
cli(obj.replace('Z up','Y up'),1,'Y') // Changing just the comment cannot rotate the mesh.
cli(inject(obj,'axis'),1,'Y') // Correct geometry, stale declaration.
cli(yFile,2,'X')
console.log('Triangle OBJ OK — '+checked+' Y/Z pairs, closed faces, inverse rotations, names, normals, CLI target and header checks')
cli(inject(obj,'winding'),1)
cli('v invalid',2)
assert(fs.readFileSync(path.join(__dirname,'mesh-cases.svg'),'utf8')===require('./mesh-demo.cjs')(),
  'Rebuild mesh-cases.svg with node mesh-demo.cjs')
console.log('Mesh OK — '+checked+' original exports, '+checked*modes.length+' isolated faults, cyclic and inside-out faces, CLI exit codes, diagram')

console.log('Blind diagrams OK — '+blind+' SVGs, XYZ only, no defect markers or verdicts')
