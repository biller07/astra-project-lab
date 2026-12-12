// Timeline positions are integer frames. Each section can be visited independently.
;(function(root){
  'use strict'
  const fps=24,seconds=42,frames=fps*seconds
  const parts=[
    [0,'开场','保存一张牡丹瓷观赏卡，过几天还能接着转吗？'],
    [4,'保存','1.1.0 网页能把视角存进 PNG，还不能读回。'],
    [8,'预览','在 1.2.0 导览里选中这张原卡，先在本机预览。'],
    [12,'取消','按 Esc 取消。眼前这朵胭脂粉，连角度都没变。'],
    [16,'应用','再选同一张卡，点「应用视角」，青瓷绿回来了。'],
    [20,'转动','连按八次左方向键，花瓣转过来，仰角始终是 46°。'],
    [25,'低角度','换一张分层卡。它的仰角比导览滑块下限还低。'],
    [30,'反例','1.2.0 发布前的测试发现，按左方向键会把仰角抬到 4°。'],
    [35,'复验','正式版按一次左方向键。方位变了，仰角仍是 0.065 弧度。'],
    [39,'收尾','留好原始 PNG，下一次就能从这个视角继续看。']
  ].map(([at,label,line])=>({at:at*fps,label,line}))
  const rad=n=>n*180/Math.PI
  const deg=(n,d=2)=>rad(n).toFixed(d)+'°'
  const clamp=v=>Math.max(0,Math.min(1,v))
  const smooth=v=>(v=clamp(v),v*v*(3-2*v))
  function frame(index,data){
    const n=Math.max(0,Math.min(frames-1,Math.floor(index)))
    const id=parts.findLastIndex(p=>p.at<=n)
    const part=parts[id],elapsed=(n-part.at)/fps
    const progress=(n-part.at)/((parts[id+1]?.at??frames)-part.at-1)
    const {celadon:c,low:l}=data.runs
    let pose=c.input.view
    let turns=0
    // Smooth transitions are illustrations between actual keyboard samples.
    if(id===0||id===9){
      const u=id===0?1-smooth(progress):smooth(progress)
      pose={...pose,yaw:pose.yaw+(c.turned.view.yaw-pose.yaw)*u}
    }else if(id===3)pose=data.start.view
    else if(id===5){
      const t=clamp((elapsed-.45)/3.65)*8
      const i=Math.floor(t),a=i?c.turns[i-1].yaw:pose.yaw,b=c.turns[Math.min(i,7)].yaw
      turns=Math.round(t)
      pose={...pose,yaw:a+(b-a)*smooth(t-i)}
    }else if(id>=6&&id<=8){
      pose=l.input.view
      if(id===8){
        const k=smooth((elapsed-.55)/1.2)
        turns=Math.round(k)
        pose={...pose,yaw:pose.yaw+(l.turned.view.yaw-pose.yaw)*k}
      }
    }
    return {n,id,part,progress,pose,turns,elapsed}
  }
  function vtt(){
    const stamp=n=>'00:00:'+String(n/fps).padStart(2,'0')+'.000'
    return 'WEBVTT\n\n'+parts.map((p,i)=>stamp(p.at)+' --> '+stamp(parts[i+1]?.at??frames)+'\n'+p.line+'\n').join('\n')
  }
  const api={fps,seconds,frames,parts,deg,rad,smooth,frame,vtt}
  if(typeof module==='object')module.exports=api
  else root.Score=api
})(globalThis)
