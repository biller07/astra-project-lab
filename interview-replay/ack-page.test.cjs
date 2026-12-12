'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const html = fs.readFileSync(path.join(__dirname,'ack.html'),'utf8')

// Load the actual local scripts in HTML order. This small DOM double tests
// choices, feedback and the clock. It makes no assertions about layout.
function practice(hash='') {
  let ms = 0, tick
  function element(tag) {
    return {
      tag,hidden:false,disabled:false,children:[],textContent:'',
      setAttribute(name,value) { this[name]=value },
      append(...items) { this.children.push(...items) },
      replaceChildren() { this.children=[] },
      click() { if (!this.disabled && !this.hidden) this.onclick() }
    }
  }
  const nodes = new Map()
  for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g)) {
    assert(!nodes.has(id))
    nodes.set(id,element(tag))
  }
  const get = id => {assert(nodes.has(id),'missing '+id);return nodes.get(id)}
  const context=vm.createContext({
    location:{hash},document:{getElementById:get,createElement:element,documentElement:{}},
    performance:{now:()=>ms},setInterval(fn) { tick = fn }
  })
  for (const [,name] of html.matchAll(/<script defer src="([\w.-]+)"/g))
    vm.runInContext(fs.readFileSync(path.join(__dirname,name),'utf8'),context,{filename:name})
  const text = el => typeof el==='string'?el:el.textContent+el.children.map(text).join(' ')
  return {
    get, click:id=>get(id).click(), advance:elapsed=>{ms+=elapsed; tick()},
    pick:(i,value)=>get('matrix').children[i].children[value?1:2].click(),
    text:id=>text(get(id)), results:()=>get('comparison').children.map(text)
  }
}

test('entry point, local scripts and styles have no parent path or service dependency',()=>{
  const home = fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  assert.match(home,/href="ack.html"/)
  for (const [,asset] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.match(asset,/^[\w.-]+$/)
    assert(fs.existsSync(path.join(__dirname,asset)))
  }
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html,/<(?:textarea|input|audio|video|form)\b/)
})

test('first prediction, read both logs, second independent answer, compare and reset',()=>{
  const p=practice()
  assert(p.get('evidence').hidden)
  assert.equal(p.get('lanes').children.length,0)
  p.click('advance')
  assert.equal(p.text('seconds'),'01:00')
  assert(p.get('advance').disabled)
  p.advance(11000)
  p.pick(0,true)
  p.click('lang')
  assert.equal(p.text('seconds'),'00:49')
  assert.equal(p.get('matrix').children[0].children[1]['aria-pressed'],'true')
  for(const i of [1,2,3]) p.pick(i,true)
  p.click('advance')
  assert.equal(p.get('evidence').hidden,false)
  assert.equal(p.get('outcome').hidden,true)
  assert.deepEqual(p.get('lanes').children.map(l=>l.children.length),[9,9])
  assert.match(p.text('lanes'),/6s  dedup/)
  p.advance(84000)
  p.click('advance')
  assert.equal(p.text('seconds'),'01:00')
  assert(p.get('advance').disabled)
  assert(p.get('matrix').children.every(row=>row.children.slice(1).every(b=>b['aria-pressed']==='false')))
  for(const i of [0,1,2,3]) p.pick(i,i!==3)
  p.click('advance')
  assert.equal(p.get('outcome').hidden,false)
  const comparison=p.results()
  assert.equal(comparison.length,4)
  assert.match(comparison[2],/start × 2.*0s, 5s.*R1 Yes ✓.*R2 Yes ✓.*Log Yes/)
  assert.match(comparison[3],/apply × 1.*1s.*R1 Yes ×.*R2 No ✓.*Log No/)
  p.click('advance')
  assert(p.get('outcome').hidden)
  assert.equal(p.text('lanes'),'')
  assert.equal(p.text('comparison'),'')
  assert.equal(p.text('why'),'')
})

test('timeout locks partial choices, does not infer No, never replaces an answer with a sample',()=>{
  const p=practice('#en')
  p.click('advance')
  p.pick(1,false)
  p.advance(60000)
  assert.match(p.text('phase'),/locked/)
  p.click('advance')
  p.advance(75000)
  assert.match(p.text('deadlines'),/Time up.*Time up/)
  assert.match(p.results()[0],/R1 Blank.*R2 Blank/)
  assert.match(p.results()[1],/R1 No ×.*R2 Blank/)
  assert.doesNotMatch(p.text('resultTitle'),/Scripted/)
})

test('scripted example is labelled and disconnected from a fresh attempt',()=>{
  const p=practice()
  p.click('demo')
  assert.match(p.text('resultTitle'),/合成演示/)
  assert.match(p.results()[3],/第 1 轮 是 ×.*第 2 轮 否 ✓.*日志 否/)
  p.click('advance')
  p.click('advance')
  assert.equal(p.get('advance').disabled,true)
  assert.equal(p.get('evidence').hidden,true)
  assert.equal(p.get('demo').hidden,true)
})
