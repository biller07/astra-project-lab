// Playback graphics consume validated TraceRoute.parse results only.
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.RouteGraphic = api
})(globalThis, function () {
  'use strict'
  const names = {bfs:'BFS',dijkstra:'Dijkstra',astar:'A*'}
  const modes = ['uniform','weighted']
  const colors = {uniform:'#b7a7ff',weighted:'#5de3bf'}
  const x = id => 12 + id%23*24
  const y = id => 12 + Math.floor(id/23)*24
  const limit = (data,kind) => Math.max(...modes.map(mode=>data.runs[mode][kind].visited.length))

  function summary(run,round) {
    const total = run.visited.length
    const finished = round >= total
    const found = finished && run.cost !== null
    return {
      visited:Math.min(round,total),
      cost:found ? run.cost : null,
      steps:found ? run.path.length-1 : null,
      state:finished ? (found?'已到达':'不可达') : round ? '搜索中':'待开始'
    }
  }
  // In replay-v1 only the reached goal is visited without inspecting its neighbors.
  function expanded(state) {
    return state.visited - Number(state.cost !== null)
  }
  function caption(state) {
    return state.cost === null ? state.state+' · 已访问 '+state.visited+' 个节点' :
      '代价 '+state.cost+' 点 · 访问 '+state.visited+' 个节点 · '+state.steps+' 步'
  }
  // Opacity stays at one in static viewers. Both sides share one round scale.
  function reveal(step,limit) {
    const t = ((.25 + 5.75*step/limit)/8).toFixed(6)
    return '<animate attributeName="opacity" values="0;1;1" keyTimes="0;'+t+';1" calcMode="discrete" repeatCount="indefinite" dur="8s"/>'
  }
  function gridGraphic(data,kind,mode,animated=false) {
    const {grid}=data, run=data.runs[mode][kind]
    const color=colors[mode], max=limit(data,kind)
    const parts=[]
    function layer(step,contents) {
      const opening=animated ? '<g>'+reveal(step,max) : '<g data-at="'+step+'">'
      parts.push(opening+contents+'</g>')
    }
    function tile(id,fill) {
      return '<rect x="'+(x(id)-11)+'" y="'+(y(id)-11)+'" width="22" height="22" rx="4" fill="'+fill+'"/>'
    }
    grid.cells.forEach((v,i)=>{
      parts.push(tile(i,v===0?'#69738a':'#252b3e'))
      if (!v) parts.push('<path d="M'+(x(i)-5)+' '+(y(i)+5)+'l10-10" stroke="#abb4c8" stroke-width="2"/>')
    })
    run.visited.forEach((id,index)=>layer(index+1,tile(id,mode==='uniform'?'#635c96':'#216e66')))
    if (run.path.length) {
      const line = run.path.map(id=>x(id)+','+y(id)).join(' ')
      layer(run.visited.length,'<polyline points="'+line+'" fill="none" stroke="'+color+'" stroke-width="7" stroke-linejoin="round"/>')
    }
    grid.cells.forEach((v,id)=>{
      if (v===5) parts.push('<path d="M'+x(id)+' '+(y(id)-6)+'l6 6-6 6-6-6z" fill="#ffd083" stroke="#503e27" stroke-width=".8"/>')
    })
    for (const [id,mark] of [[grid.start,'S'],[grid.goal,'G']]) {
      parts.push(tile(id,'#f2f5ff'),'<text text-anchor="middle" font-size="16" font-weight="750" fill="#17192a" x="'+x(id)+'" y="'+(y(id)+6)+'">'+mark+'</text>')
    }
    return parts.join('')
  }
  function renderSVG(data,kind) {
    if (!Object.hasOwn(names,kind)) throw new Error('未知算法')
    const max=limit(data,kind)
    const label=(x,y,text,size,color='#f3f6fe')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" font-weight="600">'+text+'</text>'
    const parts=[
      '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" font-family="system-ui,sans-serif" xml:lang="zh-CN">',
      '<title>Route Race · '+names[kind]+' 同图对照</title>',
      '<rect width="1280" height="720" fill="#141723"/>',
      label(56,62,'Trace Studio   /   Route Race',26),
      label(910,62,names[kind]+'   ·   同图两种计费规则',22,'#c8cde1')
    ]
    modes.forEach((mode,i)=>{
      const run=data.runs[mode][kind]
      const left=56+i*616
      parts.push(label(left,125,i?'加权   ·   沙地 5 点':'等权   ·   沙地 1 点',23,colors[mode]),
        '<g transform="translate('+left+' 153)">',gridGraphic(data,kind,mode,true),'</g>',
        '<g>',reveal(run.visited.length,max),label(left,563,caption(summary(run,max)),22),'</g>')
    })
    parts.push('<path d="M56 601H1224" stroke="#34394c"/>',
      label(56,647,'一张合成网格  ·  两种模式各一次搜索  ·  每轮最多访问一个新节点',19,'#bcc2da'),
      label(56,686,'黄色菱形为沙地，灰格为障碍。动画节奏仅供观察。',17,'#a3abc5'),'</svg>')
    return parts.join('')
  }
  return {names,modes,colors,limit,summary,expanded,caption,gridGraphic,renderSVG}
})
