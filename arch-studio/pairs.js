// Pair-by-pair geometry lesson. Keep the complete export model untouched.
;(function(root){
  'use strict'
  const node=typeof module!=='undefined'&&module.exports
  const geometry=node?require('./geometry.js'):root.ArchGeometry
  const view=node?require('./view.js'):root.ArchView
  const defaults={span:12,rise:4,count:13}
  const fmt=n=>n.toFixed(3)
  const pad=n=>String(n).padStart(2,'0')
  function fromQuery(query){
    const args=new URLSearchParams(query)
    for(const name of Object.keys(defaults)){
      const values=args.getAll(name)
      if(values.length!==1||!/^\d{1,2}(\.\d)?$/.test(values[0]))return {...defaults}
    }
    const [span,rise,count]=['span','rise','count'].map(k=>Number(args.get(k)))
    if(!Number.isInteger(span*2)||span<6||span>18||rise<1.5||rise>span/2||
       count<7||count>23||count%2!==1)return {...defaults}
    return {span,rise,count}
  }
  function state(params,step=0){
    const full=geometry.build({...params,explode:0})
    const count=full.count,pairs=(count-1)/2
    if(!Number.isInteger(step)||step<0||step>pairs+1)throw new RangeError('Invalid assembly step')
    const placed=Math.min(pairs,step),done=step===pairs+1
    const ring=full.parts.filter(p=>p.kind!=='support')
    const supports=full.parts.filter(p=>p.kind==='support')
    const pair=i=>[ring[i],ring[count-1-i]]
    const key=ring[pairs]
    const open=done?[]:ring.slice(placed,count-placed)
    const next=done?[]:placed===pairs?[key]:pair(placed)
    const latest=done?[key]:placed?pair(placed-1):[]
    const solid={...full,parts:full.parts.filter(p=>!open.includes(p))}
    // The two inner ends lie at equal height. Their distance in X is
    // independent of view angle. After the last pair this is the key chord.
    const gap=done?0:open.at(-1).vertices[1][0]-open[0].vertices[0][0]
    const chord=key.vertices[1][0]-key.vertices[0][0]
    const outer=key.vertices[2][0]-key.vertices[3][0]
    return {step,pairs,placed,done,count,full,ring,supports,solid,open,next,latest,
      remaining:open.length,gap,chord,outer,degrees:2*full.halfAngle*180/Math.PI/count}
  }
  function act(s,action){
    const {step,pairs,full:{span,rise,count}}=s
    const params={span,rise,count}
    if(action==='pair'&&step<pairs)return state(params,step+1)
    if(action==='key'&&step===pairs)return state(params,step+1)
    if(action==='undo'&&step>0)return state(params,step-1)
    if(action==='restart'&&step)return state(params)
    return s
  }
  function describe(s){
    const {count,pairs,placed,done,remaining,chord,outer,degrees}=s
    if(done)return ['拱圈合拢了',pairs+' 对普通拱石加 1 块拱顶石，正好是 '+count+' 块。撤回一步，再看中央缺口的形状。']
    if(remaining===1)return ['只差中央这一块','缺口宽 '+fmt(chord)+' m，恰好等于拱顶石的内弦长。它的外弦长 '+fmt(outer)+' m，所以外宽内窄。']
    if(placed===0)return ['从两侧桥座开始','两侧各有底座、台身和桥座。最上层是桥座，第一对拱石贴着它的顶面。六件桥台构件不计入拱圈。']
    if(placed===1)return ['第一对从拱脚起步','刚放入的两块与桥座接合。切到轴测看纵深，再回正视比较两侧内缘的高度。']
    if(placed===pairs-1)return ['再放一对，留下什么？','两侧还各有一块普通拱石。放入后，观察正中空位的内边和外边，哪条更长？']
    return ['同一圆心角，左右成对','每块分到约 '+degrees.toFixed(2)+'°。刚放入的 '+pad(placed)+' 与 '+pad(count-placed+1)+' 号左右镜像，内缘端点仍然等高。']
  }
  function draw(s,iso=false){
    const camera={yaw:iso?27:0,pitch:iso?18:0,dims:false}
    // The full projection is only a template for unoccupied slots. Only
    // installed solids are sent to the visible-surface renderer below.
    let points
    view.render(s.full,{...camera,onFrame:f=>{points=f.projected}})
    const solids=view.render(s.solid,camera)
    const all=[...points.values()].flat()
    const extent=i=>[Math.min(...all.map(p=>p[i])),Math.max(...all.map(p=>p[i]))]
    const [l,r]=extent(0),[t,b]=extent(1)
    const coords=p=>p.slice(0,2).map(x=>x.toFixed(2)).join(',')
    const w=r-l, h=b-t
    const box=[l-w*.04,t-h*.09,w*1.08,h*1.2].map(x=>x.toFixed(2)).join(' ')
    const label='两侧桥台已放好，拱圈已放 '+(s.count-s.remaining)+' 块，剩 '+s.remaining+' 块，内缘缺口 '+fmt(s.gap)+' 米'
    // Empty slots trace the front of the ring. In the oblique view the
    // exposed end face of a seated stone can project behind the next slot.
    // Paint guides above that face, with the active outlines last.
    const slots=[...s.open.filter(p=>!s.next.includes(p)),...s.next].map(part=>{
      const active=s.next.includes(part),key=part.kind==='key'
      const vertices=points.get(part.id)
      const outline=part.faces[0].map(i=>coords(vertices[i])).join(' ')
      const edge=active?(key?'#a4411d':'#176762'):'#8a9c94'
      const fill=active?(key?'#ffe3c4':'#cde8de'):'#f4f2e8'
      return '<polygon data-slot="'+part.id+'"'+(active?' data-next=""':'')+
        ' points="'+outline+'" fill="'+fill+'" fill-opacity="'+(active ? 0.93 : 0.76)+'" stroke="'+edge+
        '" stroke-width="'+(active?3:1.8)+'" stroke-dasharray="'+(active?'8 4':'4 5')+'"/>'
    }).join('')
    let gap=''
    if(s.open.length){
      const [x1,y1]=points.get(s.open[0].id)[0]
      const [x2,y2]=points.get(s.open.at(-1).id)[1]
      const a=coords([x1,y1]),z=coords([x2,y2])
      gap='<g data-gap="'+fmt(s.gap)+'" fill="#a03816" stroke="#fff7e6" stroke-width="2">'+
        '<path d="M'+a+'L'+z+'" stroke="#a03816" stroke-width="2.6" stroke-dasharray="9 5"/>'+
        [[x1,y1],[x2,y2]].map(([x,y])=>'<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="6"/>').join('')+'</g>'
    }
    // Keep renderer face order, including depth clipping. Highlight just the
    // newly placed pair; the final assembly has the studio's original colours.
    let faces=solids.slice(solids.indexOf('</title>')+8,-6)
    if(!s.done)for(const p of s.latest){
      faces=faces.replaceAll('<g data-part="'+p.id+'">','<g data-part="'+p.id+'" class="latest">')
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" stroke-linejoin="round"><title>'+
      label+'</title>'+faces+slots+gap+'</svg>'
  }
  if(node){module.exports={state,act,describe,draw,fromQuery};return}
  const $=id=>document.getElementById(id)
  let s=state(fromQuery(location.search)),iso=false
  function render(changed=false){
    const {count,remaining,pairs,placed,done,gap,step,full}=s
    const ready=remaining===1,canPair=remaining>1
    const position=count-remaining
    const [heading,copy]=describe(s)
    $('count').value=count
    $('dimensions').textContent='跨径 '+full.span+' m · 拱高 '+full.rise+' m'
    $('front').setAttribute('aria-pressed',String(!iso))
    $('iso').setAttribute('aria-pressed',String(iso))
    $('scene').innerHTML=draw(s,iso)
    $('scene').setAttribute('aria-label',(iso?'轴测。':'正视。')+$('scene').querySelector('title').textContent+'。'+heading)
    $('opening').textContent=fmt(gap)+' m'
    $('legend').dataset.phase=done?'done':ready?'key':'pairs'
    $('nextLabel').textContent=canPair?'下一对':'拱顶石'
    $('emptyLabel').textContent=canPair?'空位':'桥台'
    $('placedLabel').textContent=done?'普通拱石':'已放入'
    $('placed').textContent=position+' / '+count
    $('remaining').textContent=remaining
    $('progress').setAttribute('aria-label','已放 '+position+' 块，拱圈共 '+count+' 块')
    $('progress').innerHTML=s.ring.map((p,i)=>{
      const style=p.kind==='key'?'key':'stone'
      const status=s.next.includes(p)?'next':s.open.includes(p)?'empty':'placed'
      return '<i class="'+style+' '+status+'" data-index="'+(i+1)+'"></i>'
    }).join('')
    $('step').textContent=done?'全部就位':ready?'最后一步':'第 '+(placed+1)+' 对 / 共 '+pairs+' 对'
    $('pairIds').textContent=done?pairs+' 对 + 1 块':ready?'拱顶石 · '+pad(pairs+1)+' 号':
      '左 '+pad(placed+1)+' 号  ＋  右 '+pad(count-placed)+' 号'
    $('heading').textContent=heading
    $('explain').textContent=copy
    $('pair').textContent=canPair?'放入第 '+(placed+1)+' 对':'两侧已齐'
    $('pair').disabled=!canPair
    $('key').textContent=done?'已放拱顶石':'放入拱顶石'
    $('key').disabled=!ready
    $('undo').disabled=$('restart').disabled=step===0
    $('live').textContent=(changed?'分段已更改，从桥台重新开始。':'')+'已放 '+position+' 块，剩 '+remaining+' 块。'+
      (canPair?'下一对，'+$('pairIds').textContent:ready?'可以放入拱顶石。':'拱圈已合拢。')+'缺口 '+fmt(gap)+' 米。'
    $('resetInfo').textContent=changed?'分段已更改，已从桥台重新开始。':'更改分段将从桥台重新开始。'
  }
  function take(action){
    const next=act(s,action)
    if(next===s)return
    s=next
    render()
    if(action==='pair'&&s.remaining===1)$('key').focus()
    else if(action==='key')$('heading').focus()
    else if(!s.step)$('pair').focus()
  }
  for(const id of ['pair','key','undo','restart']){
    $(id).addEventListener('click',()=>take(id))
    $(id).addEventListener('keydown',e=>{if(e.repeat&&['Enter',' '].includes(e.key))e.preventDefault()})
  }
  $('count').addEventListener('change',()=>{
    const count=Number($('count').value)
    if(count===s.count)return
    s=state({span:s.full.span,rise:s.full.rise,count})
    render(true)
  })
  for(const id of ['iso','front'])$(id).addEventListener('click',()=>{iso=id==='iso';render()})
  render()
})(globalThis)
