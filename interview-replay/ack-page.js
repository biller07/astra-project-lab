'use strict'
;(() => {
  const $ = id => document.getElementById(id)
  const run = AckDrill.create(AckTrace)
  let english = location.hash==='#en', sample = null, displayed
  const t = (zh,en) => english ? en : zh
  const policy = i => i<2 ? t('修正前','Before') : t('修正后','After')
  const claim = i => i%2===0 ? t('重复处理','Repeated processing') : t('重复写入','Repeated write')
  const yn = v => v===null ? t('未答','Blank') : v ? t('是','Yes') : t('否','No')
  function add(parent,tag,text,cls='') {
    const el = document.createElement(tag)
    el.className = cls
    if (text) el.textContent = text
    parent.append(el)
    return el
  }
  const buttons = []
  function choices(s) {
    const round = s.phase==='second'?1:0
    const active = ['first','second'].includes(s.phase)
    const current = s.answers[round]
    buttons.forEach(({node,i,v}) => {
      node.disabled = !active
      node.setAttribute('aria-pressed',String(current[i]===v))
    })
    $('advance').disabled = active && current.includes(null)
    $('tip').textContent = active ?
      t('已选 ','Selected ')+current.filter(x=>x!==null).length+t(' / 4。选齐可提前交卷，超时保留空项。',' / 4. Submit when complete. At time up, blanks stay blank.') :
      t('开始后先口述原因，再为每个判断选“是”或“否”。','Start the round, explain aloud, then choose Yes or No for each claim.')
  }
  function matrix(s) {
    $('matrix').replaceChildren()
    buttons.length = 0
    for (let i=0;i<4;i++) {
      const row = add($('matrix'),'div',null,'pick')
      const label = add(row,'span')
      add(label,'b',policy(i))
      label.append(claim(i))
      for (const v of [true,false]) {
        const node = add(row,'button',yn(v))
        node.setAttribute('aria-label',[policy(i),claim(i),yn(v)].join(' · '))
        node.onclick = () => {
          run.pick(i,v)
          const next = run.read()
          if (next.phase!==displayed) render()
          else choices(next)
        }
        buttons.push({node,i,v})
      }
    }
    choices(s)
  }
  function logs() {
    $('lanes').replaceChildren()
    for (const [k,events] of [AckTrace.before,AckTrace.after].entries()) {
      const lane = add($('lanes'),'div',null,'lane')
      add(lane,'strong',policy(2*k)+' · '+events[0].id)
      for(const {time,kind} of events) {
        const cls = ['start','apply'].includes(kind)?'count':kind==='dedup'?'skip':''
        add(lane,'code',time+'s  '+kind,cls)
      }
    }
  }
  function results(s) {
    $('resultTitle').textContent = sample ? t('合成演示 · 两轮选择','Scripted example · Two rounds') : t('两轮判断与事件依据','Two rounds and the evidence')
    $('deadlines').textContent = sample ? t('以下选择为固定示例，未使用你的作答。','Preset choices only. No answers from your session.') :
      s.expired.map((v,i)=>t('第 '+(i+1)+' 轮','Round '+(i+1))+' · '+(v?t('到时锁定','Time up'):t('主动提交','Submitted'))).join('　')
    $('comparison').replaceChildren()
    s.results.forEach(({kind,times,first,second,repeat},i)=>{
      const row = add($('comparison'),'div',null,'result')
      const head = add(row,'div',null,'result-head')
      add(head,'b',policy(i)+' · '+claim(i),'policy')
      add(head,'code',kind+' × '+times.length+'  ('+times.map(n=>n+'s').join(', ')+')')
      const line = add(row,'div',null,'choices')
      for (const [j,v] of [first,second].entries()) {
        const verdict = v===null ? '' : v===repeat ? ' ✓' : ' ×'
        add(line,'span',t('第 '+(j+1)+' 轮 ','R'+(j+1)+' ')+yn(v)+verdict,
          v===null?'':v===repeat?'match':'miss')
      }
      add(line,'strong',t('日志 ','Log ')+yn(repeat))
    })
    $('why').textContent = t('同一 M1 的 start 两边各两次。修正后第 5 秒仍重新处理，第 6 秒 dedup 跳过写入，只留下第 1 秒的 apply。退避改变重试时间，幂等检查避免了第二次业务写入。',
      'M1 starts twice under both policies. After the fix, processing restarts at 5s. At 6s dedup skips the write, leaving only the 1s apply. Backoff delays the retry. The idempotency check prevents a second write.')
  }
  function clock(s) {
    $('seconds').textContent = s.left===60?'01:00':'00:'+String(s.left).padStart(2,'0')
  }
  function render() {
    const s = sample || run.read()
    displayed = s.phase
    const {phase} = s
    const active = phase==='first'||phase==='second'
    document.documentElement.lang = english?'en':'zh-CN'
    $('lang').textContent = t('English','中文')
    $('title').textContent = t('确认丢失后，哪些动作重复了？','Lost acknowledgement. What happened twice?')
    document.title = 'Interview Replay · '+$('title').textContent
    $('scenario').textContent = t('队列收到一条 M1。消费者写入成功，第一次确认丢失。队列在第 3 秒超时。请在两种策略下分别判断，M1 是否被重复处理、业务是否被重复写入。',
      'One M1 arrives. The first write succeeds but its acknowledgement is lost. The queue times out at 3s. Under each policy, did processing repeat? Did the business write repeat?')
    $('policy0').textContent = t('修正前　立即重投，每次处理都写入。','Before　Retry immediately. Write on every attempt.')
    $('policy1').textContent = t('修正后　等 2 秒再重投，按 M1 检查业务是否已生效。','After　Wait two seconds to retry. Check the business effect by M1.')
    $('phase').textContent = {
      ready:t('先预测，再用日志复核','Predict, then check the log'),
      first:t('第一轮 · 不看日志','Round 1 · Prediction'),
      review:t('第一轮已锁定 · 读日志','Round 1 locked · Read the log'),
      second:t('第二轮 · 对照事件重答','Round 2 · Use the events'),
      done:sample?t('合成回放 · 不计时','Scripted replay · Untimed'):t('两轮已锁定','Both rounds locked')
    }[phase]
    $('prompt').textContent = {
      ready:t('每轮限时 60 秒，两轮之间读日志不计时。','Two 60-second rounds with untimed log review.'),
      first:t('说出超时能证明什么，再做四个判断。','Explain what a timeout proves. Make four choices.'),
      review:t('按列读完日志，找出重试后的事件。准备好再开始第二轮。','Read each column and find the events after retry. Start round two when ready.'),
      second:t('引用发生秒数，区分处理次数与写入次数。','Cite timestamps for processing attempts and writes.'),
      done:t('✓ 与日志一致　× 与日志不符。请解释第 6 秒的事件。','✓ agrees with the log, × disagrees. Explain the event at 6s.')
    }[phase]
    $('demo').hidden = phase!=='ready'
    $('demo').textContent = t('看合成示范','View scripted example')
    $('seconds').hidden = !active
    clock(s)
    $('advance').textContent = active ? t('提交本轮','Submit round') : phase==='ready' ?
      t('开始第一轮','Start round 1') : phase==='review' ? t('开始第二轮','Start round 2') : t('重新练习','New attempt')
    $('advance').disabled = false
    $('decision').hidden = !(active||phase==='ready')
    $('outcome').hidden = phase!=='done'
    $('evidence').hidden = phase==='first'||phase==='ready'
    $('question').textContent = t('M1 是否发生过以下情况？','Did this happen to M1?')
    if (!$('decision').hidden) matrix(s)
    else $('matrix').replaceChildren()
    $('logtitle').textContent = t('模拟事件 · Queue Clinic','Simulation log · Queue Clinic')
    $('logtip').textContent = t('两列各按发生顺序排列，同行时刻可以不同。','Read downward. Times across columns may differ.')
    $('keys').textContent = t('start 开始处理 · apply 业务写入 · retry 重投 · dedup 跳过写入 · ack 收到确认','start = processing begins · apply = write · retry = redelivery · dedup = skipped write · ack = acknowledged')
    if (!$('evidence').hidden) logs()
    else $('lanes').replaceChildren()
    if (s.results) results(s)
    else {
      $('comparison').replaceChildren()
      for (const key of ['why','resultTitle','deadlines']) $(key).textContent = ''
    }
    $('privacy').textContent = t('只在本页内存保留选项。无录音，刷新清空。计时中离开页面仍计时。日志来自串行模拟，不能证明真实并发行为。',
      'Choices exist only in this page’s memory. No audio. Refresh clears the exercise. The clock runs in the background. This serial trace cannot establish real concurrency behaviour.')
  }
  $('advance').onclick = () => {
    if (displayed==='done') { sample=null; run.reset() }
    else if (displayed==='first'||displayed==='second') run.submit()
    else run.start()
    render()
  }
  $('demo').onclick = () => { sample=AckDrill.demo(AckTrace); render() }
  $('lang').onclick = () => { english=!english; render() }
  setInterval(()=>{
    if (displayed!=='first' && displayed!=='second') return
    const s=run.read()
    if (s.phase!==displayed) render()
    else clock(s)
  },200)
  render()
})()
