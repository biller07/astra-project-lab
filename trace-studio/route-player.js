globalThis.RoutePlayer = (function (graphic) {
  'use strict'
  const get=id=>document.getElementById(id)
  const buttons=document.querySelectorAll('[data-alg]')
  let data, kind, round, max, playing=false, frame, previous, carry, maps=[]
  function pause() {
    cancelAnimationFrame(frame)
    playing=false
    get('rPlay').textContent=round===max?'重播':round?'继续':'播放'
  }
  function draw(value) {
    round=Math.max(0,Math.min(max,value))
    get('rRound').value=round
    get('rPosition').textContent=round+' / '+max+' 轮'
    get('rStart').disabled=get('rBack').disabled=!round
    get('rNext').disabled=round===max
    if (round===max || !playing) pause()
    for (const map of maps) {
      const state=graphic.summary(map.run,round)
      map.state.textContent=state.state
      map.state.classList.toggle('unreachable',state.state==='不可达')
      map.visits.textContent=state.visited
      map.expanded.textContent=graphic.expanded(state)
      map.cost.textContent=state.cost??'—'
      map.steps.textContent=state.steps??'—'
      // A scrub can jump across many steps in either direction.
      for (const el of map.layers) {
        const visible=Number(el.dataset.at)<=round
        if (visible!==el.visible) {
          el.visible=visible
          el.setAttribute('visibility',visible?'visible':'hidden')
        }
      }
    }
  }
  function jump(value) {
    pause()
    draw(value)
  }
  function tick(now) {
    carry+=Math.max(0,now-previous)*Number(get('rSpeed').value)*Math.min(40,max/1.5)/1000
    previous=now
    const advance=Math.floor(carry)
    carry-=advance
    if (advance) draw(round+advance)
    if (playing) frame=requestAnimationFrame(tick)
  }
  get('rPlay').onclick=()=>{
    if (playing) return pause()
    if (round===max) draw(0)
    carry=0
    previous=performance.now()
    playing=true
    get('rPlay').textContent='暂停'
    frame=requestAnimationFrame(tick)
  }
  get('rStart').onclick=()=>jump(0)
  get('rBack').onclick=()=>jump(round-1)
  get('rNext').onclick=()=>jump(round+1)
  get('rRound').oninput=e=>jump(Number(e.target.value))
  const measure=(label,cls)=>'<span>'+label+' <strong class="'+cls+'"></strong></span>'
  function select(next) {
    pause()
    kind=next
    max=graphic.limit(data,kind)
    get('rRound').max=max
    for (const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.alg===kind))
    get('maps').replaceChildren()
    maps=graphic.modes.map((mode,i)=>{
      const panel=document.createElement('section')
      panel.style.setProperty('--tone',graphic.colors[mode])
      const title=i?'加权':'等权'
      panel.innerHTML='<div class="mode-title"><h3>'+title+' <small>沙地 '+(i?5:1)+' 点</small></h3><span></span></div>'+
        '<svg role="img" aria-label="'+title+'搜索轨迹" viewBox="0 0 552 360">'+graphic.gridGraphic(data,kind,mode)+'</svg>'+
        '<div class="mode-values">'+measure('代价 / 点','rcost')+measure('访问 / 个','rvisits')+measure('扩展 / 个','rexpanded')+measure('路径 / 步','rsteps')+'</div>'
      get('maps').append(panel)
      const find=s=>panel.querySelector(s)
      return {run:data.runs[mode][kind],layers:panel.querySelectorAll('[data-at]'),
        state:find('.mode-title span'),cost:find('.rcost'),visits:find('.rvisits'),expanded:find('.rexpanded'),steps:find('.rsteps')}
    })
    jump(max)
  }
  for (const b of buttons) b.onclick=()=>select(b.dataset.alg)
  function load(value) {
    data=value
    get('raceTotals').replaceChildren()
    for (const [key,name] of Object.entries(graphic.names)) {
      const pair=graphic.modes.map(mode=>{
        const state=graphic.summary(data.runs[mode][key],data.maxRound)
        return {...state,expanded:graphic.expanded(state)}
      })
      const metric=(label,field)=>'<span>'+label+' <b>'+pair.map(run=>run[field]??'—').join(' → ')+'</b></span>'
      const row=document.createElement('div')
      row.innerHTML='<strong>'+name+(pair[0].cost===null?' · 不可达':'')+'</strong>'+
        metric('代价 / 点','cost')+metric('访问节点 / 个','visited')+metric('扩展节点 / 个','expanded')+metric('路径 / 步','steps')
      get('raceTotals').append(row)
    }
    const preset={detour:'加权绕行',random:'随机地形',maze:'迷宫',blank:'空白地图'}[value.preset]
    get('sampleInfo').textContent='样本为 1 张地图，每个算法在两种模式下各运行 1 次。基础预设「'+preset+'」，种子 '+data.seed+'。重复导入会替换本次回放。'
    get('codeUniform').value=data.codes.uniform
    get('codeWeighted').value=data.codes.weighted
    get('routePanel').querySelector('details').open=false
    select('dijkstra')
  }
  for (const id of ['codeUniform','codeWeighted']) get(id).onclick=e=>e.target.select()
  return {load,pause,algorithm:()=>kind,exportSVG:()=>graphic.renderSVG(data,kind)}
})(RouteGraphic)
