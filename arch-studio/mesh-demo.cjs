'use strict'
// Static companion to the interactive dialog. All five columns use the same export.
const {build,toOBJ} = require('./geometry.js')
const {inspect,inject,plot} = require('./mesh-check.js')
const sample = {span:12,rise:4,count:13,explode:.45}
function demo() {
  const source=toOBJ(build(sample))
  const cases=['clean','axis','units','winding','degenerate']
  const labels=['Original','Rotate to Y up','Scale ×1000','Reverse face 1','Collapse base']
  const cards=cases.map((mode,i)=>{
    const data=inspect(inject(source,mode),sample)
    const {counts,axes,depth,defects}=data
    const detail=[
      counts.faces+' faces · '+counts.edges+' edges',
      'Up = '+(axes.z[1]>.999?'+Y':'+Z')+' · expected +Z',
      depth+' m · expected '+data.expectedDepth+' m',
      defects.inward.length+' inward · '+defects.coDirected+' edge conflicts',
      defects.degenerate.length+' degenerate · '+defects.zeroArea.length+' zero area'
    ][i]
    const scene=plot(data).replace('<svg ','<svg x="0" y="43" width="284" height="191" ')
    return `<g transform="translate(${22+i*296},77)">
      <rect width="284" height="280" rx="14" fill="#faf9f4"/>
      <circle cx="24" cy="27" r="5" fill="${data.ok?'#216859':'#b54523'}"/>
      <text x="40" y="33" font-size="18" font-weight="bold">${labels[i]}</text>
      ${scene}
      <text x="142" y="261" text-anchor="middle" font-size="15" fill="${data.ok?'#216859':'#98361b'}">${detail}</text>
    </g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1512 414" width="1512" height="414" font-family="Arial, sans-serif" fill="#183b39">
    <title>Arch Studio · 45% 姿态的原始拱顶石与四种 OBJ 网格错误</title>
    <rect width="1512" height="414" fill="#e8ede7"/>
    <text x="26" y="49" font-size="26" font-weight="bold">ARCH STUDIO   /   OBJ checks</text>
    <text x="1486" y="49" text-anchor="end" font-size="18">Span 12 m    ·    Rise 4 m    ·    13 arch blocks    ·    45% exploded</text>
    ${cards.join('\n')}
    <text x="26" y="391" font-size="16">Keystones fit to frame. Arrows show face normals. The red line marks a collapsed face.</text>
    <text x="1486" y="391" font-size="16" text-anchor="end">Geometry illustration only</text>
  </svg>\n`
}
if(require.main===module) {
  require('node:fs').writeFileSync(require('node:path').join(__dirname,'mesh-cases.svg'),demo())
  console.log('Wrote mesh-cases.svg')
}
module.exports=demo
