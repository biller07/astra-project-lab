// Default camera stays fixed from the exploded model to the seated keystone.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {build} = require('./geometry.js')
const {render} = require('./view.js')
const {sample,replay} = require('./precision.cjs')

function comparison() {
  const checked = replay(sample)
  const pane = (explode,x,heading,highlight=false) => {
    const scene = render(build({...sample,explode}),sample)
      .replace('width="1600" height="896"','y="50" width="464" height="260"')
    return `<g transform="translate(${x},86)">
      <rect width="464" height="323" rx="14" fill="#faf9f4" stroke="${highlight?'#c76c3d':'#d9e1da'}" stroke-width="${highlight?2:1}"/>
      <circle cx="26" cy="30" r="5" fill="${highlight?'#d46436':'#276660'}"/>
      <text x="40" y="36" font-size="19" font-weight="600">${heading}</text>
      <text x="442" y="37" text-anchor="end" fill="${highlight?'#a74522':'#2c615e'}" font-size="24" font-weight="600">${100*explode}%</text>
      ${scene}
    </g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1470" height="484" viewBox="0 0 1470 484" font-family="Arial, sans-serif" fill="#183b39">
    <title>Arch Studio · 分解、45% 中间姿态与合拢。</title>
    <rect width="1470" height="484" fill="#e8ede7"/>
    <text x="26" y="53" font-weight="700" font-size="27">ARCH STUDIO   /   Assembly replay</text>
    <text x="1446" y="53" text-anchor="end" font-size="18">Span 12 m    ·    Rise 4 m    ·    13 arch blocks    ·    Yaw 30°    ·    Pitch 20°</text>
    ${pane(1,24,'01    Exploded')}
    ${pane(sample.explode,503,'02    OBJ checkpoint',true)}
    ${pane(0,982,'03    Assembled')}
    <text x="26" y="453" font-size="17">45% check    /    ${checked.parts} parts    ·    ${checked.vertices} vertices    ·    ${checked.faces} projected faces    ·    Max OBJ error ${checked.max.worldM} m</text>
    <text x="1446" y="453" text-anchor="end" font-size="16">Illustration only   /   No structural analysis</text>
  </svg>\n`
}
if (require.main === module) {
  fs.writeFileSync(path.join(__dirname,'assembly.svg'), comparison())
  console.log('Wrote assembly.svg')
}
module.exports = comparison
