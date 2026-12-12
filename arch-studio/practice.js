// Only observations reach the dialog before a choice is submitted. Keep the
// deck, inspected copy, score and original download in a short-lived session.
;(function (root) {
  'use strict'
  const modes = ['clean','axis','units','winding','degenerate']
  const labels = ['无故障','轴向错误','尺度错误','面绕序错误','面退化']
  const axis = vector => {
    if (!vector) return '—'
    const i = vector.findIndex(x=>Math.abs(x)>.999999)
    return i<0?'倾斜':(vector[i]>0?'+':'−')+'XYZ'[i]
  }
  function readings(report) {
    const [a,b] = report.key.vertices
    const edge = Math.hypot(...a.map((n,i)=>n-b[i]))
    return {Up:axis(report.axes.z),Depth:+report.depth.toFixed(4),
      Normal:axis(report.frontNormal),Edge:+edge.toFixed(4)}
  }
  function explanation(mode,r) {
    const v=readings(r)
    switch (mode) {
      case 'clean': return '读数与原件相同。五项检查均通过，正面法线指向外侧，底边仍有长度。'
      case 'axis': return '上方向从 +Z 变成 '+v.Up+'，纵深仍是 '+v.Depth+' m。样本绕 X 轴旋转了 −90°，文件头仍声明 Z 向上。'
      case 'units': return '纵深从 '+(+r.expectedDepth.toFixed(4))+' m 变成 '+v.Depth+' m。坐标放大了 1000 倍，单位声明未变。自动缩放让两块石头看起来一样大。'
      case 'winding': return '正面法线从 −Y 变成 '+v.Normal+'。反转正面顶点的次序后，法线朝内，'+r.defects.coDirected+' 条共边的使用方向也相同。'
      case 'degenerate': return '底边缩到 0 m，底面失去面积。前后两面各有一条零长度边，共 '+r.defects.degenerate.length+' 个退化面。表中“—”表示未给出有效法线。'
    }
  }
  function shuffle() {
    const order=[...modes]
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      const temp=order[i]
      order[i]=order[j]
      order[j]=temp
    }
    return order
  }
  function mount(snapshot) {
    const $ = id=>document.getElementById(id)
    const put = (id,value)=>{ $(id).textContent=String(value) }
    const dialog=$('practiceDialog'), title=$('practiceTitle')
    const submit=$('confirmGuess'), next=$('nextQuestion')
    const radios=modes.map((_,i)=>$('pick'+i))
    let session

    function clearResponse() {
      for (const radio of radios) { radio.checked=false; radio.disabled=false }
      submit.disabled=true
      submit.hidden=false
      next.hidden=true
      $('practiceResult').hidden=true
      for (const id of ['practiceVerdict','practiceReason','practiceSaved']) put(id,'')
    }
    function ask() {
      const {source,order,index} = session
      clearResponse()
      session.locked=false
      const copy=ArchMesh.inject(source.original,order[index])
      const report=ArchMesh.inspect(copy,source)
      session.report=report
      put('practiceTitle','OBJ 判断练习 · '+(index+1)+' / '+order.length)
      put('practiceContext','跨径 '+source.span+' m · 拱石 '+source.count+' 块。对照原件，根据局部图和读数选择一项。')
      $('practicePlot').innerHTML=ArchMesh.plot(report,{blind:true})
      for (const [id,n] of Object.entries(readings(report))) put('obs'+id,n)
      if (!dialog.open) dialog.showModal()
      dialog.scrollTop=0
      title.focus()
    }
    function start(source) {
      const ref=ArchMesh.inspect(source.original,source)
      for(const [id,n] of Object.entries(readings(ref))) put('ref'+id,n)
      session={source,order:shuffle(),index:0,score:0}
      ask()
    }
    $('practice').addEventListener('click',()=>start(snapshot()))
    for (const radio of radios) radio.addEventListener('change',()=>{
      if (session && !session.locked) submit.disabled=!radios.some(r=>r.checked)
    })
    // Number shortcuts are confined to the open modal. Native Tab, arrow
    // keys, Space, Escape, assistive shortcuts and composition remain untouched.
    dialog.addEventListener('keydown',event=>{
      if (!dialog.open || !session || session.locked || event.repeat || event.defaultPrevented ||
          event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !/^[1-5]$/.test(event.key)) return
      event.preventDefault()
      const selected=radios[Number(event.key)-1]
      for (const radio of radios) radio.checked=radio===selected
      selected.focus()
      submit.disabled=false
    })
    submit.addEventListener('click',()=>{
      const choice=radios.findIndex(r=>r.checked)
      if (!session || session.locked || choice<0 || submit.disabled) return
      session.locked=true
      const {report,order,index}=session
      const answer=report.ok?'clean':modes.find(name=>report.checks[name]===false)
      const correct=modes[choice]===answer
      if (correct) session.score++
      for (const radio of radios) radio.disabled=true
      submit.disabled=true
      submit.hidden=true
      const last=index===order.length-1
      const headline=correct?'判断正确 · '+labels[choice]:'你选了“'+labels[choice]+'”，正确答案是“'+labels[modes.indexOf(answer)]+'”'
      put('practiceVerdict',headline+(last?' · 本轮答对 '+session.score+' / '+order.length+' 题':''))
      put('practiceReason',explanation(answer,report))
      $('practicePlot').innerHTML=ArchMesh.plot(report)
      $('practiceResult').hidden=false
      put('nextQuestion',last?'再练一轮':'下一题')
      next.hidden=false
      $('practiceVerdict').focus()
    })
    next.addEventListener('click',()=>{
      if (!session || !session.locked) return
      if (++session.index===session.order.length) start(session.source)
      else ask()
    })
    $('saveOriginal').addEventListener('click',()=>{
      if (!session) return
      session.source.save()
      put('practiceSaved','已生成本轮原始 OBJ。')
    })
    dialog.addEventListener('close',()=>{
      if (dialog.open) return
      session=null
      clearResponse()
      $('practicePlot').innerHTML=''
      for(const key of ['Up','Depth','Normal','Edge']) put('obs'+key,'')
      $('practice').focus()
    })
  }
  root.ArchPractice={mount}
})(globalThis)
