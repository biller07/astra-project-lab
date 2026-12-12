// All scene state is a pure function of a frame number and the pinned inputs.
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.V3Film = api
})(globalThis, function () {
  'use strict'
  const fps = 24, frames = 720, width = 1280, height = 720
  const chapters = [
    [0, '开场'], [60, '文件比对'], [252, '日期更正'], [444, '消息重试'], [636, '复验结果']
  ]
  const cues = [
    [0, '用三组合成样例，复验 V3 的变化。'],
    [60, '两份潮位表同名、同样大，单看这些无法判断内容。'],
    [156, '比对完整摘要后，找到了只差一个字节的改动。'],
    [252, '截止日已经更正，旧规则却仍报出原来的 10 日。'],
    [348, '新日期缺少时区。新版保留未知，不再沿用旧日期。'],
    [444, '第一笔写入已成功，确认丢失后，重试又写了一次。'],
    [540, '加上去重，同一条消息处理两次，只写入一次。'],
    [636, '这些结果仅对应本次合成样例和固定回归集。']
  ]
  const scenes = ['开场','Receipt Lens','Deadline Lab','Queue Clinic × Interview Replay','复验结果']
  const clamp = n => Math.max(0, Math.min(1,n))
  const ease = n => 1-Math.pow(1-clamp(n),3)
  const pick = (array,f) => array.reduce((i,c,j)=>f>=c[0]?j:i,0)
  function state(input, frame) {
    const f = Math.max(0, Math.min(frames-1, Math.floor(frame)))
    const scene=pick(chapters,f), local=f-chapters[scene][0]
    const phase=local<96?'before':'after'
    const item=[null,input.receipt,input.deadline,input.queue,null][scene]
    return {f,scene,local,phase,since:local%96,caption:cues[pick(cues,f)][1],
      metric:item?item[phase]:null}
  }
  const ink='#0d2025', white='#f5f6ec', quiet='#a2bcb9', grid='#2a444a'
  const mint='#89f2c4', amber='#ffc58b', sky='#94ccff', panel='#142d34', grey='#375458'
  const sans='"Avenir Next","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
  const mono='ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace'
  function draw(ctx,input,frame) {
    const s=state(input,frame), {f,scene,local,since,metric}=s
    const after=s.phase==='after', accent=after?mint:amber
    const c=ctx
    c.save()
    c.lineJoin='round'
    c.lineCap='round'
    function box(x,y,w,h,r,fill,stroke) {
      c.beginPath()
      c.roundRect(x,y,w,h,r)
      if (fill) {c.fillStyle=fill;c.fill()}
      if (stroke) {c.lineWidth=1.5;c.strokeStyle=stroke;c.stroke()}
    }
    function line(points,color,weight=2) {
      c.beginPath()
      points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
      c.strokeStyle=color;c.lineWidth=weight;c.stroke()
    }
    function dot(x,y,r,color) {
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
    }
    function text(str,x,y,size,color=white,weight=550,align='left',font=sans) {
      c.font=weight+' '+size+'px '+font
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
      c.fillText(String(str),x,y)
    }
    function layer(opacity,x,y,fn) {
      c.save();c.globalAlpha*=clamp(opacity);c.translate(x,y);fn();c.restore()
    }
    function check(x,y,r,color) {
      line([[x-r,y],[x-r*.25,y+r*.7],[x+r,y-r*.75]],color,r*.31)
    }
    function arrow(x,y,length,color,w=3) {
      line([[x,y],[x+length,y]],color,w)
      line([[x+length-10,y-10],[x+length,y],[x+length-10,y+10]],color,w)
    }
    function symbol(id,x,y,scale,color) {
      c.save();c.translate(x,y);c.scale(scale,scale)
      if(id===0) {
        line([[-26,-33],[8,-33],[26,-15],[26,33],[-26,33],[-26,-33]],color,4)
        line([[8,-32],[8,-15],[25,-15]],color,4)
        for(let j=0;j<2;j++) {
          line([[-12+j*15,-3],[-16+j*15,21]],color,3)
          line([[-20,4+j*10],[11,4+j*10]],color,3)
        }
      } else if(id===1) {
        c.lineWidth=4;c.strokeStyle=color;c.beginPath();c.roundRect(-33,-25,66,55,8);c.stroke()
        line([[-32,-8],[32,-8]],color,4)
        for (const px of [-17,17]) line([[px,-33],[px,-18]],color,5)
        check(1,10,10,color)
      } else {
        for (const [px,py] of [[-25,-20],[25,-20],[25,20],[-25,20]]) dot(px,py,6,color)
        line([[-25,-20],[25,-20],[25,20],[-25,20]],color,4)
        line([[-15,10],[-25,20],[-15,30]],color,4)
      }
      c.restore()
    }
    function background() {
      c.fillStyle=ink;c.fillRect(0,0,width,height)
      const glow=c.createRadialGradient(1060,0,12,1060,0,840)
      glow.addColorStop(0,'#193b3d');glow.addColorStop(1,ink)
      c.fillStyle=glow;c.fillRect(0,0,width,height)
      for (let i=0;i<3;i++) {
        const h=[13,24,35][i]
        box(62+10*i,62-h,6,h,3,mint)
      }
      text('ASTRA  PROJECT  LAB',106,47,20,white,700)
      text('/',354,47,20,quiet)
      text('V3 复验',379,47,20,mint,650)
      text('合成样例',1045,47,19,quiet,500,'right')
      dot(1070,47,3,quiet)
      text(input.commit.slice(0,7),1218,47,20,quiet,500,'right',mono)
      line([[64,87],[1216,87]],grid,1.5)
    }
    function caption() {
      text(s.caption,640,632,30,white,550,'center')
      for (let j=0;j<chapters.length;j++) {
        const start=chapters[j][0],end=chapters[j+1]?.[0]??frames
        const x=64+start/frames*1152,w=(end-start)/frames*1152-6
        box(x,685,w,5,2.5,grey)
        const p=clamp((f+1-start)/(end-start))
        if (p) box(x,685,Math.max(w*p,1),5,2.5,mint)
      }
    }
    function opener() {
      const enter=ease(local/13)
      layer(1,0,18*(1-enter),()=>{
        text('同一组样例，再测一次',640,216,68,white,750,'center')
        text('文件比对    /    日期更正    /    消息重试',640,302,29,quiet,500,'center')
      })
      for(let i=0;i<2;i++) {
        const x=414+300*i
        line([[x,452],[x+152,452]],grey,2)
        dot(x+152*clamp((local-6-i*10)/23),452,5,mint)
      }
      for(let i=0;i<3;i++){
        const progress=ease((local-4*i)/15)
        const x=340+i*300
        const tone=[mint,sky,amber][i]
        layer(.72+.28*progress,x,452+(1-progress)*16,()=>{
          dot(0,0,73,panel)
          c.beginPath();c.arc(0,0,73,-Math.PI/2,-Math.PI/2+Math.PI*2*progress)
          c.strokeStyle=tone;c.lineWidth=2;c.stroke()
          symbol(i,0,0,1.02,tone)
        })
      }
    }
    function head(title,beforeName,afterName) {
      text('0'+scene+'   /   '+scenes[scene],64,133,23,mint,600)
      text(title,62,200,45,white,710)
      const active=after?1:0
      const slide=ease((local-91)/10)
      box(863,157,353,57,28,'#10262c',grey)
      box(868+171*slide,162,172,47,24,accent)
      ;[beforeName,afterName].forEach((name,i)=>text(name,954+i*171,186,21,active===i?ink:quiet,650,'center'))
      box(64,258,700,310,24,panel,grey)
      box(784,258,432,310,24,after?'#b4f2d6':'#ffcf9f')
    }
    function score(label,count,denom,unit) {
      text(label,824,310,26,ink,640)
      const pop=ease(since/12)
      layer(.6+.4*pop,0,9*(1-pop),()=>{
        text(count,822,408,104,ink,750)
        c.font='750 104px '+sans
        const right=822+c.measureText(String(count)).width
        text(denom?' / '+denom+' '+unit:' '+unit,right+4,433,31,'#395049',600)
      })
    }
    function files() {
      const {sameSize:sample,total}=input.receipt
      head('同名、同样大，内容一样吗？','无摘要','有摘要')
      for(let i=0;i<2;i++) {
        const y=322+93*i
        symbol(0,115,y,.59,i?mint:sky)
        text(i?'后次':'前次',157,y-14,19,quiet)
        text(sample.name,157,y+16,25,white,650)
        text(sample.bytes+' B',326,y+3,23,white,600,'left',mono)
        if(after) {
          text('SHA-256 摘要前缀',495,y-16,17,quiet)
          const count=Math.floor(12*ease((since-i*3)/16))
          text(sample.sha256[i].slice(0,count)+'…',495,y+15,22,i?mint:sky,600,'left',mono)
        } else {
          text('未记录摘要',495,y+2,22,quiet,500)
        }
      }
      line([[94,369],[732,369]],grey,1.5)
      box(89,474,650,69,14,'#0c2328')
      if(after) {
        check(127,509,11,mint)
        text('内容变化',153,509,23,mint,650)
        text('首个观测值',365,509,19,quiet)
        text(sample.values[0],488,509,24,white,630)
        arrow(547,509,34,quiet)
        text(sample.values[1]+' 厘米',601,509,24,mint,650)
      } else {
        text('?',128,510,29,amber,700,'center')
        text('无法判断内容是否相同',154,509,24,amber,630)
      }
      score('无法确认的路径',metric.uncertain,total,'条')
      metric.states.forEach((status,i)=>{
        const x=824+60*i
        const pending=status==='uncertain'
        const lift=7*Math.sin(Math.PI*clamp((since-i*5-6)/12))
        box(x,493-lift,49,44,9,pending?ink:'#ffffff77')
        text(({uncertain:'?',same:'同',changed:'变',missing:'−',added:'+'})[status],x+24.5,516-lift,pending?24:19,pending?white:ink,650,'center')
      })
    }
    function dates() {
      const {sample,total,unknown}=input.deadline
      head('截止日有更正，旧日期还算吗？','原规则','修订规则')
      for(let i=0;i<2;i++) {
        const x=100+i*350, d=i?sample.correction:sample.original
        text(i?'更正通知':'原通知 · '+d.slice(0,4)+' 年',x,307,21,quiet)
        text(Number(d.slice(5,7))+' 月 '+Number(d.slice(8,10))+' 日',x,365,40,i?white:quiet,680)
        text(d.slice(11,16)+(i?'   时区缺失':'   UTC+08:00'),x,421,22,i?amber:quiet,600)
      }
      arrow(331,363,78,grey,4)
      if (after) line([[96,366],[96+172*ease(since/12),366]],amber,4)
      box(89,474,650,69,14,'#0c2328')
      text('输出',116,510,21,quiet)
      text(after?'未知，需补充时区':'仍采用 1 月 10 日',200,509,24,accent,650)
      text('未知样例误报 '+metric.unsupported+' / '+unknown,704,510,21,accent,650,'right')
      score('匹配数 · 固定更正组',metric.correct,total,'份')
      metric.matches.forEach((match,i)=>{
        const lift=6*Math.sin(Math.PI*clamp((since-i*2-6)/10))
        const x=824+44*(i%8),y=475+35*Math.floor(i/8)-lift
        box(x,y,37,29,7,match?ink:'#ffffff7a')
        if (match) check(x+18.5,y+14,7.8,mint)
        else {
          line([[x+14,y+10],[x+23,y+19]],ink,2.6)
          line([[x+23,y+10],[x+14,y+19]],ink,2.6)
        }
      })
    }
    function queue() {
      head('消息重试，会再写一次吗？','未去重','退避并去重')
      const events=metric.events
      const key=events.filter(e=>['apply','timeout','retry','dedup'].includes(e.kind))
      const labels=['首次写入','确认超时','再次投递',after?'跳过写入':'重复写入']
      text('消息 '+events[0].id+'   /   模拟事件顺序',98,308,22,quiet)
      const reveal=clamp(since/53)*3
      const xs=[153,325,497,669]
      line([[153,388],[669,388]],grey,4)
      line([[153,388],[153+172*reveal,388]],accent,4)
      key.forEach((event,i)=>{
        const on=i<=reveal
        const color=i===1?amber:i===3?accent:mint
        const x=xs[i]
        dot(x,388,22,on?color:grey)
        if(on){
          if (i===1) text('!',x,390,25,ink,750,'center')
          else if(i===2) arrow(x-10,388,20,ink,2.8)
          else if(i===3&&after) line([[x-9,388],[x+9,388]],ink,3)
          else if(i===3) text('!',x,390,25,ink,750,'center')
          else check(x,388,10,ink)
        }
        text(labels[i],x,449,22,on?white:quiet,610,'center')
        text('第 '+event.time+' 秒',x,489,21,on?color:quiet,500,'center')
      })
      text('横轴按事件排列，间距不代表时长',98,536,18,quiet,500)
      score('实际写入',metric.writes,null,'次')
      line([[824,474],[1175,474]],'#172e3140',1.5)
      text('处理 '+metric.attempts+' 次',824,517,23,ink,610)
      text(after?'拦下重复写入':'发生重复写入',1175,517,21,ink,600,'right')
    }
    function ending() {
      text('复验结果',64,161,46,white,720)
      text('Astra Project Lab  1.1.0',1216,165,23,quiet,550,'right')
      const r=input.receipt,d=input.deadline,q=input.queue
      const rows=[
        ['无法确认的路径',r.before.uncertain,r.after.uncertain,'条','共 6 条路径'],
        ['更正组匹配',d.before.correct,d.after.correct,'份','固定复测 16 份'],
        ['实际写入',q.before.writes,q.after.writes,'次','同一消息处理 2 次']
      ]
      rows.forEach(([label,a,b,unit,note],i)=>{
        const y=274+i*112
        const p=ease((local-i*3)/12)
        layer(.45+.55*p,22*(1-p),0,()=>{
          box(64,y-47,1152,94,17,panel,grid)
          symbol(i,121,y,.6,[mint,sky,amber][i])
          text(label,182,y,28,white,640)
          text(a,581,y,39,amber,700,'right')
          arrow(621,y,89,quiet,3)
          text(b+' '+unit,752,y,34,mint,700)
          text(note,1170,y,23,quiet,500,'right')
        })
      })
    }
    background()
    if(scene===0) opener()
    else if(scene===4) ending()
    else {
      const entrance=ease(local/10)
      layer(.52+.48*entrance,0,(1-entrance)*18,()=>[null,files,dates,queue][scene]())
    }
    caption()
    c.restore()
    return s
  }
  return {fps,frames,width,height,chapters,cues,state,draw}
})
