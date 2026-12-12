'use strict'
// Offline controller checks. The DOM and clock are simulated, the model and SVG are real.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = file => fs.readFileSync(require('node:path').join(__dirname, file), 'utf8')
const html = read('index.html')
const scripts = ['geometry.js', 'view.js', 'app.js']
assert.deepEqual([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map(m => m[1]), scripts)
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
env.window = env
const load = file => vm.runInContext(read(file), env, { filename: file })
load('geometry.js')
load('view.js')
let lastFrame
const render = env.ArchView.render
env.ArchView.render = (model, options = {}) => render(model, options.file ? options : {
  ...options, onFrame: frame => { lastFrame = frame }
})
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
}
run().catch(error => {
  console.error(error.stack.match(/(?:app.js|controls.test.cjs|precision.cjs):\d+/)?.[0], error.message.split('\n')[0].slice(0, 200))
  process.exitCode = 1
})
