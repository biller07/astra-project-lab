// Bundled with the standalone player. The three verdicts use its frozen input.
;(() => {
  const eventTime = kind => q.after.events.find(e => e.kind === kind).time
  const questions = [
    {
      title:'只有文件名和大小，你能确认两份潮位表的内容相同吗？',
      facts:[['上次保存',r.sameSize.name + ' · ' + r.sameSize.bytes + ' 字节'],
             ['本次保存',r.sameSize.name + ' · ' + r.sameSize.bytes + ' 字节']],
      choices:['可以，同名同大小就足够','不能，需要比较内容或完整摘要','不能，两次保存的内容一定不同'],
      correct:r.sameSize.before==='uncertain'?1:0,
      why:'两份文件大小一致，逐字节核对却发现 '+r.sameSize.changedBytes+' 个字节有变化。首个观测值从 '+r.sameSize.values.join(' 变为 ')+' 厘米。完整 SHA-256 能识别这次改动，单凭摘要无法推断改了几个字节。',
      brief:'同名同大小仍需验证内容'
    },
    {
      title:'更正公告没有写时区，应该提醒用户哪个具体时刻？',
      facts:[['原公告',d.sample.original.replace('T',' ').replace('+',' UTC+')],
             ['更正公告',d.sample.correction.replace('T',' ')+' · 时区未标明']],
      choices:['保留 10 日原定时刻','使用 12 日 20:00，沿用 UTC+08:00','先标为待核对，暂停精确提醒'],
      correct:d.sample.gold===null?2:0,
      why:'更正已取代原公告，缺少时区就无法确定唯一时刻。规则修订后，'+d.unknown+' 条证据不足的样本中，误报从 '+d.before.unsupported+' 次降到 '+d.after.unsupported+' 次。这组数据已用于调试，只能验证固定样本。',
      brief:'新公告未给时区，保留未知'
    },
    {
      title:'首次写入已成功。重试时若按同一个消息编号去重，最终写入几次？',
      facts:[['第 '+eventTime('apply')+' 秒','M1 写入成功'],['第 '+eventTime('timeout')+' 秒','确认超时'],
             ['第 '+eventTime('retry')+' 秒','重新投递 M1']],
      choices:['1 次，第二次处理会跳过已写入的消息','2 次，每次处理都必须写入','0 次，超时会撤销首次写入'],
      correct:q.after.writes-1,
      why:'等待确认超时并不能证明首次写入失败。这个模拟器在第 '+eventTime('dedup')+' 秒识别重复编号，两轮各处理 '+q.after.attempts+' 次，写入从 '+q.before.writes+' 次降为 '+q.after.writes+' 次。',
      brief:'重试时根据消息编号去重'
    }
  ]
  const results=[]
  let index=0,after=true
  function heading(text){
    $('prompt').textContent=text
    $('prompt').focus({preventScroll:true})
    window.scrollTo(0,0)
  }
  function ask(){
    const item=questions[index]
    $('step').textContent='0'+(index+1)+' / 03   ·   '+chapters[index+1][1]
    $('review').hidden=$('summary').hidden=true
    $('facts').hidden=$('answers').hidden=false
    $('facts').replaceChildren()
    $('answers').replaceChildren()
    for(const [key,value] of item.facts){
      const group=document.createElement('div')
      const label=document.createElement('span'),datum=document.createElement('strong')
      label.textContent=key
      datum.textContent=value
      group.append(label,datum)
      $('facts').append(group)
    }
    item.choices.forEach((choice,i)=>{
      const b=document.createElement('button'),key=document.createElement('b')
      key.textContent='ABC'[i]
      b.append(key,choice)
      b.onclick=()=>{
        const correct=i===item.correct
        results.push(correct)
        $('answers').hidden=$('facts').hidden=true
        $('review').hidden=false
        $('advance').textContent=index<questions.length-1?'下一题 →':'查看复盘 →'
        $('why').textContent=(correct?'':'你的选择是「'+choice+'」。')+item.why
        heading((correct?'判断正确 · ':'再看证据 · ')+item.brief)
        showStill(true)
      }
      $('answers').append(b)
    })
    heading(item.title)
  }
  function showStill(isAfter){
    after=isAfter
    const at=chapters[index+1][0]+(after?168:72)
    const result=draw($('still').getContext('2d'),input,at)
    $('compare').textContent=after?'看变化前':'看变化后'
    $('evidence').textContent=(after?'变化后':'变化前')+' · 第 '+(at+1)+' 帧　'+result.caption
  }
  function begin(){
    seek(0)
    index=results.length=0
    $('recap').replaceChildren()
    $('why').textContent=''
    $('player').hidden=true
    $('practice').hidden=false
    ask()
  }
  $('compare').onclick=()=>showStill(!after)
  $('advance').onclick=()=>{
    index++
    if(index<questions.length)return ask()
    $('review').hidden=true
    $('summary').hidden=false
    $('step').textContent='复盘 · 3 组合成样例'
    heading('本轮答对 '+results.filter(Boolean).length+' / '+questions.length+' 题')
    results.forEach((right,i)=>{
      const li=document.createElement('li')
      li.textContent=(right?'答对 · ':'再练 · ')+questions[i].brief
      $('recap').append(li)
    })
  }
  $('again').onclick=begin
  $('leave').onclick=()=>{location.hash='replay'}
  function mode(){
    if(location.hash==='#predict')return begin()
    if($('practice').hidden)return
    results.length=0
    for(const id of ['recap','why','prompt'])$(id).replaceChildren()
    $('practice').hidden=true
    $('player').hidden=false
    seek(0)
    $('play').focus()
  }
  window.addEventListener('hashchange',mode)
  mode()
})()
