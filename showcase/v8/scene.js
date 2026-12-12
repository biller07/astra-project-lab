// Dependency-free orthographic triangle rasterizer. Faces compete for depth per sample.
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./mesh.js'))
  else root.BridgeScene=factory(root.BridgeAudit)
})(globalThis,function(M){
  'use strict'
  const rad=Math.PI/180
  function projection(model,{width,height,side='left',az=-24,el=13,mode='seat',zoom=1,turn=0}){
    const seat=model.pieces.find(p=>p.name===side+'_seat')
    const single=mode==='seat'
    // In close-ups the CAMERA follows the part. The model's stored positions never change.
    const local=p=>single&&model.up==='+Z'?M.rotate(p):p
    const center=single?local(seat.center):[0,2.1,0]
    const a=az*rad, b=el*rad, s=Math.sin(a), c=Math.cos(a)
    const right=[c,0,-s], top=[-s*Math.sin(b),Math.cos(b),-c*Math.sin(b)]
    const eye=M.cross(right,top)
    const scale=(single?Math.min(width/4.65,height/3.48):Math.min(width/19.6,height/11.5))*zoom
    const project=p=>{
      let [x,y,z]=local(p)
      if(turn){
        const t=turn*rad
        ;[y,z]=[y*Math.cos(t)-z*Math.sin(t),y*Math.sin(t)+z*Math.cos(t)]
      }
      const q=M.sub([x,y,z],center)
      return [width/2+scale*M.dot(q,right),height/2-scale*M.dot(q,top),scale*M.dot(q,eye)]
    }
    return {points:model.points.map(project),pieces:single?[seat]:model.pieces,seat,scale,project}
  }

  // There is no back-face culling. The inside of an open component stays visible.
  const targets=new Map()
  function surface(ctx,w,h){
    const id=w+'x'+h
    if(!targets.has(id)){
      const layer=ctx.canvas.ownerDocument.createElement('canvas')
      layer.width=w;layer.height=h
      const pen=layer.getContext('2d')
      const rgba=pen.createImageData(w,h)
      targets.set(id,{layer,pen,rgba,depth:new Float32Array(w*h),colors:new Uint32Array(rgba.data.buffer)})
    }
    const t=targets.get(id)
    t.depth.fill(-Infinity); t.colors.fill(0)
    return t
  }
  function fill(t,p,q,r,color){
    const [x,y,z]=p,dx=q[0]-x,dy=q[1]-y,dz=q[2]-z
    const ux=r[0]-x,uy=r[1]-y,uz=r[2]-z
    const det=dx*uy-dy*ux
    if(Math.abs(det)<1e-7)return
    const {depth,colors,layer:{width:w,height:h}}=t
    const start=Math.max(0,Math.floor(Math.min(x,q[0],r[0])))
    const end=Math.min(w-1,Math.ceil(Math.max(x,q[0],r[0])))
    const ymin=Math.max(0,Math.floor(Math.min(y,q[1],r[1])))
    const ymax=Math.min(h-1,Math.ceil(Math.max(y,q[1],r[1])))
    for(let j=ymin;j<=ymax;j++){
      const yy=j+.5-y
      for(let i=start;i<=end;i++){
        const xx=i+.5-x, a=(xx*uy-yy*ux)/det, b=(yy*dx-xx*dy)/det
        if(a< -1e-7||b< -1e-7||a+b>1.0000001)continue
        const k=j*w+i,v=z+a*dz+b*uz
        if(v>depth[k]){depth[k]=v;colors[k]=color}
      }
    }
  }
  const shades=[[74,224,188],[36,180,160],[103,242,213]]
  function pigment(rgb,factor){
    const [r,g,b]=rgb.map(v=>Math.round(Math.min(255,v*factor)))
    return (255<<24)|(b<<16)|(g<<8)|r
  }
  function paint(t,view,options){
    const {points,pieces}=view
    const {mode='seat',mark=true}=options
    for(const piece of pieces){
      const isSeat=piece.caps.length>0
      for(const tri of piece.triangles){
        const n=M.normal(points,tri), mag=Math.hypot(...n)
        const inside=n[2]>0
        const light=(-n[0]*.38+n[1]*.63-n[2]*.66)/mag
        const cap=piece.caps.find(c=>c.triangles.includes(tri))
        let color=isSeat?[248,191,103]:piece.name==='keystone'?[110,207,255]:[170,196,212]
        let gain=inside?.32-.16*light:.57+.42*light
        if(mode==='seat'&&cap&&mark){color=shades[cap.triangles.indexOf(tri)];gain=.97}
        fill(t,points[tri[0]],points[tri[1]],points[tri[2]],pigment(color,gain))
      }
    }
  }
  function outline(ctx,points,ids,stroke,width,dash=false){
    ctx.beginPath()
    ids.forEach((i,k)=>ctx[k?'lineTo':'moveTo'](points[i][0],points[i][1]))
    ctx.closePath()
    ctx.lineJoin='round';ctx.lineWidth=width;ctx.strokeStyle=stroke
    if(dash)ctx.setLineDash([8,6])
    ctx.stroke()
    ctx.setLineDash([])
  }
  function render(ctx,model,x,y,width,height,options={}){
    const view=projection(model,{...options,width,height})
    const {mode='seat',mark=true}=options
    const k=options.samples||2
    const t=surface(ctx,width*k,height*k)
    paint(t,{...view,points:view.points.map(p=>p.map(v=>v*k))},options)
    t.pen.putImageData(t.rgba,0,0)
    ctx.save()
    ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip()
    ctx.drawImage(t.layer,0,0,width,height)
    if(mark&&mode==='seat'){
      const ends=view.seat.caps.map(cap=>({...cap,front:M.normal(view.points,cap.polygon)[2]<0}))
      const w=Math.max(2,Math.min(4,width/155))
      for(const cap of ends.sort((a,b)=>Number(a.front)-Number(b.front))){
        if(!cap.triangles.length){
          // The measured perimeter is the set of edges incident on one triangle.
          outline(ctx,view.points,cap.polygon,'#241b20',w+2.5,!cap.front)
          outline(ctx,view.points,cap.polygon,cap.front?'#ff7059':'#ffc6ac',w,!cap.front)
          if(cap.front)for(const i of cap.polygon){
            const [u,v]=view.points[i]
            ctx.beginPath();ctx.arc(u,v,w*1.26,0,Math.PI*2);ctx.fillStyle='#fff4da';ctx.fill()
          }
        }else if(cap.front){
          for(const tri of cap.triangles)outline(ctx,view.points,tri,'#134f56',w*.75)
          outline(ctx,view.points,cap.polygon,'#9affdf',w*.85)
        }
      }
    }
    ctx.restore()
    return view
  }
  return {projection,render}
})
