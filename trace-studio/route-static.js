// A poster is always a complete, independently verified single-map replay.
// Its public API deliberately accepts the original JSON text, never a DOM or a parsed object.
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./route.js'), require('./route-graphic.js'))
  } else root.RouteStatic = factory(root.TraceRoute, root.RouteGraphic)
})(globalThis, function(reader, graphic) {
  'use strict'
  const paper='#111624', panel='#1d263b', ink='#f4f7ff', soft='#bdc9e1'
  const sand='#ffc770', wall='#73819a'
  const accents=['#8ecaff','#67edc1','#ceafff']
  const fills=['#335779','#235c56','#544578']
  const x=id=>9+id%23*18, y=id=>9+Math.floor(id/23)*18
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  function label(px,py,s,size,color=ink,weight=600,align='start',id='') {
    return '<text'+(id?' id="'+id+'"':'')+' x="'+px+'" y="'+py+'" font-size="'+size+'" fill="'+color+
      '" font-weight="'+weight+'" text-anchor="'+align+'">'+escape(s)+'</text>'
  }
  const rect=(a,b,w,h,fill,r=0)=>'<rect x="'+a+'" y="'+b+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'
  const group=(id,a,b)=>'<g id="'+id+'" transform="translate('+a+' '+b+')">'
  const diamond=(a,b)=>'M'+a+' '+(b-5)+'l5 5-5 5-5-5Z'
  const square=id=>'M'+(x(id)-8)+' '+(y(id)-8)+'h16v16h-16Z'
  const mark=id=>'M'+(x(id)-1.5)+' '+(y(id)-1.5)+'h3v3h-3Z'
  function shape(id,ids,draw,color){
    return ids.length?'<path id="'+id+'" d="'+ids.map(draw).join('')+'" fill="'+color+'"/>':''
  }

  function map(grid,run,count,key,i) {
    const open=[],blocked=[],dunes=[]
    grid.cells.forEach((value,id)=>{
      if(value===5)dunes.push(id)
      if (value) open.push(id)
      else blocked.push(id)
    })
    const expanded=run.visited.slice(0,count)
    const out=[group(key+'-grid',18,70),rect(0,0,414,270,'#0f192a'),
      shape(key+'-walkable',open,square,'#283448'),
      shape(key+'-walls',blocked,square,wall),
      shape(key+'-expanded',expanded,square,fills[i]),
      shape(key+'-dots',expanded,mark,accents[i])]
    if(run.path.length){
      out.push('<polyline id="'+key+'-route" points="'+run.path.map(id=>x(id)+','+y(id)).join(' ')+
        '" fill="none" stroke="'+accents[i]+'" stroke-width="6" stroke-linejoin="round"/>')
    }
    if(dunes.length)out.push('<path id="'+key+'-sand" d="'+dunes.map(id=>diamond(x(id),y(id))).join('')+
      '" fill="'+sand+'" stroke="#352520" stroke-width="1.5"/>')
    for(const [id,letter] of [[grid.start,'S'],[grid.goal,'G']]){
      out.push(rect(x(id)-8.5,y(id)-8.5,17,17,ink,4),
        label(x(id),y(id)+5,letter,14,paper,800,'middle',key+'-'+letter))
    }
    out.push('</g>')
    return out.join('')
  }

  function card(data,mode,key,i,left,top){
    const run=data.runs[mode][key]
    const state=graphic.summary(run,run.visited.length)
    const count=graphic.expanded(state)
    const found=state.cost!==null
    const out=[group(key,left,top),rect(0,0,450,478,panel,18),rect(19,21,6,27,accents[i],3),
      label(39,45,graphic.names[key],30,accents[i],750),
      label(430,44,state.state,21,found?soft:'#ffa998',650,'end',key+'-status'),
      map(data.grid,run,count,key,i)]
    const columns=[['步数 / 步',state.steps,'steps'],['代价 / 点',state.cost,'cost'],['扩展 / 个',count,'count']]
    columns.forEach(([heading,value,field],j)=>{
      const center=84+j*141
      out.push(label(center,374,heading,20,soft,550,'middle'),
        label(center,413,value??'—',34,j===1?accents[i]:ink,750,'middle',key+'-'+field))
    })
    const hits=run.path.slice(1).filter(id=>data.grid.cells[id]===5).length
    const bill=!found?'无路径，步数与代价无值':mode==='uniform'?
      state.steps+' 步 × 1 点 = '+state.cost+' 点':
      state.steps+' 步 + '+hits+' 格沙地 × 4 点 = '+state.cost+' 点'
    out.push(label(225,454,bill,20,found?sand:soft,550,'middle',key+'-bill'),'</g>')
    return out.join('')
  }

  function renderSVG(text,mode,layout='wide'){
    if(mode!=='weighted'&&mode!=='uniform')throw Error('请指定等权或加权计费。')
    if(layout!=='wide'&&layout!=='tall')throw Error('请选择横版或竖版。')
    const data=reader.parse(text)
    const {grid,seed}=data, code=data.codes[mode]
    const tall=layout==='tall', weighted=mode==='weighted'
    const name=weighted?'加权':'等权', rate=weighted?5:1
    const w=tall?480:1488, h=tall?2056:900, margin=tall?22:45
    const at=id=>'('+(id%23+1)+', '+(Math.floor(id/23)+1)+')'
    const endpoints='S '+at(grid.start)+'    →    G '+at(grid.goal)
    const heading=name+'寻路 · 三算法终局'
    const price='普通格 1 点   /   沙地 '+rate+' 点   /   起点免费'
    // A viewBox alone shrinks a tall standalone SVG to the browser's viewport
    // height. Fit the width instead, with a proportional, scrollable height.
    const out=[
      '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="'+(100*h/w).toFixed(5)+'vw" viewBox="0 0 '+w+' '+h+'" font-family="system-ui, sans-serif" xml:lang="zh-CN">',
      '<title>'+heading+' · 种子 '+seed+'</title>',
      '<desc>Route Race 合成网格。'+price+'。三种算法均为同一张图的最终结果。'+
        (data.runs[mode].bfs.cost===null?'终点不可达，步数和代价均无值。':'')+
        '实验码可在 Route Race 载入，列、行从 1 开始。</desc>',
      rect(0,0,w,h,paper),
      label(margin,tall?37:49,'TRACE STUDIO    /    ROUTE RACE',tall?18:20,'#b9b1ff',750),
      label(margin,tall?86:111,heading,tall?34:42,ink,750),
      label(tall?margin:w-margin,tall?125:52,'合成网格 23 × 15    ·    种子 '+seed,tall?19:23,soft,550,tall?'start':'end','seed'),
      label(tall?margin:w-margin,tall?157:95,endpoints+'   ·   列、行从 1 起',tall?18:21,soft,550,tall?'start':'end','endpoints'),
      label(tall?margin:555,tall?190:110,price,tall?20:22,sand,600,'start','price')
    ]
    const keys=['bfs','dijkstra','astar']
    keys.forEach((key,i)=>{
      out.push(card(data,mode,key,i,tall?15:45+i*474,tall?211+i*494:149))
    })
    const a=margin, b=tall?1721:686, gap=tall?108:139
    out.push(rect(a,b-16,18,18,wall,2),label(a+25,b,'障碍',20,soft),
      '<path d="'+diamond(a+gap+8,b-8)+'" fill="'+sand+'"/>',label(a+gap+24,b,'沙地',20,soft),
      rect(a+gap*2,b-16,18,18,fills[0],2),rect(a+gap*2+7,b-9,4,4,ink),
      label(a+gap*2+24,b,'扩展',20,soft),
      rect(a+gap*3,b-10,23,5,accents[1],2),label(a+gap*3+30,b,'路径',20,soft))
    const notes=['扩展数只计检查邻居的节点，终点不计。','每种算法各跑一次，不能推断运行速度。']
    if(tall)notes.forEach((s,i)=>out.push(label(a,b+41+i*31,s,20,soft,500)))
    else out.push(label(w-margin,b,notes.join('  '),20,soft,500,'end'))
    const line=tall?1821:728
    out.push(rect(a,line,w-2*a,1,'#42506b'),
      label(a,line+46,'在 Route Race 载入此实验码',tall?22:24,ink,650),
      label(tall?a:w-margin,line+(tall?81:46),tall?'按顺序连续复制下方四行，去掉换行。':'RR1    /    '+name+'    /    115 字符',19,soft,500,tall?'start':'end'),
      '<text id="rr1" fill="#d3ceff" font-family="monospace" font-size="'+(tall?22:18)+'" x="'+a+'" y="'+(line+102)+'">')
    if(tall)code.match(/.{1,29}/g).forEach((piece,i)=>out.push('<tspan x="'+a+'" y="'+(line+122+i*31)+'">'+piece+'</tspan>'))
    else out.push(code)
    out.push('</text></svg>')
    return out.join('')
  }
  return {renderSVG}
})
