'use strict'
const $ = s => document.querySelector(s)
const lesson = Replay.create()
let lang = 'zh', stage = 0, animation
const copy = {
  remote:['远端超时 · 同一份本地日志，能否直接重试？','Remote timeout · Can you retry on local evidence alone?'],
  triage:['回执排错 · 先选排查步骤，再回放日志','Receipt investigation · Choose checks, then replay the log'],
  diagnostic:['坏消息诊断 · 预测重试与死信，再逐条查看日志','Malformed message · Predict retries and inspect the log'],
  special:['确认丢失 · 两轮限时判断，每轮 60 秒','Lost acknowledgement · Two 60-second rounds'],
  private:['离线练习 · 不录音','Offline · No recording'],
  export:['导出复盘','Export review'],
  title:['十分钟技术面试','Ten-minute interview'],
  fixture:['合成情境','Test fixture'],follow:['展开面试官追问','Show follow-up question'],
  example:['示范回放','Sample replay'],hint:['先说出你的判断，再对照两版示范。','Answer aloud first. Then compare the two scripted answers.'],
  draft:['01　初答','01　First attempt'],edit:['02　改答','02　Revised answer'],limit:['证据边界','Evidence limit'],
  reset:['重练本题','Start over'],review:['回答自查','Self-review'],honest:['只勾选刚才讲清的内容。','Tick only what you explained aloud.'],
  confirm:['确认本题自评','Confirm self-review'],
  foot:['三个方向各有 10 分钟。切题会暂停计时，重练会清空本题记录。刷新即清空全部练习，导出仅含当前方向。','Each track has ten minutes. Switching questions pauses the timer. Start over clears this question. Refresh clears all practice. Exports cover the selected track only.']
}
const t = (zh,en) => lang === 'zh' ? zh : en
function button(parent,text,active,action) {
  const el = document.createElement('button')
  el.textContent = text
  el.setAttribute('aria-pressed',active)
  el.onclick = action
  parent.append(el)
  return el
}
function menu() {
  const {role,index,rows} = lesson.read()
  $('#roles').replaceChildren()
  $('#roles').setAttribute('aria-label', t('岗位方向','Track'))
  Replay.roles.forEach((r,i) => button($('#roles'),Replay.names[lang][i],role===r,() => {
    if (r!==role) select(r,0)
  }))
  $('#steps').replaceChildren()
  rows.forEach((row,i) => {
    const el = button($('#steps'),'',index===i,() => { if(i!==index) select(role,i) })
    const no = document.createElement('span')
    no.textContent = row.reviewed ? '✓' : '0'+(i+1)
    el.append(no, Replay.grades[lang][i])
    const mins = document.createElement('small')
    mins.textContent = Replay.seconds[i]/60+t(' 分钟',' min')
    el.append(mins)
    el.setAttribute('aria-label', [Replay.grades[lang][i],mins.textContent,row.reviewed?t('已确认','Reviewed'):t('待确认','Open')].join(' '))
  })
}
function timer() {
  const s = lesson.read()
  const total = Replay.seconds[s.index]
  const expired = s.left === 0
  $('#time').textContent = Replay.clock(s.left)
  $('#dial').style.setProperty('--arc', (s.left/total*360)+'deg')
  $('#budget').textContent = t('本题限时 ','Budget ')+ Replay.clock(total)
  $('#state').textContent = expired?t('时间到，请自查','Time to review'):s.running?t('口述中','Speaking'):
    s.current.elapsed?t('已暂停','Paused'):t('准备作答','Ready')
  $('#toggle').textContent = expired?t('计时结束','Time up'):s.running?t('暂停','Pause'):
    s.current.elapsed?t('继续计时','Resume'):t('开始计时','Start timer')
  $('#toggle').disabled = expired
}
function compare() {
  $('#hint').hidden = stage!==0
  $('#pair').hidden = !stage
  $('#revision').hidden = stage!==2
  $('#play').textContent = [t('▶  对照初答与改答','▶  Compare answers'),t('立即看改答','Show revision'),t('↻  再放一次','↻  Replay')][stage]
  if (stage===2) lesson.reveal()
}
function checkStatus() {
  const {current,rows} = lesson.read()
  $('#checked').textContent = current.reviewed?t('已确认','Confirmed'):t('待确认','Open')
  $('#note').textContent = t('本方向已确认 ','Reviewed ')+rows.filter(x => x.reviewed).length+' / 3'
}
function draw() {
  const {role,index,current} = lesson.read()
  const entry = QuestionBank[role][index], q = entry[lang]
  document.documentElement.lang = t('zh-CN','en')
  document.title = 'Interview Replay · '+q.title
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(...copy[el.dataset.t]) })
  $('#language').textContent = t('English','中文')
  $('#remoteLink').href = t('remote.html','remote.html#en')
  $('#triageLink').href = t('triage.html','triage.html#en')
  $('#poisonLink').href = t('poison.html','poison.html#en')
  $('#caseLink').href = t('ack.html','ack.html#en')
  $('#badge').textContent = Replay.grades[lang][index]+' · '+entry.id
  $('#position').textContent = '0'+(index+1)+' / 03'
  $('#topic').textContent = q.title
  for (const name of ['ask','fixture','follow','before','after','limit']) $('#'+name).textContent = q[name]
  $('#list').replaceChildren()
  q.checks.forEach((text,i) => {
    const row = document.createElement('label'), box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = current.checks[i]
    box.onchange = () => { lesson.mark(i,box.checked); checkStatus(); menu() }
    row.append(box,text)
    $('#list').append(row)
  })
  $('#next').textContent = index===2?t('导出此方向复盘 ↓','Export this track ↓'):t('下一题 →','Next question →')
  menu(); timer(); compare(); checkStatus()
}
function select(r,i) {
  lesson.select(r,i)
  clearTimeout(animation)
  stage = 0
  $('#probe').open = false
  draw()
  window.scrollTo(0,0)
}
function exportReview() {
  lesson.pause()
  timer()
  const snapshot = lesson.read()
  const file = new Blob([Replay.report(snapshot, QuestionBank, lang)], {type:'text/markdown;charset=utf-8'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'replay-'+snapshot.role+'-'+lang+'.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 3000)
}
$('#play').onclick = () => {
  clearTimeout(animation)
  lesson.pause()
  timer()
  stage = stage===1 ? 2 : 1
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) stage = 2
  compare()
  if (stage===1) animation = setTimeout(() => { stage=2; compare() },2200)
}
$('#language').onclick = () => { lang = t('en','zh'); draw() }
$('#toggle').onclick = () => { lesson.toggle(); timer() }
$('#reset').onclick = () => { lesson.reset(); const s = lesson.read(); select(s.role,s.index) }
$('#confirm').onclick = () => { lesson.review(); menu(); checkStatus(); timer() }
$('#next').onclick = () => {
  const {role,index} = lesson.read()
  if (index<2) select(role,index+1)
  else exportReview()
}
$('#export').onclick = exportReview
document.addEventListener('visibilitychange',() => { if (document.hidden) {lesson.pause();timer()} })
draw()
setInterval(timer,250)
