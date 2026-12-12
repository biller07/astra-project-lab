// Original motion graphics. The sculpture is evaluated with the unmodified
// Pocket Peony geometry, normal shading, camera and software depth buffer.
;(function(root){
  'use strict'
  const {deg,rad,smooth}=Score
  const tau=2*Math.PI
  const paper='#fff5db',mint='#a6e4cf',gold='#ecca8d',faint='#b8d3cb',pink='#ffb6a4'
  const song='"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif'
  const sans='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'
  const nums='Georgia,"Times New Roman",serif'
  const pool=new Map()
  // Only the last image of each model and resolution is cached. Never rotate a bitmap.
  function sculpt(p,size=800){
    const token=[p.bloom,p.separation,p.layers,size].join('/')
    if(!pool.has(token)){
      if(pool.size>9)pool.delete(pool.keys().next().value)
      const surface=document.createElement('canvas')
      surface.width=surface.height=size
      const layer=surface.getContext('2d')
      pool.set(token,{surface,layer,image:layer.createImageData(size,size),
        render:Porcelain.renderer(Porcelain.model(p.bloom,p.separation,p.layers))})
    }
    const cell=pool.get(token)
    const view=[p.yaw,p.elevation,p.rgb,p.scale,p.shift].join('/')
    if(cell.view!==view){
      cell.render(cell.image,p.yaw,p.elevation,p.rgb,size*p.scale,p.shift)
      cell.layer.putImageData(cell.image,0,0)
      cell.view=view
    }
    return cell.surface
  }
  const circle=(g,x,y,r,color,width=1)=>{
    g.beginPath();g.arc(x,y,r,0,tau);g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  function line(g,x,y,u,v,col,w=1){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=col;g.lineWidth=w;g.stroke()
  }
  function diamond(g,x,y,r,color){
    g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillStyle=color;g.fillRect(-r,-r,r*2,r*2);g.restore()
  }
  function rosette(g,x,y,r,col){
    g.save();g.translate(x,y);g.strokeStyle=col;g.lineWidth=1.45
    for(let i=0;i<10;i++){
      g.beginPath();g.moveTo(0,-r*.2)
      g.bezierCurveTo(-r*.38,-r*.46,-r*.17,-r*.84,0,-r)
      g.bezierCurveTo(r*.17,-r*.84,r*.38,-r*.46,0,-r*.2)
      g.stroke()
      g.rotate(tau/10)
    }
    g.restore()
  }
  function medallion(g,x,y,r,p,diameter,opts={}){
    g.save()
    const glow=g.createRadialGradient(x,y,0,x,y,r*1.48)
    glow.addColorStop(0,'#55847b88');glow.addColorStop(1,'#34786800')
    g.fillStyle=glow;g.fillRect(x-1.5*r,y-1.5*r,r*3,r*3)
    circle(g,x,y,r,'#e4c98e91',1.35)
    circle(g,x,y,r+8,'#e4c98e40')
    for(let j=0;j<96;j++){
      const a=j*tau/96,u=Math.cos(a),v=Math.sin(a),k=j%8===0?12:5
      line(g,x+u*(r+6),y+v*(r+6),x+u*(r+6+k),y+v*(r+6+k),j%8===0?'#e4c98e94':'#e4c98e55',1.4)
    }
    const a=p.yaw-Math.PI/2,dx=x+(r+8)*Math.cos(a),dy=y+(r+8)*Math.sin(a)
    diamond(g,dx,dy,6,gold)
    const {reveal=1}=opts
    function drawPose(q){
      g.save()
      g.shadowColor='#021b1ecd';g.shadowBlur=21;g.shadowOffsetY=13
      g.drawImage(sculpt(q,opts.size||800),x-diameter/2,y-diameter/2,diameter,diameter)
      g.restore()
    }
    if(opts.from&&reveal<1){
      const pos=x-r*1.2+2.4*r*reveal
      g.save();g.beginPath();g.rect(pos,0,1280,720);g.clip();drawPose(opts.from);g.restore()
      g.save();g.beginPath();g.rect(0,0,pos,720);g.clip();drawPose(p);g.restore()
      if(reveal>0&&reveal<1)line(g,pos,y-r,pos,y+r,gold,2)
    }else drawPose(p)
    g.restore()
  }
  function background(g){
    const field=g.createLinearGradient(0,0,1250,720)
    field.addColorStop(0,'#0a2427');field.addColorStop(.55,'#103a38');field.addColorStop(1,'#0b2a2c')
    g.fillStyle=field;g.fillRect(0,0,1280,720)
    for(let j=0;j<18;j++){
      g.beginPath();g.moveTo(40*j-560,720)
      g.bezierCurveTo(120+j*40,440,140-j*15,310,-60,210-j*17)
      g.strokeStyle='#a2d2be0d';g.lineWidth=1.1;g.stroke()
    }
    g.fillStyle='#062024';g.fillRect(0,614,1280,106)
    line(g,0,614,1280,614,'#f0dca849')
  }
  function paint(g,s,data,images){
    const {id,pose:p,part,n,progress:q,elapsed:t,turns}=s
    const {celadon:c,low:l}=data.runs
    const start=data.start.view
    const eased=smooth(t/.55)
    g.save();g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
    background(g)
    function text(value,x,y,size,col=paper,family=sans,weight=500,align='left',limit=1280){
      g.font=weight+' '+size+'px '+family;g.fillStyle=col;g.textAlign=align
      const width=g.measureText(value).width
      const left=x-(align==='center'?width/2:align==='right'?width:0)
      if(width>limit||left<0||left+width>1280)throw Error('Text overflow '+value+' ('+width+')')
      g.fillText(value,x,y)
    }
    function heading(mark,title,base=234,size=62){
      const dx=Math.round((1-eased)*14)
      diamond(g,82+dx,base-101,5,gold)
      text(mark,103+dx,base-92,25,gold,sans,500,'left',588)
      text(title,73+dx,base,size,paper,song,700,'left',612)
      line(g,78+dx,base+36,78+dx+150+90*eased,base+36,'#eac888b5',2)
    }
    function values(a,b,ca,cb,base=364){
      for(const [x,label,value,col] of [[78,a,ca,paper],[345,b,cb,mint]]){
        text(label,x,base,24,faint)
        text(value,x,base+69,55,col,nums,500,'left',245)
      }
    }
    function note(str,y=548,col=faint){text(str,78,y,26,col,sans,500,'left',630)}
    function tag(str,x,y,col,bg){
      g.save();g.font='600 23px '+sans
      const w=g.measureText(str).width+44
      g.fillStyle=bg;g.beginPath();g.roundRect(x,y-32,w,48,8);g.fill()
      text(str,x+22,y,23,col,sans,600)
      g.restore()
    }
    function main(pose=p,d=607,options={}){
      medallion(g,923,337,244,pose,d,options)
    }
    function card(name,x,y,h){
      g.save();g.shadowOffsetY=14;g.shadowBlur=26;g.shadowColor='#021519a8'
      g.drawImage(images[name],x,y,h*.75,h)
      g.shadowColor='transparent';g.strokeStyle='#ebd191aa';g.lineWidth=1
      g.strokeRect(x,y,h*.75,h);g.restore()
    }
    rosette(g,74,44,19,gold)
    text('POCKET  PEONY',108,52,22,gold,nums,600)
    line(g,320,33,320,55,'#edd39577')
    text('牡丹瓷观赏卡',343,52,21,faint)
    text('三维重绘   /   '+String(id+1).padStart(2,'0')+'     '+part.label,1220,52,21,faint,sans,500,'right')
    if(id===0||id===9){
      main(p,623+q*20)
      text(id===0?'从 1.1.0 到 1.2.0':'POCKET PEONY    /    1.2.0',77,171,25,gold)
      text(id===0?'一张花卡，':'存下视角，',72,283,82,paper,song,700)
      text(id===0?'还能转吗？':'接着看花。',72,393,82,mint,song,700)
      line(g,78,448,444,448,'#eac88899',1.5);diamond(g,452,448,4,gold)
      note(id===0?'青瓷绿　·　六层五十瓣':'模型与投影  ·  Pocket Peony  /  MIT',510)
    }else if(id===1){
      heading('1.1.0     /     导览','存下这朵青瓷绿',236,57)
      values('花瓣层数','仰角','6',deg(p.elevation,0),343)
      tag('保存观赏卡  PNG',78,514,'#102e2d',gold)
      text('网页仅能保存',365,515,25,faint)
      card('celadon',720+(1-eased)*36,84,510)
    }else if(id===2){
      text('1.2.0   /   读回观赏卡',640,113,30,gold,sans,600,'center')
      medallion(g,342,339,179,start,438)
      medallion(g,938,339,179,p,435,{size:440})
      const tip=575+125*eased
      line(g,575,339,tip,339,'#dabe85',2);diamond(g,tip,339,5,gold)
      text('同屏',640,315,22,gold,sans,500,'center')
      text('当前导览    ·    胭脂粉  '+deg(start.elevation,0),342,580,27,pink,sans,600,'center')
      text('独立预览    ·    青瓷绿  '+deg(p.elevation,0),938,580,27,mint,sans,600,'center')
    }else if(id===3){
      main(p,600+12*eased)
      heading('1.2.0     /     取消预览','胭脂粉还在')
      values('预览前仰角','取消后仰角',deg(start.elevation,0),deg(p.elevation,0))
      tag('Esc',78,537,paper,'#3c6060')
      text('当前画布的像素完全相同',190,537,26,pink)
    }else if(id===4){
      main(p,612,{from:start,reveal:smooth((t-.35)/1.28)})
      heading('1.2.0     /     再选原卡','应用视角')
      values('原卡仰角','读回仰角',deg(c.input.view.elevation,0),deg(c.returned.view.elevation,0))
      note('这次实测，重新导出的 PNG 逐字节相同。',541,mint)
    }else if(id===5){
      main(p,615)
      heading('1.2.0     /     水平旋转','花瓣转向，仰角不变',226,52)
      values('方位角','仰角',deg(p.yaw,1),deg(p.elevation,0),347)
      tag('←   ×   '+turns,78,521,paper,'#36595a')
      for(let i=0;i<8;i++)diamond(g,275+36*i,513,6,i<turns?gold:'#608682')
    }else if(id===6){
      main(p,545+28*smooth(q))
      heading('第二张卡     /     自由展台','从侧面看五层花瓣',229,54)
      values('原卡仰角','导览滑块下限',deg(p.elevation),'4.00°',345)
      note('0.065 弧度   ≈   '+deg(p.elevation),526,gold)
    }else if(id===7){
      heading('1.2.0 发布前的测试     /     反例','多抬了约 '+(4-rad(p.elevation)).toFixed(2)+'°',205,59)
      text('原卡',82,304,24,faint);text('水平转动后',432,304,24,faint)
      text(deg(p.elevation),77,376,58,mint,nums)
      text('4.00°',430,376,58,pink,nums)
      line(g,267,351,387,351,gold,2);diamond(g,387,351,5,gold)
      const x=a=>83+510*(a-3.6)/.5
      line(g,83,455,593,455,'#ced4bd99',2)
      for(let i=0;i<=25;i++){
        const X=83+i*510/25
        line(g,X,455,X,455+(i%5?8:15),'#ced4bd99',1.5)
        if(i%5===0)text((3.6+i*.02).toFixed(1)+'°',X,500,19,faint,nums,500,'center')
      }
      line(g,x(rad(p.elevation)),455,x(4),455,gold,4)
      diamond(g,x(rad(p.elevation)),455,7,mint)
      diamond(g,x(4),455,7,pink)
      diamond(g,x(rad(p.elevation)+(4-rad(p.elevation))*smooth((t-.2)/2)),455,5,paper)
      note('局部刻度放大  ·  正式发布前已修复',568,pink)
      // Render the inferred floor as a labelled illustration, never a release trace.
      const preview={...l.turned.view,elevation:4*Math.PI/180}
      medallion(g,921,304,196,preview,450)
      text('按 4° 下限重绘示意',921,573,24,faint,sans,500,'center')
    }else if(id===8){
      main(p,565)
      heading('正式版 1.2.0     /     同一张低角度卡','再按一次左方向键',225,60)
      values('方位  /  弧度','仰角  /  弧度',p.yaw.toFixed(2),p.elevation.toFixed(3),350)
      note('读回值与左转后导出值一致  ·  '+deg(p.elevation),532,mint)
    }
    line(g,0,614,1280*(n+1)/Score.frames,614,gold,3)
    text(part.line,640,679,31,paper,sans,600,'center',1190)
    g.restore()
  }
  root.Paint={paint,sculpt}
})(globalThis)
