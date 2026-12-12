;(async function(){
  'use strict'
  const $=id=>document.getElementById(id)
  const {parts,frames,fps,deg}=Score
  const media={},film=$('film'),ctx=film.getContext('2d',{alpha:false,willReadFrequently:true})
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  let still=motion.matches,n=0,raf=0,began=0
  const clock=k=>'00:'+String(k).padStart(2,'0')
  const press=(id,v)=>$(id).setAttribute('aria-pressed',String(v))
  const show=(id,v)=>{$(id).hidden=!v}
  const chapters=parts.map((part,i)=>{
    const b=document.createElement('button')
    b.textContent=part.label
    b.setAttribute('aria-label',part.label+'，第 '+part.at/fps+' 秒')
    b.onclick=()=>{pause();draw(still?key(i):part.at)}
    $('chapters').append(b)
    const li=document.createElement('li')
    li.textContent=clock(part.at/fps)+'   '+part.line
    $('transcript').append(li)
    return b
  })
  function key(i){return (parts[i+1]?.at??frames)-1}
  function draw(value){
    const s=Score.frame(value,observations)
    n=s.n
    Paint.paint(ctx,s,observations,media)
    $('caption').textContent=s.part.line
    film.setAttribute('aria-label',s.part.label+'。'+s.part.line)
    $('scrub').value=n
    $('scrub').setAttribute('aria-valuetext',s.part.label+'，第 '+(n+1)+' 帧')
    $('time').textContent=clock(n===frames-1?Score.seconds:Math.floor(n/fps))+' / '+clock(Score.seconds)
    chapters.forEach((b,i)=>i===s.id?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'))
  }
  function pause(){
    cancelAnimationFrame(raf);raf=0
    $('play').textContent=n===frames-1?'重播':'播放'
  }
  function tick(now){
    const next=Math.min(frames-1,Math.max(n,Math.floor((now-began)*fps/1000)))
    if(next!==n)draw(next)
    if(n===frames-1)pause()
    else raf=requestAnimationFrame(tick)
  }
  function play(){
    if(still)return
    if(raf)return pause()
    if(n===frames-1)draw(0)
    began=performance.now()-n*1000/fps
    $('play').textContent='暂停';raf=requestAnimationFrame(tick)
  }
  function quiet(v){
    pause();still=v
    press('still',v);$('play').disabled=v
    $('restart').textContent=v?'回到开场':'从头重播'
    $('still').textContent=v?'恢复连续播放':'仅看关键帧'
    if(v)draw(key(Score.frame(n,observations).id))
  }
  $('play').onclick=play
  $('restart').onclick=()=>{pause();draw(still?key(0):0);if(!still)play()}
  $('still').onclick=()=>quiet(!still)
  $('scrub').max=frames-1
  $('scrub').oninput=e=>{pause();draw(+e.target.value)}
  motion.addEventListener('change',e=>quiet(e.matches))
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  let selected='celadon',mode='start',view,candidate,reads=0,count=0
  function swap(lab){
    pause();press('try',lab);press('watch',!lab);show('lab',lab);show('screen',!lab)
    if(!lab&&mode==='reading')reset(selected)
  }
  $('try').onclick=()=>swap(true)
  $('watch').onclick=()=>swap(false)
  function reset(id){
    reads++;selected=id;count=0;mode='start';candidate=null;view=observations.start.view
    press('low',id==='low');press('celadon',id==='celadon')
    const r=observations.runs[id]
    $('sourceCard').src=media[id].src
    $('sourceCard').alt='青瓷绿 · '+(id==='low'?'分层':'整花')+'观赏卡'
    $('download').href=media[id].src
    $('download').download='pocket-peony-'+id+'.png'
    $('shape').textContent='青瓷绿 · '+r.input.view.layers+' 层 · '+deg(r.input.view.elevation)
    $('proof').textContent=(id==='low'?
      '1.2.0 发布前测试曾发现左转时仰角升至 4°。正式版导览的滑块仍以 4° 为下限，但水平转动后导出的值保持 0.065 弧度。':
      '1.1.0 的网页只能保存。1.2.0 应用这张卡后，在导览中按八次左方向键，方位从 44.69° 转到 108.86°，仰角保持 46°。')+
      ' 本机实测，应用后立即保存与原卡逐字节相同。'
    update('当前是胭脂粉。试试先预览，再取消。')
  }
  function update(message){
    const preview=mode==='preview',applied=mode==='applied',busy=mode==='reading'
    const p=preview?candidate:view
    const canvas=$('model'),size=preview?440:800
    canvas.width=canvas.height=size
    canvas.getContext('2d').drawImage(Paint.sculpt(p,size),0,0)
    const label=(preview?'独立预览':applied?'已应用':'当前导览')+' · '+(p.rgb[0]===156?'青瓷绿':'胭脂粉')
    $('stage').textContent=label
    $('angles').textContent='方位 '+deg(p.yaw)+'　仰角 '+deg(p.elevation)+'（'+p.elevation.toFixed(3)+' 弧度）'
    $('status').textContent=message
    canvas.setAttribute('aria-label',label+'。'+$('angles').textContent)
    canvas.tabIndex=applied?0:-1
    show('showPreview',!preview&&!applied)
    $('showPreview').disabled=busy
    for(const id of ['cancel','apply'])show(id,preview)
    for(const id of ['left','right','reset'])show(id,applied)
    $('help').textContent=preview?'按 Esc 取消，或点「应用视角」替换导览画面。':
      applied?'聚焦花朵后可按 ← 或 →。选另一张卡会重置。':'仅使用内置的合成原卡，文件留在本机。'
  }
  async function preview(){
    const id=++reads
    mode='reading';update('正在本机核对内置原卡…')
    try{
      const png=Uint8Array.from(atob(cards[selected]),c=>c.charCodeAt(0))
      const file=new File([png],'peony.png',{type:'image/png'})
      const parsed=await PeonyRecipe.read(file,new AbortController().signal)
      if(id!==reads)return
      candidate=parsed;mode='preview'
      update('预览中。原来的胭脂粉还留在导览里。')
      $('cancel').focus()
    }catch{
      if(id===reads){mode='start';update('未能读回。请使用支持 DecompressionStream 的新版浏览器。')}
    }
  }
  function cancel(){
    candidate=null;mode='start';update('已取消，仍是原来的胭脂粉。再试一次，应用视角。')
    $('showPreview').focus()
  }
  function turn(direction){
    if(mode!=='applied')return
    count+=direction
    view={...view,yaw:view.yaw+direction*.14}
    update('累计方位变化 '+(count>=0?'+':'')+(count*.14).toFixed(2)+' 弧度。仰角保持不变。')
  }
  for(const id of ['low','celadon'])$(id).onclick=()=>reset(id)
  $('cancel').onclick=cancel
  $('showPreview').onclick=preview
  $('apply').onclick=()=>{
    mode='applied';view=candidate;candidate=null
    update('视角已恢复。试试按左方向键，留意仰角。')
    $('model').focus()
  }
  $('left').onclick=()=>turn(1)
  $('right').onclick=()=>turn(-1)
  $('reset').onclick=()=>{reset(selected);$('showPreview').focus()}
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||$('lab').hidden)return
    if(e.key==='Escape'&&mode==='preview'){e.preventDefault();cancel()}
    if(e.target===$('model')&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();turn(e.key==='ArrowLeft'?1:-1)
    }
  })
  for(const id of Object.keys(cards)){
    const img=new Image()
    img.src='data:image/png;base64,'+cards[id]
    await img.decode();media[id]=img
  }
  reset('celadon');draw(0);quiet(still)
  document.body.dataset.ready='yes'
})().catch(e=>{document.getElementById('fault').textContent='画面初始化失败。请尝试配套 MP4。';throw e})
