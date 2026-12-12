'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const read=file=>readFileSync(join(__dirname,file),'utf8')
const html=read('triage.html')

function page() {
  const nodes=new Map()
  let active, tick
  const node=tag=>({
    tag,children:[],textContent:'',attrs:{},
    focus(){active=this}, append(child){this.children.push(child)},replaceChildren(){this.children=[]},
    setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}
  })
  for(const [,tag,id] of html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g)) nodes.set(id,node(tag))
  const get=id=>{assert(nodes.has(id),'missing '+id);return nodes.get(id)}
  const document={getElementById:get,documentElement:{},createElement:node,addEventListener(k,fn){this[k]=fn}}
  const context=vm.createContext({document,location:{hash:''},setInterval(fn){tick=fn;return 1},clearInterval(){tick=null}})
  for (const [,script] of html.matchAll(/<script defer src="([\w.-]+)"/g)) vm.runInContext(read(script),context,{filename:script})
  return {get,document,active:()=>active,tick:()=>tick?.(),playing:()=>!!tick,
    click:id=>get(id).onclick(), choose:id=>get('actions').children.find(b=>b.id==='pick-'+id).onclick()}
}

test('standalone page uses native keyboard controls without persistence or free input',()=>{
  assert.match(read('index.html'),/href="triage.html"/)
  for(const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    assert.match(ref,/^[\w.-]+$/)
    assert(read(ref).length>0)
  }
  assert.match(html,/type="range"/)
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html+read('triage-page.js')+read('triage.js'),/localStorage|sessionStorage|indexedDB|fetch\(|getUserMedia|onkeydown|preventDefault|<textarea|<form/)
})

test('only chosen probes appear until diagnosis, then replay is keyboard-addressable and reset clears rendered evidence',()=>{
  const p=page()
  assert(p.get('replay').hidden)
  assert.equal(p.get('log').children.length,0)
  p.choose('queue')
  assert.equal(p.active(),p.get('title'))
  assert.equal(p.get('checks').children.length,1)
  p.click('lang')
  p.choose('hash')
  p.choose('ledger')
  assert.equal(p.get('checks').children.length,3)
  assert.equal(p.get('log').children.length,0)
  p.choose('manySame')
  assert.match(p.get('verdict').textContent,/again/)
  assert.equal(p.get('log').children.length,9)
  p.click('play')
  assert.equal(p.get('cursor').value,0)
  p.tick()
  assert.match(p.get('frame').textContent,/2 \/ 9/)
  p.get('cursor').value='6'
  p.get('cursor').oninput()
  assert.equal(p.playing(),false)
  assert.match(p.get('cursor').attrs['aria-valuetext'],/dedup/)
  p.click('next')
  assert.match(p.get('frame').textContent,/ack/)
  p.click('play')
  p.tick()
  assert.equal(p.playing(),false)
  p.click('play')
  p.document.hidden=true
  p.document.visibilitychange()
  assert.equal(p.playing(),false)
  p.click('variant')
  assert.match(p.get('title').textContent,/Case 2/)
  for(const id of ['choice','route','frame','source','current']) assert.equal(p.get(id).textContent,'')
  assert.equal(p.get('log').children.length,0)
  assert.equal(p.get('checks').children.length,0)
})
