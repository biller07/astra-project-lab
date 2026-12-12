'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
const html=read('poison.html')

// Test the page's own scripts using the markup's IDs and lightweight controls.
// Actual browser key mapping, rendering and screen readers require a browser.
function page(hash='') {
  const nodes=new Map()
  let focus
  const node=tag=>({
    tag,children:[],attributes:{},hidden:false,disabled:false,textContent:'',classList:{toggle(){}},
    append(el) { this.children.push(el) },
    setAttribute(key,value) { this.attributes[key]=String(value) },
    replaceChildren() { this.children=[] },
    click() { if(!this.disabled) this.onclick() },
    focus() { focus=this }
  })
  for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g)){
    assert(!nodes.has(id))
    nodes.set(id,node(tag))
  }
  const get=id=>{assert(nodes.has(id),'unknown id '+id);return nodes.get(id)}
  const context=vm.createContext({location:{hash},document:{documentElement:{},getElementById:get,createElement:node}})
  for(const [,file] of html.matchAll(/<script defer src="([\w.-]+)"/g)) vm.runInContext(read(file),context,{filename:file})
  const picker=i=>get('prompts').children[i].children[2]
  const text=el=>el.textContent+el.children.map(text).join(' ')
  return {
    get,picker,focus:()=>focus,text:id=>text(get(id)),click:id=>get(id).click(),
    choose(i,v) {
      const select=picker(i)
      assert.equal(select.tag,'select')
      assert(select.children.some(el=>el.value===v))
      select.value=v
      select.onchange()
    },
    slide(i) { get('cursor').value=String(i);get('cursor').oninput() },
    evidence(i) { get('answers').children[i].click() }
  }
}

function submit(p) {
  const values=['2','9','yes','pending']
  values.forEach((v,i)=>p.choose(i,v))
  p.click('lock')
}

test('entry, controls and scripts are local and native with no global key interception or storage',()=>{
  assert.match(read('index.html'),/href="poison.html"/)
  assert.match(html,/href="ack.html"/)
  for(const [,file] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert.match(file,/^[\w.-]+$/)
    assert(fs.existsSync(path.join(__dirname,file)))
  }
  assert.match(html,/type="range" id="cursor"/)
  assert.match(html,/id="reviewTitle" tabindex="-1"/)
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html+read('poison-page.js')+read('poison.js'),/onkeydown|preventDefault|localStorage|sessionStorage|indexedDB|getUserMedia|MediaRecorder|fetch\(|<textarea/)
})

test('answers remain hidden until all four choices lock, language changes preserve inputs',()=>{
  const p=page()
  assert(p.get('inspect').hidden)
  assert.equal(p.get('events').children.length,0)
  assert.equal(p.get('answers').children.length,0)
  assert(p.get('lock').disabled)
  p.choose(0,'3')
  p.click('lang')
  assert.equal(p.picker(0).value,'3')
  p.click('lock')
  assert(p.get('inspect').hidden)
  p.choose(1,'8')
  p.choose(2,'yes')
  p.choose(3,'dead')
  p.click('lock')
  assert.equal(p.focus(),p.get('reviewTitle'))
  assert.equal(p.get('answers').children.length,4)
  assert.match(p.text('answers'),/Predicted Retry 3.*Observed Retry 2/)
  assert.match(p.text('event'),/8s · start/)
  assert.equal(p.get('prompts').children.length,0)
})

test('the same second contains two different states and all evidence jumps focus the range',()=>{
  const p=page()
  submit(p)
  assert.match(p.text('step'),/9 \/ 10/)
  assert.match(p.text('event'),/9s · fail/)
  assert.match(p.text('state'),/尚未进入/)
  p.click('next')
  assert.match(p.text('event'),/9s · dead/)
  assert.match(p.text('state'),/自动重试停止/)
  p.click('prev')
  assert.match(p.text('event'),/9s · fail/)
  const positions=[7,9,8,29]
  positions.forEach((index,i)=>{
    p.evidence(i)
    assert.equal(p.focus(),p.get('cursor'))
    assert.equal(Number(p.get('cursor').value),index)
    assert.equal(p.get('events').children[index].attributes['aria-current'],'step')
  })
  assert.match(p.text('state'),/仍待重试/)
  assert.match(p.text('metrics'),/尝试 10 次.*重试 9 次/)
  p.click('after')
  assert.equal(p.get('events').children.length,10)
  p.slide(7)
  assert.match(p.text('metrics'),/尝试 3 次.*重试 2 次/)
  p.slide(8)
  p.click('lang')
  assert.match(p.get('cursor').attributes['aria-valuetext'],/9s · fail.*No dead-letter/)
  p.slide(9)
  assert.match(p.text('state'),/Dead-lettered/)
  p.click('before')
  assert.equal(p.get('events').children.length,30)
})

test('a fresh exercise clears choices, logs and verdicts and restores keyboard focus',()=>{
  const p=page('#en')
  submit(p)
  p.click('reset')
  assert.equal(p.focus(),p.picker(0))
  assert(p.get('inspect').hidden)
  assert.equal(p.get('lock').disabled,true)
  for(const id of ['answers','events','state','event','metrics']) assert.equal(p.text(id),'')
  for(let i=0;i<4;i++) assert.equal(p.picker(i).value,'')
})
