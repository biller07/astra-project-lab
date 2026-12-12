// Render both ends of the same 4.8 second interaction, without a browser.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {build} = require('./geometry.js')
const {render} = require('./view.js')

function comparison() {
  const pane = (explode,x,heading,color) => {
    const scene = render(build({explode}),{yaw:30,pitch:20,dims:true})
      .replace('width="1600" height="896"','y="38" width="650" height="364"')
    return `<g transform="translate(${x},72)">
      <rect width="650" height="405" fill="#faf9f4" rx="14"/>
      <circle cx="30" cy="27" r="5" fill="${color}"/>
      <text x="44" y="34" font-size="19" font-weight="600">${heading}</text>
      ${scene}
    </g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1368" height="526" viewBox="0 0 1368 526" font-family="Arial, sans-serif" fill="#183b39">
    <title>Arch Studio · 分解与合拢，共 13 块拱石和 6 件桥台构件。</title>
    <rect width="1368" height="526" fill="#e8ede7"/>
    <text x="26" y="46" font-weight="700" font-size="25">ARCH STUDIO   /   Circular arch</text>
    <text x="1342" y="46" text-anchor="end" font-size="17">Span 12 m    ·    Rise 4 m    ·    13 arch blocks</text>
    ${pane(1,24,'01    Exploded   /   100%','#d46436')}
    ${pane(0,694,'02    Assembled   /   0%','#276660')}
    <text x="26" y="508" font-size="16">The orange keystone seats last. Dashed arc = ideal inner curve.</text>
    <text x="1342" y="508" text-anchor="end" font-size="16">Illustration only   /   No structural analysis</text>
  </svg>\n`
}
if (require.main === module) {
  fs.writeFileSync(path.join(__dirname,'assembly.svg'), comparison())
  console.log('Wrote assembly.svg')
}
module.exports = comparison
