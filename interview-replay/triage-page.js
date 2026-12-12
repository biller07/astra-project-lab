'use strict'
;(() => {
  const game=Triage.create(ReceiptTrace)
  let english=location.hash==='#en', timer=null
  const t=(zh,en)=>english?en:zh
  const view=()=>game.view(t('zh','en'))
  const $=id=>document.getElementById(id)
  const text=(id,value)=>{ $(id).textContent=value }
  function add(parent,tag,label) {
    const el=document.createElement(tag)
    el.textContent=label
    parent.append(el)
    return el
  }
  function stop() {
    clearInterval(timer)
    timer=null
    text('play',t('▶ 播放日志','▶ Play log'))
  }
  function showEvent() {
    const {log,index,lines}=view()
    if(index===log.length-1) stop()
    const range=$('cursor')
    range.max=log.length-1
    range.value=index
    range.setAttribute('aria-valuetext',lines[4])
    text('frame',lines[4])
    $('prev').setAttribute('aria-disabled',String(!index))
    $('next').setAttribute('aria-disabled',String(index===log.length-1))
    Array.from($('log').children).forEach((el,i)=>{
      if(i===index) el.setAttribute('aria-current','step')
      else el.removeAttribute('aria-current')
    })
  }
  function advance(id) {
    stop()
    game.act(id)
    render()
    $('title').focus()
  }
  function render() {
    stop()
    const s=view()
    const done=s.stage==='replay'
    document.documentElement.lang=t('zh-CN','en')
    document.title='Interview Replay · '+t('回执排错','Receipt investigation')
    text('lang',t('English','中文'))
    text('title',s.title)
    text('privacy',t('仅使用合成事件与固定字节。选择只存于本页内存，不录音、不上传。刷新会清空。',
      'Synthetic events and fixed bytes only. Choices stay in page memory. No recording or upload. Refresh clears the case.'))
    $('progress').replaceChildren()
    const stages=['plan','investigate','diagnose','replay']
    const names=t(['选步骤','查证据','下判断','回看日志'],['Plan','Inspect','Decide','Replay'])
    names.forEach((name,i)=>{
      const row=add($('progress'),'li',name)
      if(stages[i]===s.stage) row.setAttribute('aria-current','step')
    })
    $('investigation').hidden=done
    $('replay').hidden=!done
    for(const id of ['actions','checks','log']) $(id).replaceChildren()
    if (!done) {
      for(const id of ['choice','observed','reason','verdict','route','current','source','frame']) text(id,'')
      $('hashPanel').open=false
      $('cursor').value=0
      $('cursor').removeAttribute('aria-valuetext')
      text('issue',t('告警摘要','Alert summary'))
      text('clue',s.lines[0])
      s.lines.slice(1).forEach((line,i)=>{
        if(i===s.lines.length-2 && s.stage!=='diagnose') return
        add($('checks'),'p',line)
      })
      text('goal',s.stage==='diagnose'?t('选定结论后，逐条核实事件顺序。','Choose a conclusion to replay the events.'):s.lines.at(-1))
      text('choose',s.stage==='diagnose'?t('哪项结论有证据支持？','Which conclusion is supported?'):t('选择下一步','Choose the next step'))
      for(const {id,label} of s.actions) {
        const button=add($('actions'),'button',label)
        button.id='pick-'+id
        button.onclick=()=>advance(id)
      }
      return
    }
    text('verdict',s.correct?t('判断与证据一致','Your conclusion matches'):t('需要重新核对','Check the evidence again'))
    ;['choice','observed','reason','route'].forEach((id,i)=>text(id,s.lines[i]))
    text('sourceLabel',t('预期内容 ABCD 和每次业务提交','Expected ABCD and each commit'))
    text('currentLabel',t('第 8 秒的独立合成读数','Separate synthetic observation at 8s'))
    text('source',s.expected)
    text('current',s.current)
    text('summary',t('对照完整 SHA-256','Compare full SHA-256 values'))
    text('reset',s.actions.find(a=>a.id==='reset').label)
    text('variant',s.actions.find(a=>a.id==='variant').label)
    text('logTitle',t('逐条回放','Event replay'))
    text('hint',t('滑杆支持方向键和 Home、End。前八条来自队列模型，inspect 是另加的合成读数。',
      'Use arrows, Home or End on the slider. Eight queue events, then a separate synthetic inspection.'))
    $('prev').setAttribute('aria-label',t('上一步','Previous event'))
    $('next').setAttribute('aria-label',t('下一步','Next event'))
    $('cursor').setAttribute('aria-label',t('选择日志事件','Select an event'))
    for(const e of s.log) {
      const row=add($('log'),'li','')
      add(row,'code',e.time+'s '+e.kind)
      add(row,'span',e.detail)
    }
    showEvent()
  }
  $('lang').onclick=()=>{english=!english;render()}
  for(const id of ['reset','variant']) $(id).onclick=()=>advance(id)
  for(const id of ['prev','next']) $(id).onclick=()=>{stop();game.act(id);showEvent()}
  $('cursor').oninput=()=>{stop();game.seek(Number($('cursor').value));showEvent()}
  $('play').onclick=()=>{
    if(timer!==null) return stop()
    const s=view()
    if(s.index===s.log.length-1) game.act('start')
    showEvent()
    text('play',t('暂停','Pause'))
    timer=setInterval(()=>{game.act('next');showEvent()},1200)
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()})
  render()
})()
