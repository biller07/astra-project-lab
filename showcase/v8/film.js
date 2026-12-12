(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./scene.js'))
  else root.BridgeFilm=factory(root.BridgeScene)
})(globalThis,function(Scene){
  'use strict'
  const fps=24,frames=912
  const title='转了轴，为什么桥座仍缺面？'
  const names=['原版','仅转轴','三角面版']
  const script=[
    [0,'问题','同一座合成拱桥，三个版本都停在 45% 拆解位置。'],
    [4,'原版','场景向上是 +Y，原版桥身沿 +Z，两个方向相差 90°。'],
    [8,'仅转轴','绕 X 轴转 −90°，桥身就朝上了。开口边仍有 20 条。'],
    [12,'定位','看金色的桥座。原文件封闭，导入后前后端面都缺了。'],
    [15,'端面','左桥座的五个侧面还在，前后两个五边形端面却都没了。'],
    [19,'开口边','只连着一个三角形的边就是开口边。四圈，每圈五条。'],
    [23,'切分','导出前，把每个五边形切成三个三角形，再用同样设置导入。'],
    [27,'对照','四个端面补齐，导入结果多了 12 个三角形。'],
    [31,'核对','转轴解决朝向问题。预先切分端面，这次导入才保住了面。'],
    [34.5,'边界','结论限于本次 Model I/O 设置，其他导入器要单独核对。']
  ]
  const cues=script.map(([s,name,text])=>[s*fps,text,name])
  const stills=[70,150,271,328,431,507,626,710,793,887]
  const clamp=v=>Math.max(0,Math.min(1,v))
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
  function state(n){
    n=Math.max(0,Math.min(frames-1,Math.floor(n)))
    const i=cues.findLastIndex(([start])=>n>=start)
    const t=(n-cues[i][0])/fps
    const turn=i===2?-90*smooth(t/1.7):0
    return {n,i,t,turn,caption:cues[i][1],name:cues[i][2]}
  }
  const paper='#f4f1e8',ink='#12263b',dim='#4e6270',light='#e9f4ff',muted='#adc0d0'
  const panel='#10283b',coral='#ff7862',amber='#f2bd68',green='#65eac7',rust='#b63a27',teal='#00755f'
  const font='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif'
  const mono='Menlo,Consolas,monospace'
  function label(c,s,x,y,size,color=ink,weight=600,align='left',face=font){
    c.font=weight+' '+size+'px '+face
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color
    const width=c.measureText(String(s)).width
    const start=align==='left'?x:align==='right'?x-width:x-width/2
    if(start<0||start+width>1280)throw Error('label overflow '+s)
    c.fillText(String(s),x,y)
  }
  function box(c,x,y,w,h,col,r=0){
    c.fillStyle=col
    if(!r){c.fillRect(x,y,w,h);return}
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
  }
  function line(c,x,y,u,v,col,width=1){
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function circle(c,x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()
  }
  function grid(c,x,y,w,h){
    box(c,x,y,w,h,panel,16)
    for(let i=x+16;i<x+w-8;i+=23)for(let j=y+16;j<y+h-8;j+=23)box(c,i,j,1.4,1.4,'#32536a')
  }
  function mast(c,s){
    box(c,0,0,1280,720,paper)
    c.lineCap='round'
    for(let i=0;i<7;i++){
      c.save();c.translate(64,59);c.rotate((i-3)*.415);box(c,-4,-25,8,12,i===3?rust:ink,1);c.restore()
    }
    label(c,'ARCH STUDIO',105,45,23,ink,800)
    label(c,'/   OBJ 导入实验',297,45,21,dim)
    label(c,'12 m 跨度    ·    4 m 矢高    ·    13 块拱石    ·    拆解 45%',1240,45,20,dim,600,'right')
    line(c,38,82,1242,82,'#c4caca')
  }
  function footer(c,s){
    label(c,s.caption,640,615,30,ink,680,'center')
    line(c,38,658,1242,658,'#c4caca')
    label(c,'macOS 26.5   /   Model I/O   ·   preserveTopology: NO',40,685,17,dim,500,'left',mono)
    label(c,String(s.i+1).padStart(2,'0')+' / 10    '+s.name,1240,685,20,ink,700,'right')
    box(c,0,714,1280*(s.n+1)/frames,6,teal)
  }
  function note(c,s,x,y,color=amber){
    circle(c,x+5,y,5,color);label(c,s,x+22,y,19,light,550)
  }
  function cover(c,models,s){
    label(c,'三维网格检查    ·    Model I/O',45,158,22,teal,700)
    label(c,'转了轴，',39,258,65,ink,800)
    label(c,'为什么桥座',39,348,65,ink,800)
    label(c,'仍缺面？',39,438,65,rust,800)
    label(c,'原版     →     仅转轴     →     三角面版',45,528,23,dim)
    grid(c,547,106,695,459)
    Scene.render(c,models[1],547,106,695,459,{az:-20-14*smooth(s.t/4),el:13,zoom:1.15})
    note(c,'仅转轴  /  左桥座',572,139)
    note(c,'实线为前端开口，虚线透视后端',572,531,coral)
  }
  function rows(c,items){
    items.forEach(([key,val,col],i)=>{
      const y=341+i*72
      line(c,828,y-30,1238,y-30,'#c5cdce')
      label(c,key,828,y+4,22,dim,550)
      label(c,val,1238,y+4,29,col||ink,750,'right')
    })
  }
  function headings(c,tag,a,b,items,good=false){
    label(c,tag,828,138,21,good?teal:rust,700)
    label(c,a,824,199,39,ink,780)
    label(c,b,824,253,39,good?teal:ink,780)
    rows(c,items)
  }
  function bridge(c,models,s){
    const turning=s.i===2&&s.t<1.7
    const model=s.i===1||turning?models[0]:models[1]
    const start=s.i===1
    grid(c,38,106,754,459)
    const opts={mode:'world',az:-15,el:18,turn:turning?s.turn:0,zoom:.94}
    const view=Scene.render(c,model,38,106,754,459,opts)
    note(c,turning?'转轴过程示意':(start?'原版  /  +Z':'仅转轴  /  +Y'),63,139)
    const [x,y]=view.project(view.seat.center)
    if(s.i===3){
      const u=x+38,v=y+106
      c.beginPath();c.arc(u,v,56,0,Math.PI*2);c.strokeStyle=coral;c.lineWidth=3;c.stroke()
      line(c,u+34,v+44,u+109,v+99,coral,2)
      label(c,'左桥座',u+120,v+101,21,light)
    }else{
      const [ox,oy]=view.project([0,0,0])
      for(const [p,text,col] of [[[0,1.8,0],'+Y',green],[[0,0,1.8],'+Z',amber]]){
        const q=Scene.projection(model,{width:754,height:459,...opts,turn:0}).project(p)
        const dx=q[0]-ox,dy=q[1]-oy,d=Math.hypot(dx,dy)
        const u=698+43*dx/d,v=194+43*dy/d
        line(c,698,194,u,v,col,3);circle(c,u,v,4,col)
        label(c,text,u+19*dx/d,v+18*dy/d,18,col,700,'center',mono)
      }
      note(c,'金色为桥座   ·   蓝色为拱顶石',63,177)
    }
    if(s.i===3)headings(c,'02   /   找到缺口','原文件封闭','导入后有缺口',[
      ['原文件','116 个多边形'],['桥座','左、右各 1 件'],['缺失端面','共 4 个',rust]])
    else headings(c,start?'01   /   原版':'02   /   仅转轴',start?'场景朝上是 +Y':'坐标转为 +Y',start?'桥身却朝 +Z':'仍留下开口',[
      ['方向夹角',turning?'转动示意':model.angle+'°',start?rust:teal],
      ['导入三角形',model.triangles+' 个'],['开口边',model.open+' 条',rust]])
  }
  function seat(c,models,s){
    const fixed=s.i===6,m=models[fixed?2:1]
    const left=m.pieces.find(g=>g.name==='left_seat')
    const front=fixed?1:s.i===5?smooth(s.t/2.55):0
    const az=s.i===4?-12-23*smooth(s.t/4):-35*(1-front)
    const zoom=1.16+1.05*smooth((front-.45)/.55)
    grid(c,38,106,754,459)
    const view=Scene.render(c,m,38,106,754,459,{az,el:13*(1-front),zoom})
    note(c,front===1?'左桥座  /  正视前端':'左桥座  /  单件观察',63,139)
    note(c,fixed?'绿色为实测端面上的三个三角形':front===1?'沿厚度方向看，前后两圈开口重合':'实线为前端开口，虚线透视后端',63,531,fixed?green:coral)
    if(fixed){
      left.caps[0].triangles.forEach((tri,i)=>{
        if(s.t<.38*i)return
        const avg=k=>tri.reduce((n,v)=>n+view.points[v][k],0)/3
        const x=38+avg(0),y=106+avg(1)
        circle(c,x,y,13,panel)
        label(c,i+1,x,y+1,17,light,700,'center',mono)
      })
      headings(c,'03   /   Y 向上三角面版','沿对角线切分','每个端面 3 片',[
        ['单座侧面','10 个三角形'],['前、后端面','各 3 个'],['单座合计',left.triangles.length+' 个',teal]],true)
    }else if(s.i===5){
      headings(c,'02   /   仅转轴','两个桥座','各缺前后两面',[
        ['单个开口','5 条边'],['两座共计','2 × 2 圈'],['开口边','4 × 5 = '+m.open,rust]])
    }else headings(c,'02   /   仅转轴','侧面还在','端面去哪了？',[
      ['单座侧面',left.triangles.length+' 个三角形'],['前、后端面','各 0 个',rust],['单座开口边',left.boundary.length+' 条',rust]])
  }
  function pair(c,models,s){
    for(const [i,m] of models.slice(1).entries()){
      const x=38+i*610
      grid(c,x,106,594,459)
      Scene.render(c,m,x,106,594,459,{az:-25+13*smooth(s.t/4),el:13,zoom:1.12})
      note(c,names[i+1]+'  /  左桥座',x+24,141,i?green:coral)
      label(c,'全桥    '+m.triangles+' 个三角形     '+m.open+' 条开口边',x+297,524,24,i?green:coral,700,'center')
    }
  }
  function results(c,models,s){
    label(c,'同姿态导入，分开检查朝向与封闭性',40,148,39,ink,800)
    grid(c,38,201,1204,289)
    const x=[76,430,695,966,1189]
    ;['输入','桥身向上','方向夹角','三角形','开口边'].forEach((v,i)=>label(c,v,x[i],239,22,muted,600,i?'right':'left'))
    models.forEach((r,j)=>{
      const y=304+j*68
      line(c,76,y-35,1190,y-35,'#385264')
      ;[names[j],r.up,r.angle+'°',r.triangles,r.open].forEach((v,i)=>
        label(c,v,x[i],y,29,i===4?(r.open?coral:green):i===2?(r.angle?amber:green):light,720,i?'right':'left'))
    })
    label(c,s.i===9?'仅限本次 MDLAsset 读回   ·   未验证其他软件':'桥身方向取底座中点指向拱顶石中心，场景向上为 +Y。',640,542,24,dim,600,'center')
  }
  function draw(c,models,n){
    const s=state(n)
    mast(c,s)
    if(!s.i)cover(c,models,s)
    else if(s.i<4)bridge(c,models,s)
    else if(s.i<7)seat(c,models,s)
    else if(s.i===7)pair(c,models,s)
    else results(c,models,s)
    footer(c,s)
    return s
  }
  return {fps,frames,title,names,cues,stills,state,draw}
})
