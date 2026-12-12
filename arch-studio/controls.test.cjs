'use strict'
// Offline controller checks. The DOM and clock are simulated, the model and SVG are real.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = file => fs.readFileSync(require('node:path').join(__dirname, file), 'utf8')
const html = read('index.html')
const scripts = ['geometry.js', 'view.js', 'mesh-check.js', 'practice.js', 'app.js']
assert.deepEqual([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map(m => m[1]), scripts)
assert.match(html, /<dialog\b[^>]*\bid="audit"/)
assert.doesNotMatch(html, /\b(?:src|href)=["'](?:https?:|\/\/)/i)
assert.doesNotMatch(read('studio.css'), /@import|url\(\s*['"]?(?:https?:|\/\/)/i)

const downloads = [], frames = new Map()
let clock = 1000, sequence = 0
function element() {
  const listeners = {}
  return {
    style: { setProperty() {} }, dataset: {}, innerHTML: '',
    setAttribute(key, value) { this[key] = String(value) },
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn) },
    emit(type, event = {}) {
      for (const fn of listeners[type] || [])
        fn.call(this, { target: this, currentTarget: this, preventDefault() {}, ...event })
    },
    focus() { document.activeElement=this },
    setPointerCapture(id) { this.captured = id },
    querySelector(q) { assert.equal(q,'summary'); return summary },
    showModal() { this.open = true }
  }
}
const summary = { focus() { document.activeElement = this } }
const motion = Object.assign(element(), { matches: true })
function reduce(matches) {
  motion.matches = matches
  motion.emit('change', { matches })
}
const ui = {}
for (const [tag, id] of html.matchAll(/<[^>]*?\sid="([^"]+)"[^>]*>/g)) {
  assert(!ui[id], 'duplicate id ' + id)
  ui[id] = Object.assign(element(), { id, checked: /\schecked\b/.test(tag) })
  for (const [, name, value] of tag.matchAll(/\s(min|max|step|value|aria-pressed)="([^"]+)"/g))
    ui[id][name] = value
}
const document = Object.assign(element(), {
  getElementById: id => ui[id], body: { appendChild() {}, append() {} },
  createElement(tag) {
    assert.equal(tag, 'a')
    return { click() { downloads.push([this.download, this.href]) }, remove() {} }
  }
})
const env = vm.createContext({
  document, Blob, URL: { createObjectURL: blob => blob, revokeObjectURL() {} },
  requestAnimationFrame(fn) { frames.set(++sequence, fn); return sequence },
  cancelAnimationFrame: id => frames.delete(id), performance: { now: () => clock },
  setTimeout() {}, clearTimeout() {},
  matchMedia(query) {
    assert.equal(query, '(prefers-reduced-motion: reduce)')
    return motion
  }
})
// Reproducible shuffle only inside this isolated test context.
vm.runInContext('Math.random=(()=>{let seed=20261213;return ()=> (seed=seed*16807%2147483647)/2147483647})()',env)
env.window = env
const load = file => vm.runInContext(read(file), env, { filename: file })
load('geometry.js')
load('view.js')
load('mesh-check.js')
const inspections = [], mesh = env.ArchMesh
env.ArchMesh = { ...mesh, inspect(source, input) {
  const record = { source, input:{...input} }
  const result = mesh.inspect(source, input)
  inspections.push({ ...record, ok:result.ok })
  return result
} }
let lastFrame
const render = env.ArchView.render
env.ArchView.render = (model, options = {}) => render(model, options.file ? options : {
  ...options, onFrame: frame => { lastFrame = frame }
})
load('practice.js')
load('app.js')

function tick(ms = 17) {
  clock += ms
  const batch = [...frames.values()]
  frames.clear()
  for (const fn of batch) fn(clock)
}
const scene = () => ui.scene.innerHTML
const value = id => Number(ui[id].value)
const pose = () => [value('yaw'), value('pitch')]
function click(id) { ui[id].emit('click'); tick() }
function slide(id, n) { ui[id].value = String(n); ui[id].emit('input'); tick() }
function key(key, modifiers = {}) {
  let prevented = false
  ui.scene.emit('keydown', { key, ...modifiers, preventDefault() { prevented = true } })
  tick()
  return prevented
}

// Capture the actual download while the renderer still holds the displayed frame.
async function verifyExport(percent) {
  const before = scene(), frame = lastFrame
  const index = downloads.length
  ui.exports.open = true
  click('obj')
  assert.equal(downloads.length, index + 1)
  const [filename, objBlob] = downloads[index]
  assert.equal(filename, 'arch-12m-13pcs-' + percent + 'pct.obj')
  assert.equal(frames.size, 0)
  assert.equal(scene(), before)
  assert.equal(lastFrame, frame)
  assert.ok(frame)
  assert.equal(ui.explodeValue.textContent, percent + '%')
  require('./precision.cjs').verify({
    obj: await objBlob.text(), svg: scene(), frame:lastFrame,
    span:12, rise:4, count:13, explode:percent/100, yaw:30, pitch:20
  })
  ui.exports.open=true
  ui.exports.emit('toggle')
  assert.equal(ui.notice.textContent,'')
  click('objY')
  const [yName,yBlob]=downloads.at(-1)
  assert.equal(yName,'arch-12m-13pcs-'+percent+'pct-y-up-tri.obj')
  assert.equal(await yBlob.text(),env.ArchGeometry.toOBJ(env.ArchGeometry.build({explode:percent/100}),{up:'Y',triangles:true}))
  assert.equal(scene(),before)
  assert.match(ui.exportCheck.textContent,/19 件.*3\.12 m/)
  assert.match(ui.notice.textContent,/Y 向上/)
  click('objZ')
  assert.equal(downloads.at(-1)[0],'arch-12m-13pcs-'+percent+'pct-z-up-tri.obj')
  assert.equal(await downloads.at(-1)[1].text(),env.ArchGeometry.toOBJ(env.ArchGeometry.build({explode:percent/100}),{triangles:true}))
  assert.equal(ui.exports.open,false)
  assert.equal(document.activeElement,summary)
}

// Compare the dialog's real inspector inputs, including damaged copies, to
// the download after the dialog closes. Never replace the inspector's verdict.
async function auditPose(percent) {
  const span = value('span'), count = value('count'), rise = value('rise')
  const [yaw,pitch] = pose()
  const input = {span,count}
  const modes = ['clean','axis','units','winding','degenerate']
  function select(mode, button = mode) {
    const first = inspections.length
    ui[button].emit('click') // No animation frame allowed to hide a stale read.
    assert(ui.audit.open)
    assert.equal(frames.size, 0)
    assert(inspections.length > first, mode+' must inspect OBJ data')
    const record = inspections.at(-1)
    assert.equal(typeof record.source, 'string')
    assert.deepEqual(record.input, input)
    assert.equal(record.ok, mode==='clean')
    for (const name of modes) assert.equal(ui[name]['aria-pressed'], String(name===mode))
    assert.equal(ui.auditStatus.dataset.state, record.ok ? 'pass' : 'fail')
    assert.match(ui.auditStatus.textContent, /\p{Script=Han}/u)
    assert.match(ui.auditDetail.textContent, /\p{Script=Han}/u)
    const row = {axis:'auditAxis',units:'auditUnits',winding:'auditWinding',degenerate:'auditDegenerate'}
    for (const [name,field] of Object.entries(row)) {
      assert.equal(ui[field].dataset.state,mode===name?'fail':'pass')
    }
    assert.equal(ui.auditClosed.dataset.state,'pass')
    assert.equal(ui.lineFrom.textContent===ui.lineTo.textContent,mode==='clean')
    assert(record.source.split('\n').includes(ui.lineTo.textContent))
    if (mode==='winding') assert.match(ui.auditWinding.textContent,/1 面内向.*4 条同向边/)
    if (mode==='degenerate') assert.match(ui.auditDegenerate.textContent,/3 面.*零面积 1 面/)
    if (mode==='axis') assert.match(ui.auditAxis.textContent,/向上 \+Y/)
    assert.match(ui.auditPlot.innerHTML, /<svg\b[\s\S]*<\/svg>/)
    assert.doesNotMatch(ui.auditPlot.innerHTML, /NaN|Infinity/)
    return record.source
  }
  const clean = select('clean', 'diagnose')
  assert.equal(ui.play.dataset.playing, 'false')
  assert.equal(ui.explodeValue.textContent, percent + '%')
  assert.equal(lastFrame.model.explode, percent/100)
  const counts = (ui.auditCount.textContent.match(/\d+/g) || []).map(Number)
  for (const prefix of ['o ', 'v ', 'f ']) {
    const n = clean.split('\n').filter(line => line.startsWith(prefix)).length
    assert(n > 0 && counts.includes(n), 'dialog count for '+prefix)
  }
  const screen = scene()
  const geometry = source => (source.match(/^[vf] .+$/gm) || []).join('\n')
  const variants = new Set([geometry(clean)])
  for (const mode of modes.slice(1)) {
    const changed = geometry(select(mode))
    assert(changed && !variants.has(changed), mode+' must alter real OBJ vertices or faces')
    variants.add(changed)
    assert.equal(scene(), screen)
    assert.equal(env.ArchGeometry.toOBJ(lastFrame.model), clean)
    assert.deepEqual([value('span'),value('rise'),value('count'),value('explode'),...pose()],
      [span,rise,count,percent,yaw,pitch])
  }
  assert.equal(select('clean'), clean)
  select('axis') // Even leaving a faulty copy selected must not affect export.
  ui.audit.open = false
  ui.audit.emit('close')
  tick(5000)
  assert.equal(scene(), screen)
  const index = downloads.length
  click('obj')
  assert.equal(downloads.length, index+1)
  const [name,blob] = downloads[index]
  assert.match(name, /\.obj$/)
  assert(blob instanceof Blob)
  assert(Buffer.from(await blob.arrayBuffer()).equals(Buffer.from(clean)), 'audited bytes differ from download')
  const obj = await blob.text()
  assert.equal(require('./mesh-check.js').inspect(obj, input).ok, true)
  require('./precision.cjs').verify({obj,svg:scene(),frame:lastFrame,span,rise,count,explode:percent/100,yaw,pitch})
}

// Simulated DOM only. Selection below represents the result of native radio
// navigation. A browser smoke test separately covers actual focus traversal.
async function practiceRoundCheck() {
  const radios=Array.from({length:5},(_,i)=>ui['pick'+i])
  const names=['无故障','轴向错误','尺度错误','面绕序错误','面退化']
  const keys=['clean','axis','units','winding','degenerate']
  const dialog=ui.practiceDialog
  const read=id=>ui[id].textContent
  const blank=()=>{
    assert.equal(ui.practiceResult.hidden,true)
    assert.equal(read('practiceVerdict'),'')
    assert.equal(read('practiceReason'),'')
    assert.equal(ui.nextQuestion.hidden,true)
    assert(!/data-state|a5311d|ffa58a|×|<polyline|<title|<desc|正确|错误/.test(ui.practicePlot.innerHTML))
    assert.equal(ui.practicePlot['aria-label'],undefined,'no dynamic answer in image alt text')
    for(const id of ['practicePlot','practiceVerdict','practiceReason','practiceTitle','guesses']) {
      assert.deepEqual(ui[id].dataset,{})
    }
  }
  function select(i) {
    assert(!radios[i].disabled)
    for(const r of radios) r.checked=false
    radios[i].checked=true
    radios[i].focus()
    radios[i].emit('change')
    assert.equal(ui.confirmGuess.disabled,false)
    blank()
  }
  function shortcut(key,extras={}) {
    let suppressed=false
    dialog.emit('keydown',{key,...extras,preventDefault(){suppressed=true}})
    return suppressed
  }
  let saves=0
  async function expectOriginal(original) {
    const count=downloads.length
    click('saveOriginal')
    assert.equal(downloads.length,count+1)
    const [filename,blob]=downloads.at(-1)
    assert.equal(filename,'arch-'+value('span')+'m-'+value('count')+'pcs-'+value('explode')+'pct.obj')
    assert(original.equals(Buffer.from(await blob.arrayBuffer())))
    saves++
  }
  const orders=[]
  for(const [span,rise,count,pct] of [[12,4,13,45],[6,3,7,20],[18,1.5,23,67]]) {
    slide('span',span); slide('rise',rise); slide('count',count); slide('explode',pct)
    click('obj')
    const original=Buffer.from(await downloads.at(-1)[1].arrayBuffer())
    const snapshot=scene()
    click('practice')
    assert(dialog.open)
    for(let round=0;round<2;round++){
      const order=[]
      for(let step=0;step<5;step++){
        assert.equal(document.activeElement,ui.practiceTitle)
        assert(read('practiceTitle').endsWith((step+1)+' / 5'))
        blank()
        assert.equal(ui.confirmGuess.disabled,true)
        assert(radios.every(r=>!r.disabled && !r.checked))
        click('confirmGuess'); click('nextQuestion')
        assert.equal(read('practiceReason'),'')
        assert(radios.every(r=>!r.checked))

        // Derive the answer from what the learner can observe, independent of
        // the shuffled deck, then verify against the actual inspected OBJ.
        const index=read('refUp')!==read('obsUp')?1:read('refDepth')!==read('obsDepth')?2:
          Number(read('obsEdge'))===0?4:read('refNormal')!==read('obsNormal')?3:0
        order.push(index)
        const input=inspections.at(-1).source
        assert.equal(input,mesh.inject(original.toString(),keys[index]))
        const report=mesh.inspect(input,{span,count})
        assert.equal(report.ok,index===0)
        assert.equal(ui.practicePlot.innerHTML,mesh.plot(report,{blind:true}))
        await expectOriginal(original)
        blank()
        const guess=round===0?(index+1)%5:index
        for (const key of ['Tab','Escape','ArrowDown','ArrowUp','Enter',' ','0','6']) {
          assert.equal(shortcut(key),false)
        }
        for (const flag of ['ctrlKey','metaKey','altKey','shiftKey','defaultPrevented','isComposing','repeat']) {
          assert.equal(shortcut('1',{[flag]:true}),false)
        }
        assert(radios.every(r=>!r.checked))
        select((guess+2)%5)
        if (round===0) {
          assert(shortcut(String(guess+1)))
          assert.equal(document.activeElement,radios[guess])
          assert.deepEqual(radios.map(r=>r.checked),radios.map((_,i)=>i===guess))
          blank()
        } else select(guess)
        click('confirmGuess')
        assert.equal(ui.practiceResult.hidden,false)
        assert.equal(ui.nextQuestion.hidden,false)
        assert.equal(document.activeElement,ui.practiceVerdict)
        assert(radios.every(r=>r.disabled))
        assert.equal(shortcut('2'),false)
        assert(radios[guess].checked)
        const verdict=read('practiceVerdict')
        assert(verdict.includes(round===0?'正确答案是“'+names[index]+'”':'判断正确 · '+names[index]))
        assert(read('practiceReason').length>15)
        assert.equal(ui.practicePlot.innerHTML,mesh.plot(report))
        if(step===4) assert(verdict.includes('本轮答对 '+(round*5)+' / 5'))
        click('confirmGuess')
        assert.equal(verdict,read('practiceVerdict'))
        await expectOriginal(original)
        assert.equal(scene(),snapshot)
        click('nextQuestion')
      }
      assert.equal(new Set(order).size,5)
      orders.push(order.join(''))
    }
    blank()
    dialog.open=false
    dialog.emit('close')
    assert.equal(document.activeElement,ui.practice)
    assert.equal(shortcut('3'),false)
    assert.equal(ui.practicePlot.innerHTML,'')
    const n=downloads.length
    click('saveOriginal')
    assert.equal(downloads.length,n)
    click('obj')
    assert(original.equals(Buffer.from(await downloads.at(-1)[1].arrayBuffer())))
  }
  assert(new Set(orders).size>1,'exercise should vary the case order')
  click('sample'); click('play'); tick(720)
  assert.equal(value('explode'),30)
  click('practice')
  assert.equal(ui.play.dataset.playing,'false')
  assert.equal(frames.size,0)
  assert(inspections.at(-2).source===env.ArchGeometry.toOBJ(lastFrame.model))
  dialog.open=false; dialog.emit('close')
  ui.explode.value='37'; ui.explode.emit('input')
  assert.equal(frames.size,1)
  ui.practice.emit('click')
  assert.equal(lastFrame.model.explode,.37)
  assert.equal(frames.size,0)
  assert(inspections.at(-2).source===env.ArchGeometry.toOBJ(lastFrame.model))
  dialog.open=false; dialog.emit('close')
  console.log('Practice OK — 6 shuffled rounds, 30 prompts, '+saves+' original Blob matches, 1–5 key events, simulated focus, frozen and pending poses')
}

async function run() {
  tick()
  const initial = scene()
  assert.match(initial, /<svg\b[\s\S]*<\/svg>/)
  assert.deepEqual(['span', 'rise', 'count', 'explode'].map(value), [12, 4, 13, 0])
  assert.deepEqual(pose(), [30, 20])
  assert.equal(ui.playText.textContent, '逐步装配')
  for (const stop of [100, 45, 20, 10, 0, 100]) {
    click('play')
    assert.equal(value('explode'), stop)
    assert.equal(ui.explodeValue.textContent, stop + '%')
    assert.equal(frames.size, 0, 'a reduced-motion step must finish in one paint')
  }
  reduce(false)
  assert.equal(ui.playText.textContent, '播放装配')
  assert.equal(frames.size, 0)
  click('after')
  ui.exports.open = true
  document.activeElement = ui.obj
  document.emit('keydown', { key:'Escape', shiftKey:true })
  assert.equal(ui.exports.open, true)
  document.emit('keydown', { key:'Escape' })
  assert.equal(ui.exports.open, false)
  assert.equal(document.activeElement, summary)
  click('help')
  assert(ui.manual.open)
  ui.manual.open = false
  slide('rise', 6)
  slide('span', 6)
  assert.equal(+ui.rise.max, 3)
  assert.equal(value('rise'), 3)
  assert.equal(parseFloat(ui.radius.textContent), 3)
  const halfCircle = scene()
  slide('count', 23)
  assert.notEqual(scene(), halfCircle)
  click('front')
  assert.deepEqual(pose(), [0, 0])
  const marked = scene()
  ui.dims.checked = false
  ui.dims.emit('change'); tick()
  assert.notEqual(scene(), marked)
  click('plan')
  assert.equal(value('pitch'), 90)
  click('iso')
  assert.deepEqual(pose(), [30, 20])
  slide('yaw', -75); slide('pitch', 15)
  for (const modifier of ['altKey','shiftKey','metaKey','ctrlKey','isComposing','defaultPrevented']) {
    for (const name of ['ArrowLeft','Home']) {
      assert.equal(key(name, { [modifier]:true }), false)
      assert.deepEqual(pose(), [-75,15])
    }
  }
  assert(key('ArrowLeft')); assert.deepEqual(pose(), [-80,15])
  assert(key('ArrowUp')); assert.deepEqual(pose(), [-80,20])
  assert(key('ArrowRight')); assert.deepEqual(pose(), [-75,20])
  assert(key('ArrowDown')); assert.deepEqual(pose(), [-75,15])
  assert(key('Home'))
  assert.deepEqual(pose(), [30, 20])
  ui.scene.emit('pointerdown', { isPrimary:true, button:0, pointerId:7, clientX:35, clientY:60 })
  assert.equal(ui.scene.captured,7)
  const move = id => ui.scene.emit('pointermove', { pointerId:id, clientX:75, clientY:80 })
  move(2)
  assert.equal(frames.size,0)
  move(7); move(7)
  assert.equal(frames.size,1,'drag events should share a single paint')
  tick()
  assert.deepEqual(pose(),[12,27])
  ui.scene.emit('pointercancel',{pointerId:7})
  move(7)
  assert.equal(frames.size,0)
  click('iso')
  click('before')
  const exploded = scene()
  assert.equal(value('explode'), 100)
  click('after')
  const joined = scene()
  assert.equal(value('explode'), 0)
  assert.notEqual(joined, exploded)
  slide('explode', 45)
  assert(![joined, exploded].includes(scene()))
  ui.exports.open = true
  click('svg')
  assert.equal(ui.exports.open,false)
  click('obj')
  assert.equal(downloads.length, 2)
  const [[svgName, svg], [objName, obj]] = downloads
  assert.match(svgName, /\.svg$/i)
  assert.match(objName, /\.obj$/i)
  assert.match(await svg.text(), /<svg\b[\s\S]*<\/svg>/)
  const source = await obj.text()
  assert.match(source, /^v /m)
  assert.match(source, /^f /m)
  const shape = env.ArchGeometry.build({ span: 6, rise: 3, count: 23, explode: 0.45 })
  assert.equal(source, env.ArchGeometry.toOBJ(shape), 'OBJ must match current controls')
  assert.equal(await svg.text(), env.ArchView.render(shape,{ yaw:30, pitch:20, dims:false, file:true }))
  click('play'); tick(500)
  assert(value('explode')<45,'assembly should continue from the scrubber')
  click('obj')
  assert.equal(frames.size,0,'export should freeze the selected pose')
  assert.equal(await downloads[2][1].text(),env.ArchGeometry.toOBJ(env.ArchGeometry.build({
    span:6, rise:3, count:23, explode:value('explode')/100
  })))

  click('after'); click('play')
  for (let i = 0; i < 20; i++) tick(80)
  const midway = value('explode')
  assert(midway > 0 && midway < 100)
  click('play')
  const paused = scene()
  tick(1200)
  assert.equal(scene(), paused)
  assert.equal(frames.size, 0, 'paused animation still scheduled')
  click('play')
  for (let i = 0; i < 100; i++) tick(80)
  assert.equal(value('explode'), 0)
  assert.equal(scene(), joined)
  click('play'); tick(150); click('reset'); tick(2000)
  assert.equal(scene(), initial)
  assert.equal(frames.size, 0)
  slide('span',7.5)
  assert.equal(+ui.rise.max,3.7)
  assert(!/NaN|Infinity/.test(scene()))

  slide('count', 7)
  click('front')
  ui.dims.checked = false
  ui.dims.emit('change')
  click('play'); tick(200); click('sample')
  assert.deepEqual(['span','rise','count','explode'].map(value), [12,4,13,45])
  assert.equal(+ui.rise.max, 6)
  assert.deepEqual(pose(), [30,20])
  assert(ui.dims.checked)
  assert.equal(frames.size, 0)
  await verifyExport(45)
  click('play'); tick(720)
  const animated = value('explode')
  assert.equal(animated,30)
  assert.equal(ui.play.dataset.playing, 'true')
  await verifyExport(animated)
  assert.equal(ui.play.dataset.playing, 'false')

  click('play'); tick(240)
  const partial = value('explode')
  assert(partial > 20 && partial < animated)
  reduce(true); tick(5000)
  assert.equal(ui.playText.textContent, '逐步装配')
  assert.equal(value('explode'), partial)
  assert.equal(frames.size, 0)
  click('play')
  assert.equal(value('explode'), 20)
  reduce(false); tick(5000)
  assert.equal(ui.playText.textContent, '播放装配')
  assert.equal(value('explode'), 20)
  assert.equal(frames.size, 0)
  // Export before the requested animation frame gets a chance to run.
  ui.explode.value = '37'
  ui.explode.emit('input')
  assert.equal(frames.size,1)
  ui.obj.emit('click')
  assert.equal(frames.size,0)
  assert.equal(ui.explodeValue.textContent, '37%')
  require('./precision.cjs').verify({
    obj:await downloads.at(-1)[1].text(),svg:scene(),frame:lastFrame,
    span:12,rise:4,count:13,explode:.37,yaw:30,pitch:20
  })
  console.log('Controls OK — keyboard, pointer, motion settings, assembly, reset, SVG export, screen vs OBJ at 45%, '+animated+'% and pending 37%')
  ui.explode.value='42'
  ui.explode.emit('input')
  ui.objY.emit('click')
  assert.equal(frames.size,0)
  assert.equal(await downloads.at(-1)[1].text(),env.ArchGeometry.toOBJ(env.ArchGeometry.build({explode:.42}),{up:'Y',triangles:true}))
  click('play'); tick(240)
  assert.equal(ui.play.dataset.playing,'true')
  click('objY')
  assert.equal(ui.play.dataset.playing,'false')
  assert.equal(await downloads.at(-1)[1].text(),env.ArchGeometry.toOBJ(env.ArchGeometry.build({explode:value('explode')/100}),{up:'Y',triangles:true}))
  console.log('Y-up controls OK — notice, name, focus, pending input, playback pause and unchanged view')
  click('sample')
  await auditPose(45)
  click('play'); tick(720)
  assert.equal(ui.play.dataset.playing, 'true')
  assert.equal(value('explode'), 30)
  await auditPose(30)
  for (const [id,n] of [['span',14],['count',17],['explode',37]]) {
    ui[id].value = String(n)
    ui[id].emit('input')
  }
  assert.equal(frames.size, 1)
  assert.equal(lastFrame.model.explode, .30)
  await auditPose(37)
  console.log('Audit OK — four distinct mesh faults isolated, clean OBJ bytes verified at 45%, playing 30% and pending 37%')
  await practiceRoundCheck()
}
run().catch(error => {
  console.error(error.stack.match(/(?:app.js|controls.test.cjs|precision.cjs|mesh-check.js):\d+/)?.[0], error.message.split('\n')[0].slice(0, 200))
  process.exitCode = 1
})
