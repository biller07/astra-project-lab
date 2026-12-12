'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {build} = require('./geometry.js')
const {render} = require('./view.js')
const comparison = require('./comparison.cjs')

let checked = 0
for (const shape of [{span:6,rise:3,count:7},{span:18,rise:1.5,count:23},{}]) {
  for (const explode of [0,0.2,0.6,1]) {
    const model = build({...shape,explode})
    for (const yaw of [-180,-111,-90,-30,0,30,89,90,135,180]) {
      for (const pitch of [0,20,60,90]) {
        const svg = render(model,{yaw,pitch,file:true})
        assert.match(svg,/^<svg .*<\/svg>$/)
        assert.doesNotMatch(svg,/NaN|Infinity|undefined|<script|href=/)
        const polygons = [...svg.matchAll(/data-part="([^"]+)"><path d="M([^"]+)Z"/g)]
        const ids = polygons.map(m=>m[1])
        assert.deepEqual(new Set(ids),new Set(model.parts.map(p=>p.id)))
        for (const [, , path] of polygons) {
          for (const pair of path.split('L')) {
            const [x,y] = pair.split(',').map(Number)
            assert(x>0 && x<1000 && y>0 && y<560,'clipped geometry')
          }
        }
        // In side elevation the two plinths overlap exactly. The nearer is last.
        if (pitch===0 && Math.abs(yaw)===90) {
          assert.equal(ids.lastIndexOf('right_base') > ids.lastIndexOf('left_base'), yaw>0)
        }
        if (pitch===90) assert(!svg.includes('>h  '))
        if (!pitch && !yaw) assert(svg.includes('>h  ') && svg.includes('>L  '))
        checked++
      }
    }
  }
}
assert.throws(()=>render(build(),{yaw:NaN}),TypeError)
assert(!render(build(),{dims:false}).includes('<text'))
const actual = fs.readFileSync(require('node:path').join(__dirname,'assembly.svg'),'utf8')
assert(actual===comparison(), 'Stale assembly.svg. Regenerate with node comparison.cjs')
console.log('View OK — '+checked+' projections, side occlusion, labels and reproducible comparison')
