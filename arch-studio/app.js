;(function () {
  'use strict'
  const $ = id => document.getElementById(id)
  const scene = $('scene')
  const value = id => Number($(id).value)
  const defaults = {span:12, rise:4, count:13, yaw:30, pitch:20, explode:0}
  const presets = {iso:[30,20], front:[0,0], plan:[0,90]}
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const plainKey = e => !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing || e.defaultPrevented)
  const clamp = (x,min,max) => Math.min(max,Math.max(min,x))
  const set = (id,n) => { $(id).value = String(n) }
  const put = (id,s) => {
    if ($(id).textContent !== s) $(id).textContent = s
  }
  const pressed = (id,state) => $(id).setAttribute('aria-pressed',String(state))
  const model = () => ArchGeometry.build({
    span:value('span'),rise:value('rise'),count:value('count'),explode:value('explode')/100
  })
  const view = () => ({yaw:value('yaw'),pitch:value('pitch'),dims:$('dims').checked})
  let scheduled = 0, animation = 0, phase = 'idle', pointer, noticeTimer, displayed

  function draw() {
    scheduled = 0
    const m = model(), camera = view()
    const {span,rise,count,explode} = m
    const {yaw,pitch} = camera
    scene.innerHTML = ArchView.render(m,camera)
    displayed = {mesh:m,camera}
    scene.setAttribute('aria-label',`单孔石拱桥，跨径 ${span} 米，拱高 ${rise} 米，共 ${count} 块拱石，其中一块拱顶石。水平 ${yaw}°，俯角 ${pitch}°，分解 ${value('explode')}%。`)
    for (const id of Object.keys(defaults)) {
      const el = $(id)
      const percent = (value(id)-Number(el.min))/(Number(el.max)-Number(el.min))*100
      el.style.setProperty('--pct',percent+'%')
      const unit = {span:' m',rise:' m',count:' 块',explode:'%'}[id] || '°'
      put(id+'Value',value(id)+unit)
      el.setAttribute('aria-valuetext',value(id)+(unit===' m'?' 米':unit))
    }
    put('radius',m.radius.toFixed(2)+' m')
    put('angle',(m.halfAngle*360/Math.PI).toFixed(1)+'°')
    for (const [id,[x,y]] of Object.entries(presets)) pressed(id,yaw===x && pitch===y)
    pressed('before',explode===1)
    pressed('after',explode===0)
    const lesson = explode===0
      ? `${count-1} 块普通拱石与 1 块拱顶石合拢。点“分解”查看楔形接缝。`
      : explode<=.2 ? '两侧拱石已就位。观察橙色拱顶石与两侧斜面的接缝。'
      : '两侧拱石对称排开。虚线表示合拢后的理论内弧，橙色拱顶石最后落位。'
    put('caption',lesson)
  }
  function schedule() {
    if (!scheduled) scheduled = requestAnimationFrame(draw)
  }
  function notice(text) {
    clearTimeout(noticeTimer)
    put('notice',text)
    noticeTimer = setTimeout(() => put('notice',''),3100)
  }
  function setPhase(next) {
    if (animation) cancelAnimationFrame(animation)
    animation = 0
    phase = next
    $('play').dataset.playing = String(next==='playing')
    put('playText',motion.matches ? '逐步装配' : {idle:'播放装配',playing:'暂停装配',paused:'继续装配'}[next])
  }
  // A preference change freezes the displayed pose. Opting back in never starts a run.
  motion.addEventListener('change',() => setPhase('idle'))
  setPhase('idle')

  // A run is clock-based. Quantise to the same 101 positions as the slider.
  function togglePlay() {
    if (motion.matches) {
      const current = value('explode')
      setExplosion([45,20,10,0].find(stop => stop < current) ?? 100)
      notice('当前分解程度 '+value('explode')+'%。')
      return
    }
    if (phase==='playing') {
      setPhase('paused')
      return
    }
    const start = value('explode') || 100
    setPhase('playing')
    set('explode',start)
    schedule()
    let began
    function frame(now) {
      began ??= now
      const remaining = Math.max(0, start-Math.floor((now-began)/48))
      if (remaining!==value('explode')) {
        set('explode',remaining)
        if (scheduled) cancelAnimationFrame(scheduled)
        draw()
      }
      if (remaining>0) animation = requestAnimationFrame(frame)
      else {
        setPhase('idle')
        notice('装配完成，拱顶石已落位。')
      }
    }
    animation = requestAnimationFrame(frame)
  }
  function setExplosion(n) {
    setPhase('idle')
    set('explode',n)
    schedule()
  }
  $('play').addEventListener('click',togglePlay)
  $('before').addEventListener('click',() => setExplosion(100))
  $('after').addEventListener('click',() => setExplosion(0))
  $('dims').addEventListener('change',schedule)
  function setRiseLimit() {
    const prev = value('rise')
    // Step 0.1 m. A half-metre span change can put the bound between steps.
    const max = Math.floor(value('span')*5)/10
    $('rise').max = String(max)
    if (prev>max) {
      set('rise',max)
      notice(`跨径变小，拱高已调至 ${max} 米。`)
    }
  }
  for (const id of Object.keys(defaults)) {
    $(id).addEventListener('input',() => {
      if (id!=='yaw' && id!=='pitch') setPhase('idle')
      if (id==='span') setRiseLimit()
      schedule()
    })
  }
  function camera(yaw,pitch) {
    while (yaw>180) yaw-=360
    while (yaw< -180) yaw+=360
    set('yaw',Math.round(yaw))
    set('pitch',clamp(Math.round(pitch),0,90))
    schedule()
  }
  for (const [name,angles] of Object.entries(presets)) {
    $(name).addEventListener('click',() => camera(...angles))
  }
  scene.addEventListener('keydown',event => {
    if (!plainKey(event)) return
    const delta = {ArrowUp:[0,5],ArrowDown:[0,-5],ArrowLeft:[-5,0],ArrowRight:[5,0]}
    if (event.key==='Home') camera(...presets.iso)
    else if (Object.hasOwn(delta,event.key)) {
      const [x,y] = delta[event.key]
      camera(value('yaw')+x,value('pitch')+y)
    } else return
    event.preventDefault()
  })
  scene.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) return
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY,yaw:value('yaw'),pitch:value('pitch')}
    scene.setPointerCapture(pointer.id)
  })
  scene.addEventListener('pointermove',event => {
    if (!pointer || pointer.id!==event.pointerId) return
    camera(pointer.yaw+(pointer.x-event.clientX)*.45, pointer.pitch+(event.clientY-pointer.y)*.35)
  })
  for (const type of ['pointerup','lostpointercapture','pointercancel']) {
    scene.addEventListener(type,event => {
      if (pointer?.id===event.pointerId) pointer = null
    })
  }
  function restore(explode) {
    setPhase('idle')
    pointer = null
    set('span',defaults.span)
    setRiseLimit()
    for (const [id,n] of Object.entries({...defaults,explode})) set(id,n)
    $('dims').checked = true
    schedule()
    notice(explode ? '已载入轴测示例，分解程度 45%。' : '已恢复初始参数和轴测视图。')
  }
  $('reset').addEventListener('click',() => restore(0))
  $('sample').addEventListener('click',() => restore(45))
  $('help').addEventListener('click',() => $('manual').showModal())
  const menu = $('exports')
  function closeMenu() {
    if (!menu.open) return
    menu.open = false
    menu.querySelector('summary').focus()
  }
  document.addEventListener('keydown',e => { if (e.key==='Escape' && plainKey(e)) closeMenu() })
  document.addEventListener('click',e => {
    if (menu.open && !menu.contains(e.target)) menu.open = false
  })
  for (const ext of ['svg','obj']) {
    $(ext).addEventListener('click',() => {
      if (phase==='playing') setPhase('paused')
      // A keyboard input can still be waiting for its first paint.
      if (scheduled) { cancelAnimationFrame(scheduled); draw() }
      const {mesh:m,camera} = displayed
      const svg = ext==='svg'
      const data = svg ? ArchView.render(m,{...camera,file:true}) : ArchGeometry.toOBJ(m)
      const type = svg ? 'image/svg+xml' : 'text/plain'
      const url = URL.createObjectURL(new Blob([data],{type}))
      const link = document.createElement('a')
      link.href = url
      link.download = `arch-${m.span}m-${m.count}pcs-${value('explode')}pct.${ext}`
      document.body.appendChild(link)
      closeMenu()
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url),30000)
      notice('已生成 '+ext.toUpperCase()+'，分解程度 '+value('explode')+'%。')
    })
  }
  setRiseLimit()
  draw()
})()
