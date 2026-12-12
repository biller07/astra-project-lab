// All animation is a function of the frozen runs and an absolute frame index.
(function (root, make) {
  const api = make()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.Routes = api
})(globalThis, function () {
  'use strict'
  const fps = 24, frames = 38 * fps
  const keys = ['bfs', 'dijkstra', 'astar']
  const names = ['BFS', 'Dijkstra', 'A*']
  const methods = ['按步数分层', '按累计代价', '累计代价 + 估计余量']
  const ink = '#f1f7fc', soft = '#a9c2d5', sky = '#74cbff', mint = '#64edc1'
  const violet = '#d2a6ff', sand = '#ffc569', bg = '#091622', panel = '#132638'
  const accents = [sky, mint, violet]
  const chapters = [[0,'问题'],[4,'开始搜索'],[10,'算代价'],[14.5,'同价异路'],
    [18.5,'看扩展'],[22,'反例'],[28.5,'不可达'],[34,'小结']]
  const limit = (n,a=0,b=1) => Math.max(a, Math.min(b, n))
  const maxRound = m => Math.max(...keys.map(k => m.runs[k].visited.length))
  function lesson(input) {
    const pick = k => input.maps.find(m => m.id === input.matches[k][0])
    const split = pick('split'), tie = pick('tie'), blocked = pick('blocked')
    const {bfs:b,dijkstra:d,astar:a} = split.runs, t = tie.runs.bfs
    const cues = [
      [0,'每走一格花 1 点。踩到沙地，再多花 4 点。'],
      [4,'三种算法从同一起点出发。色块表示已扩展的格子。'],
      [7,'每轮各取出一个节点。找到终点，就沿线标出路线。'],
      [10,'BFS 只走 '+b.steps+' 步，却踩了 '+b.sand+' 格沙地，花了 '+b.cost+' 点。'],
      [14.5,'相比 Dijkstra，A* 多走 '+(a.steps-d.steps)+' 步，少踩 '+(d.sand-a.sand)+' 格沙地，正好抵消。'],
      [18.5,'同样花 '+a.cost+' 点，Dijkstra 扩展 '+d.expanded+' 个节点，A* 扩展 '+a.expanded+' 个。'],
      [22,'换一张图。步数和代价相同，扩展数也会相同吗？'],
      [25,'都是 '+t.steps+' 步、'+t.cost+' 点，A* 还只扩展了 '+tie.runs.astar.expanded+' 个节点。'],
      [28.5,'再换一张图。起点所在的区域与终点隔开了。'],
      [31,'三者都扩展了 '+blocked.runs.bfs.expanded+' 个节点。没有路线，步数和代价留空。'],
      [34,'步数衡量路线长度，代价计入地形，扩展数记录搜索工作量。']
    ].map(([s,c])=>[s*fps,c])
    return {split,tie,blocked,cues}
  }

  // A round removes one confirmed node from each still-active search.
  // Reaching the goal is a visit, but the goal never has its neighbors expanded.
  function progress(run,round) {
    const done = round >= run.visited.length
    return {done, expanded:Math.min(round,run.expanded),
      steps:done?run.steps:null, cost:done?run.cost:null, sand:done?run.sand:null}
  }
  function stage(map,round,title,caption,emphasis='',pathProgress=()=>1) {
    round = limit(Math.trunc(round),0,maxRound(map))
    const tracks = keys.map(key => {
      const run = map.runs[key], stats = progress(run,round)
      const trace = stats.done && stats.cost != null ? limit(pathProgress(run)) : 0
      return {run,stats,trace}
    })
    return {map,round,title,caption,emphasis,tracks}
  }
  function state(data,n) {
    const s = limit(Math.floor(n),0,frames-1)/fps
    const caption = data.cues.filter(([f]) => f <= s*fps).at(-1)[1]
    const map = s<22 || s>=34 ? data.split : s<28.5 ? data.tie : data.blocked
    const {astar:a} = map.runs
    let title, emphasis, start=4, length=5
    if (s<4) {
      title='步数最少，代价就最低吗？'
      emphasis='intro'
    } else if (s<10) {
      title='同一张图，三种搜索顺序'
      emphasis='search'
    } else if (s<14.5) {
      title='步数最少，花费却最高'
      emphasis='cost'
    } else if (s<18.5) {
      title='两条路线，为什么都花 '+a.cost+' 点？'
      emphasis='formula'
    } else if (s<22) {
      title='花费相同，扩展数相差 '+(map.runs.dijkstra.expanded-a.expanded)
      emphasis='expanded'
    } else if (s<28.5) {
      title=s<25?'反例  /  路线相同，搜索呢？':'这次，最短的路线也最省'
      emphasis=s<25?'search':'expanded'
      start=22; length=2.3
    } else if (s<34) {
      title=s<31?'如果找不到终点呢？':'不可达，不能记作零代价'
      emphasis='blocked'
      start=28.5; length=2
    } else {
      title='回看 '+map.id+'，三个问题有不同答案'
      emphasis='summary'
    }
    const elapsed = s-start, total = maxRound(map)
    const round = Math.floor(limit(elapsed/length)*total)
    const pathProgress = run => (elapsed-length*run.visited.length/total)/0.6
    return {...stage(map,round,title,caption,emphasis,pathProgress),n}
  }
  function explore(map,round) {
    const end = round >= maxRound(map)
    const title = !end ? '第 '+round+' 轮  /  逐轮对照' :
      map.runs.bfs.cost === null ? '不可达，步数和代价留空' : '终局  /  三条路线的代价'
    const caption = end ? map.runs.bfs.cost===null ?
      '三种算法都已查完起点能到达的区域。' : '每步计 1 点，每进入一格沙地另加 4 点。' :
      '每轮各取出一个节点。终点计入访问数，免于扩展。'
    return stage(map,round,title,caption,'manual')
  }

  // Fixed 1280 × 720 design. The player scales the whole canvas uniformly.
  const sans = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif'
  const mono = 'Menlo, Consolas, "Liberation Mono", monospace'
  function type(c,txt,x,y,size,color=ink,weight=600,align='left',face=sans) {
    c.font=weight+' '+size+'px '+face
    c.textAlign=align
    c.textBaseline='middle'
    c.fillStyle=color
    c.fillText(String(txt),x,y)
  }
  function box(c,x,y,w,h,r,color) {
    c.fillStyle=color
    if(!r) { c.fillRect(x,y,w,h); return }
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fill()
  }
  function disk(c,x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill()
  }
  function line(c,x,y,x2,y2,width,color) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2)
    c.lineWidth=width; c.strokeStyle=color; c.stroke()
  }
  function diamond(c,x,y,r,color) {
    c.beginPath()
    c.moveTo(x,y-r); c.lineTo(x+r,y); c.lineTo(x,y+r); c.lineTo(x-r,y)
    c.closePath(); c.fillStyle=color; c.fill()
  }
  function tile(c,x,y,u,kind) {
    if (kind===0) {
      box(c,x,y,u-1,u-1,0,'#07111b')
      line(c,x+.24*u,y+.69*u,x+.69*u,y+.24*u,1.6,'#223548')
    } else {
      box(c,x,y,u-1,u-1,0,kind===5?'#513e32':'#263d50')
      if(kind===5) diamond(c,x+u/2,y+u/2,.24*u,sand)
    }
  }
  function pin(c,x,y,u,label) {
    disk(c,x,y,u*.72,'#061220')
    disk(c,x,y,u*.60,ink)
    type(c,label,x,y+0.5,.83*u,bg,800,'center',mono)
  }
  // The only motion following a search is the reveal of its actual final path.
  function route(c,grid,run,x,y,u,progress,color) {
    const point = i => [x+(i%grid.cols+.5)*u,y+(Math.floor(i/grid.cols)+.5)*u]
    const count = progress*(run.path.length-1)
    if(count>0) {
      c.beginPath()
      c.moveTo(...point(run.path[0]))
      for(let j=1;j<=Math.ceil(count);j++) {
        const [ax,ay]=point(run.path[j-1]), [bx,by]=point(run.path[j]), t=limit(count-j+1)
        c.lineTo(ax+t*(bx-ax),ay+t*(by-ay))
      }
      c.lineWidth=u*.56; c.strokeStyle='#081525'; c.stroke()
      c.lineWidth=u*.31; c.strokeStyle=color; c.stroke()
      for(let j=1;j<=count;j++) if(grid.cells[run.path[j]]===5) {
        const [cx,cy]=point(run.path[j])
        diamond(c,cx,cy,u*.47,'#231a18')
        diamond(c,cx,cy,u*.34,sand)
      }
    }
    pin(c,...point(grid.start),u,'S')
    pin(c,...point(grid.goal),u,'G')
  }
  const layers=new WeakMap()
  function terrain(c,grid,x,y,u) {
    let sizes=layers.get(grid)
    if(!sizes) { sizes=new Map(); layers.set(grid,sizes) }
    if(!sizes.has(u)) {
      const layer=c.canvas.ownerDocument.createElement('canvas')
      layer.width=grid.cols*u; layer.height=grid.rows*u
      const pen=layer.getContext('2d')
      pen.fillStyle=bg; pen.fillRect(0,0,layer.width,layer.height)
      grid.cells.forEach((kind,i)=>tile(pen,(i%grid.cols)*u,Math.floor(i/grid.cols)*u,u,kind))
      sizes.set(u,layer)
    }
    c.drawImage(sizes.get(u),x,y)
  }
  function gridView(c,grid,track,x,y,u,color) {
    terrain(c,grid,x,y,u)
    const {stats,run,trace}=track
    for(let j=0;j<stats.expanded;j++) {
      const id=run.visited[j], left=x+(id%grid.cols)*u, top=y+Math.floor(id/grid.cols)*u
      const active=!stats.done && j===stats.expanded-1
      box(c,left,top,u-1,u-1,0,active?ink:color+'55')
      if(grid.cells[id]===5) diamond(c,left+u/2,top+u/2,u*.25,sand)
      else disk(c,left+u/2,top+u/2,u*.1,active?bg:color+'ba')
    }
    route(c,grid,run,x,y,u,trace,color)
  }
  function header(c,scene) {
    box(c,0,0,1280,720,0,bg)
    c.lineJoin='round'; c.lineCap='round'
    for(let x=16;x<1280;x+=24)for(let y=14;y<590;y+=24) box(c,x,y,1,1,0,'#1e3446')
    line(c,36,41,49,41,4,mint); line(c,49,41,49,25,4,mint); line(c,49,25,62,25,4,mint)
    disk(c,36,41,5,mint); disk(c,62,25,5,mint)
    type(c,'ROUTE RACE',80,34,22,ink,800)
    type(c,'/   加权寻路',245,34,20,soft)
    const group=scene.map.group==='raw'?'主组':'人工隔断组'
    type(c,group+'  /  '+scene.map.id,1245,34,22,mint,700,'right')
    line(c,34,62,1246,62,1,'#264054')
  }
  function legend(c,x,y) {
    tile(c,x,y-11,22,1)
    type(c,'平地 1',x+30,y,19,soft)
    tile(c,x+112,y-11,22,5)
    type(c,'沙地 5',x+142,y,19,sand)
    tile(c,x+225,y-11,22,0)
    type(c,'墙',x+255,y,19,soft)
    box(c,x+305,y-10,20,20,2,'#496983')
    disk(c,x+315,y,2.3,ink)
    type(c,'已扩展',x+335,y,19,soft)
  }
  function intro(c,scene) {
    const {map,n}=scene, u=28
    const run=map.runs.bfs, x=582, y=110
    box(c,x-12,y-12,668,444,14,panel)
    terrain(c,map.grid,x,y,u)
    route(c,map.grid,run,x,y,u,.28+.72*limit(n/73),sky)
    type(c,'BFS',x,570,21,sky,800)
    type(c,'S  起点     G  终点',x+u*23,570,20,soft,600,'right')
    type(c,'三个算法  /  三项指标',56,157,24,mint,650)
    type(c,'步数最少，',50,253,65,ink,800)
    type(c,'代价就最低吗？',50,342,65,sand,800)
    line(c,56,413,502,413,1,'#344b60')
    tile(c,57,453,32,1); type(c,'平地',101,469,26,soft)
    type(c,'1 点',171,469,26,ink,700)
    tile(c,270,453,32,5); type(c,'沙地',314,469,26,soft)
    type(c,'5 点',384,469,26,sand,700)
    type(c,'只能上下左右走，不能穿墙。',56,548,23,soft,500)
  }
  // Count off sand entries in path order. These rings explain the bill
  // after arrival, so they never change the search or its recorded metrics.
  function markSand(c,grid,run,x,y,phase) {
    const hits=run.path.slice(1).filter(id=>grid.cells[id]===5)
    const time=limit(phase)*hits.length
    hits.forEach((id,j)=>{
      if(j>=time)return
      const pulse=Math.sin(Math.PI*limit(time-j))
      const cx=x+16*(id%grid.cols)+8, cy=y+16*Math.floor(id/grid.cols)+8
      c.beginPath(); c.arc(cx,cy,7.4+3*pulse,0,Math.PI*2)
      c.strokeStyle=sand; c.lineWidth=1.7+1.3*pulse; c.stroke()
    })
  }
  function card(c,scene,i) {
    const x=32+410*i, color=accents[i], {map,emphasis}=scene
    const track=scene.tracks[i], s=track.stats
    box(c,x,143,396,444,16,panel)
    box(c,x+15,161,5,25,2,color)
    type(c,names[i],x+31,173,28,color,750)
    const countSand=(emphasis==='cost' && i===0)||(emphasis==='formula' && i>0)
    type(c,countSand?'经过 '+s.sand+' 格沙地':methods[i],x+381,173,18,countSand?sand:soft,550,'right')
    gridView(c,map.grid,track,x+14,204,16,color)
    if(countSand) markSand(c,map.grid,track.run,x+14,204,
      (scene.n/fps-(i===0?10:14.5))/(i===0?3.3:2.4))
    const values=[s.steps,s.cost,s.expanded]
    for(let j=0;j<3;j++) {
      const cx=x+72+126*j
      const focus=(j===2 && ['expanded','search','blocked'].includes(emphasis)) ||
        (j===1 && ['cost','formula'].includes(emphasis))
      if(focus) box(c,cx-52,453,104,78,10,color+'19')
      type(c,['步数','代价','扩展数'][j],cx,472,19,focus?color:soft,600,'center')
      type(c,values[j]??'—',cx,510,34,focus?color:ink,800,'center',mono)
    }
    if(emphasis==='expanded') {
      const max=Math.max(...scene.tracks.map(t=>t.stats.expanded))
      const width=348*s.expanded/max
      type(c,'扩展节点',x+24,555,16,soft)
      type(c,s.expanded+' 个',x+372,555,17,color,700,'right')
      box(c,x+24,570,348,6,3,bg)
      box(c,x+24,570,width,6,3,color)
    } else if(s.done && s.cost!==null) {
      diamond(c,x+74,558,7,sand)
      type(c,s.steps+' + '+s.sand+' × 4 = '+s.cost,x+210,559,22,
        ['formula','cost'].includes(emphasis)?sand:ink,650,'center',mono)
    } else {
      type(c,s.done?'不可达':scene.round===0?'等待搜索':'搜索中',x+198,558,21,
        s.done?sand:soft,600,'center')
    }
  }
  function summary(c,scene) {
    const {bfs:b,dijkstra:d,astar:a}=scene.map.runs
    type(c,scene.title,38,115,39,ink,700)
    const items=[
      ['步数最少','BFS',b.steps+' 步','从起点到终点的移动次数',sky],
      ['代价最低','Dijkstra  与  A*',d.cost+' 点','步数 + 沙地格数 × 4',mint],
      ['扩展最少','A*',a.expanded+' 个','实际检查过邻居的节点数',violet]
    ]
    items.forEach(([label,name,value,desc,color],i)=>{
      const x=32+i*410
      box(c,x,180,396,332,16,panel)
      box(c,x+28,210,38,5,2,color)
      type(c,label,x+28,256,26,soft)
      type(c,value,x+26,328,58,color,750)
      type(c,name,x+28,396,28,ink,650)
      line(c,x+28,436,x+368,436,1,'#304458')
      type(c,desc,x+28,474,22,soft,500)
    })
    type(c,'上述结果仅对应 '+scene.map.id+'。扩展数不能直接换算成耗时。',640,561,23,soft,550,'center')
  }
  function draw(c,scene) {
    header(c,scene)
    if (scene.emphasis==='intro') intro(c,scene)
    else if(scene.emphasis==='summary') summary(c,scene)
    else {
      type(c,scene.title,34,103,38,ink,750)
      legend(c,843,102)
      keys.forEach((_,i)=>card(c,scene,i))
    }
    type(c,scene.caption,640,635,30,ink,650,'center')
    line(c,35,670,1245,670,1,'#274051')
    type(c,'Astra Project Lab  1.3.0   /   adbb3bb',35,695,17,soft,500,'left',mono)
    type(c,'合成地图  ·  108 张',1245,695,18,soft,550,'right')
    if(scene.emphasis!=='manual'){
      const active=chapters.filter(([sec])=>sec*fps<=scene.n).length-1
      type(c,String(active+1).padStart(2,'0')+'   /   '+chapters[active][1],640,695,18,mint,600,'center')
      box(c,0,716,1280*(scene.n+1)/frames,4,0,mint)
    } else type(c,'第 '+scene.round+' / '+maxRound(scene.map)+' 轮',640,695,18,mint,600,'center')
  }
  return {fps,frames,keys,names,chapters,maxRound,lesson,state,explore,draw}
})
