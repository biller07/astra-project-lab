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
    querySelector(q) { assert.equal(q,'summary'); return { focus() {} } },
    showModal() { this.open = true }
  }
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
  setTimeout() {}, clearTimeout() {}, matchMedia: () => ({ matches: false })
})
env.window = env
for (const file of scripts) vm.runInContext(read(file), env, { filename: file })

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

async function run() {
  tick()
  const initial = scene()
  assert.match(initial, /<svg\b[\s\S]*<\/svg>/)
  assert.deepEqual(['span', 'rise', 'count', 'explode'].map(value), [12, 4, 13, 0])
  assert.deepEqual(pose(), [30, 20])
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
  ui.scene.emit('keydown', { key: 'ArrowLeft' }); tick()
  assert.notEqual(value('yaw'), -75)
  ui.scene.emit('keydown', { key: 'Home' }); tick()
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
  console.log('Controls OK — parameters, views, keyboard, pointer, assembly, pause, reset, SVG and OBJ')
}
run().catch(error => {
  console.error(error.stack.match(/(?:app.js|controls.test.cjs):\d+/)?.[0], error.message.slice(0, 200))
  process.exitCode = 1
})
