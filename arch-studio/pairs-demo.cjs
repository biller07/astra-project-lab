'use strict'
// Reuse the live lesson and a single front projection for all four panels.
const {state,act,draw}=require('./pairs.js')
function diagram(){
  const panels=[]
  let s=state({span:12,rise:4,count:13})
  const titles=new Map([[0,'从桥座开始'],[3,'左右各放三块'],[6,'只剩正中空位'],[7,'放入拱顶石']])
  for(const [k,title] of titles){
    while(s.step<k)s=act(s,s.remaining===1?'key':'pair')
    const index=panels.length
    const svg=draw(s).replace('<svg ','<svg x="8" y="50" width="512" height="226" ')
    panels.push(`<g transform="translate(${24+(index%2)*544} ${80+Math.floor(index/2)*326})">
      <rect width="528" height="310" rx="16" fill="#faf9f4" stroke="#cfd8d1"/>
      <text x="22" y="36" font-size="22" font-weight="600">${index+1}　${title}</text>
      <text x="506" y="36" text-anchor="end" font-size="20" fill="#a03816">剩 ${s.remaining} 块</text>
      ${svg}
      <text x="22" y="290" font-size="18">已放 ${s.count-s.remaining} / ${s.count} 块</text>
      <text x="506" y="290" text-anchor="end" font-size="18">内缘缺口 ${s.gap.toFixed(3)} m</text>
    </g>`)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="744" viewBox="0 0 1120 744" fill="#193d39" font-family="system-ui, sans-serif">
    <title>逐对放入拱石，最后放入拱顶石。仅作几何示意。</title>
    <style>.latest path:last-child{stroke:#185c54;stroke-width:3.4}</style>
    <rect width="1120" height="744" fill="#ecf0ea"/>
    <text x="26" y="51" font-size="26" font-weight="700">斗拱之外　/　逐对装配</text>
    <text x="1094" y="51" font-size="18" text-anchor="end">跨径 12 m　·　拱高 4 m　·　13 块　·　几何示意</text>
    ${panels.join('\n    ')}
  </svg>\n`
}
if(require.main===module){
  require('node:fs').writeFileSync(require('node:path').join(__dirname,'pairs.svg'),diagram())
}
module.exports=diagram
