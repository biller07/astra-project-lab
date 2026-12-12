'use strict'
;(() => {
  const $ = id => document.getElementById(id)
  const drill = PoisonDrill.create(PoisonTrace)
  const lanes = {before:PoisonDrill.frames(PoisonTrace.before),after:PoisonDrill.frames(PoisonTrace.after)}
  let en=location.hash==='#en'
  const t = (zh,english) => en ? english : zh
  const sideName = side => side==='after'?t('修正后','After'):t('修正前','Before')
  const prompts = () => [
    t('修正后，最后一次开始处理是第几次重试？','After the fix, which retry starts the last attempt?'),
    t('修正后，哪一秒能确认自动重试已停止？','After the fix, at what second can you confirm retries have stopped?'),
    t('修正后，刚处理完最后一条 fail 事件，M1 已进入死信队列吗？','After the fix, is M1 already dead-lettered at the final fail event itself?'),
    t('修正前，第 10 秒观察结束时，M1 处于什么状态？','Before the fix, what is the state of M1 at the end of second 10?')
  ]
  function option(i,v) {
    if (!v) return t('请选择','Choose')
    if (i===0) return v==='0'?t('首次处理','Initial attempt'):t('第 '+v+' 次重试','Retry '+v)
    if (i===1) return t('第 '+v+' 秒',v+' seconds')
    return {
      yes:t('已进入','Yes'),no:t('尚未进入','Not yet'),
      pending:t('仍待重试','Retry pending'),dead:t('已进入死信队列','Dead-lettered'),success:t('已成功处理','Succeeded')
    }[v]
  }
  function add(parent,tag,text,cls='') {
    const el=document.createElement(tag)
    if (text!==undefined) el.textContent=text
    el.className=cls
    parent.append(el)
    return el
  }
  function progress() {
    const n=drill.read().choices.filter(Boolean).length
    $('progress').textContent=t('已预测 ','Predictions ')+n+' / 4'
    $('lock').disabled=n<4
  }
  function form(s) {
    $('prompts').replaceChildren()
    prompts().forEach((question,i)=>{
      const row=add($('prompts'),'label',undefined,'question')
      add(row,'span','0'+(i+1),'number')
      add(row,'strong',question)
      const select=add(row,'select')
      select.id='pick'+i
      select.setAttribute('autocomplete','off')
      for (const v of ['',...PoisonDrill.options[i]]) add(select,'option',option(i,v)).value=v
      select.value=s.choices[i]
      select.onchange=()=>{drill.pick(i,select.value);progress()}
    })
    progress()
  }
  function describe(frame) {
    const {kind,attempts,retries}=frame
    return {
      enqueue:t('消息入队','Enqueued'),
      start:retries?t('开始第 '+retries+' 次重试','Starting retry '+retries):t('首次处理','Initial attempt'),
      retry:t('第 '+retries+' 次重新投递','Redelivery '+retries),
      fail:t('第 '+attempts+' 次尝试失败','Attempt '+attempts+' failed'),
      dead:t('转入死信队列','Dead-lettered')
    }[kind]
  }
  function showEvent() {
    const {side,index}=drill.read()
    const frames=lanes[side], f=frames[index]
    const track=$('cursor')
    track.max=frames.length-1
    track.value=index
    const step=sideName(side)+' · '+(index+1)+' / '+frames.length
    $('step').textContent=step
    const title='M1 · '+f.time+'s · '+f.kind+'  '+describe(f)
    $('event').textContent=title
    $('metrics').textContent=t('尝试 '+f.attempts+' 次　重试 '+f.retries+' 次','Attempts '+f.attempts+' · Retries '+f.retries)
    const atLimit=index===frames.length-1 && !f.dead
    $('state').textContent=f.dead ? t('已进入死信队列，自动重试停止。','Dead-lettered. Automatic retries have stopped.') :
      atLimit ? t('观察窗口到此结束。仍待重试，未进入死信队列。','Observation ended. Retry pending. No dead-letter event.') :
      t('截至本事件，尚未进入死信队列。','No dead-letter event yet.')
    track.setAttribute('aria-valuetext',step+' · '+title+' · '+$('state').textContent)
    $('prev').setAttribute('aria-disabled',String(index===0))
    $('next').setAttribute('aria-disabled',String(index===frames.length-1))
    for(const policy of ['before','after']) $(policy).setAttribute('aria-pressed',String(side===policy))
    const list=$('events')
    list.replaceChildren()
    frames.forEach((e,i)=>{
      const line=add(list,'li')
      add(line,'span',String(i+1).padStart(2,'0'))
      add(line,'code',e.time+'s  '+e.id+'  '+e.kind)
      add(line,'span',describe(e))
      if(i===index) line.setAttribute('aria-current','step')
    })
    const current=list.children[index]
    list.scrollTop=Math.max(0,current.offsetTop-(list.clientHeight-current.offsetHeight)/2)
    for (const [i,row] of Array.from($('answers').children).entries()) {
      const fact=drill.read().review[i]
      row.classList.toggle('here',fact.side===side && fact.index===index)
    }
  }
  function jump(side,index) {
    drill.seek(side,index)
    showEvent()
  }
  function review(s) {
    $('answers').replaceChildren()
    s.review.forEach(({index,side,answer,correct},i)=>{
      const row=add($('answers'),'button',undefined,'answer')
      const frame=lanes[side][index]
      add(row,'strong','0'+(i+1)+'　'+prompts()[i])
      add(row,'span',t('预测 ','Predicted ')+option(i,s.choices[i])+t('　日志 ',' · Observed ')+option(i,answer))
      add(row,'b',(correct?t('一致','Match'):t('需复核','Recheck'))+' · '+sideName(side)+' #'+(index+1)+' · '+frame.time+'s '+frame.kind+' ↗',correct?'ok':'miss')
      row.onclick=()=>{jump(side,index); $('cursor').focus()}
    })
    showEvent()
  }
  function draw() {
    const s=drill.read()
    document.documentElement.lang=en?'en':'zh-CN'
    $('lang').textContent=t('English','中文')
    $('ack').textContent=t('练习确认丢失 ↗','Lost acknowledgement ↗')
    $('ack').href=en?'ack.html#en':'ack.html'
    $('title').textContent=t('坏消息何时停止重试？','When do retries stop?')
    document.title='Interview Replay · '+$('title').textContent
    $('case').textContent=t('M1 缺少必填字段。第 0 秒开始处理，每次校验耗时 1 秒，内容始终不变。观察到第 10 秒，该秒只结算已有尝试。',
      'M1 lacks a required field. Processing starts at 0s. Validation takes one second and the input never changes. At 10s only existing attempts can finish.')
    $('beforeRule').textContent=t('修正前　失败后立即重投，不设上限。','Before · Immediately retry every failure without a limit.')
    $('afterRule').textContent=t('修正后　总共最多尝试 3 次。前两次失败后分别等待 2 秒和 4 秒。耗尽次数后转入死信队列。',
      'After · Three attempts in total. Wait 2s and 4s after the first two failures. Dead-letter when attempts run out.')
    $('predictTitle').textContent=t('先预测，再看日志','Predict before seeing the log')
    $('lock').textContent=t('锁定预测，查看日志','Lock and inspect')
    $('reviewTitle').textContent=t('预测与日志','Predictions and evidence')
    $('reviewHint').textContent=t('选择一项，跳到对应事件。每条日志按出现顺序独立编号。','Select a prediction to jump to its event. Each policy has its own sequence.')
    $('reset').textContent=t('清空并重练','Clear and try again')
    $('logTitle').textContent=t('M1 事件日志','M1 event log')
    $('before').textContent=sideName('before')
    $('after').textContent=sideName('after')
    $('cursor').setAttribute('aria-label',t('按事件步进','Step through events'))
    $('prev').textContent=t('上一步','Back')
    $('next').textContent=t('下一步','Next')
    $('keys').textContent=t('聚焦滑杆后用 ← → 逐条查看，Home 和 End 跳到首尾。同一秒可能有多条事件。','Focus the slider. Use ← → for individual events and Home or End for the endpoints. A second may contain multiple events.')
    $('events').setAttribute('aria-label',t('按出现顺序排列的全部事件','All events in sequence'))
    $('explain').textContent=t('start 计尝试，retry 计实际重投。首次处理不算重试。fail 说明校验失败，只有 dead 才能确认消息已经进入死信队列。','Count starts as attempts and redeliveries as retries. The first attempt is not a retry. A fail records a validation failure. Only dead confirms dead-lettering.')
    $('privacy').textContent=t('合成串行模拟 · 不限时。选项只在当前页面内存中，重练或刷新会清空。无录音、无上传。','Synthetic serial simulation · Untimed. Choices stay in memory until reset or refresh. No recording or upload.')
    $('predict').hidden=s.locked
    $('inspect').hidden=!s.locked
    if(s.locked) {
      $('prompts').replaceChildren()
      review(s)
    } else {
      $('answers').replaceChildren()
      $('events').replaceChildren()
      for (const id of ['event','state','metrics','step']) $(id).textContent=''
      $('cursor').value=0
      $('cursor').setAttribute('aria-valuetext','')
      form(s)
    }
  }
  $('lock').onclick=()=>{drill.lock(); if(drill.read().locked) {draw();$('reviewTitle').focus()}}
  $('reset').onclick=()=>{drill.reset();draw();$('prompts').children[0].children[2].focus()}
  $('lang').onclick=()=>{en=!en;draw()}
  $('cursor').oninput=()=>jump(drill.read().side,Number($('cursor').value))
  for(const side of ['before','after']) $(side).onclick=()=>jump(side,0)
  for(const [button,delta] of [['prev',-1],['next',1]]) $(button).onclick=()=>{
    const s=drill.read()
    jump(s.side,s.index+delta)
  }
  draw()
})()
