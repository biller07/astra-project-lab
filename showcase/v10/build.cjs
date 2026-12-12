// Node 24. Read only the two fixed JSON literals, never execute the input page.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {inflateSync}=require('node:zlib')
const {parse,rows}=require('./src/recipe.js')
const score=require('./src/score.js')
const file=(...p)=>path.join(__dirname,...p)
const get=name=>fs.readFileSync(file(name))
const text=name=>get(name).toString('utf8')
const digest=b=>createHash('sha256').update(b).digest('hex')
const ids=['celadon','low']
const pins={
  celadon:'53b440f685c5fa2e9b656c7a3f4196c11fadc3940c45ca42c5b351b4b1c4c850',
  low:'6e6f701720edf659180a9aaabcdd764483de1ffbeb75ee7621a05dcaa227d482'
}
// Pocket Peony's strict reader with the same decompression bound as the original.
function readCard(png){
  const {recipe,pieces,stride}=parse(png)
  const compressed=Buffer.concat(pieces)
  const {buffer,engine}=inflateSync(compressed,{maxOutputLength:1600*stride,info:true})
  if(engine.bytesWritten!==compressed.length)throw Error('damaged')
  const check=rows(stride)
  check.push(buffer);check.end()
  return recipe
}
function checked(data,buffers){
  assert.deepEqual(Object.keys(data.runs),ids)
  const cards={}
  for(const id of ids){
    const b=buffers[id],r=data.runs[id]
    assert.equal(digest(b),pins[id],id)
    assert.equal(r.input.sha256,pins[id])
    assert.equal(b.length,r.input.bytes)
    assert.deepEqual(readCard(b),r.input.view)
    cards[id]=b.toString('base64')
  }
  return {data,cards,buffers}
}
function extract(html=text('peony.html')){
  const lines=html.split('\n')
  function value(key){
    const prefix='const '+key+'='
    const matches=lines.filter(line=>line.startsWith(prefix))
    assert.equal(matches.length,1,key)
    const raw=matches[0].slice(prefix.length),parsed=JSON.parse(raw)
    assert.ok(raw===JSON.stringify(parsed),'unexpected literal: '+key)
    return parsed
  }
  const cards=value('cards')
  assert.deepEqual(Object.keys(cards),ids)
  const buffers={}
  for(const id of ids){
    buffers[id]=Buffer.from(cards[id],'base64')
    assert.ok(buffers[id].toString('base64')===cards[id],'invalid base64')
  }
  return checked(value('observations'),buffers)
}
function saveAssets(input){
  fs.mkdirSync(file('inputs'))
  for(const id of ids)fs.writeFileSync(file('inputs',id+'.png'),input.buffers[id])
  fs.writeFileSync(file('inputs','views.json'),JSON.stringify(input.data,null,2)+'\n')
}
function fromAssets(){
  const inputs=Object.fromEntries(ids.map(id=>[id,get('inputs/'+id+'.png')]))
  return checked(JSON.parse(text('inputs/views.json')),inputs)
}
function compose({data,cards}){
  const source=name=>text('src/'+name)
  const values={LICENSE:text('LICENSE'),FLOWER:source('flower.js'),RECIPE:source('recipe.js'),
    SCORE:source('score.js'),PAINT:source('paint.js'),PLAYER:source('player.js'),
    DATA:JSON.stringify(data),CARDS:JSON.stringify(cards)}
  for(const item of [values.DATA,values.CARDS])assert.ok(!item.includes('<'),'invalid data')
  const page=source('player.html.in').replace(/@@([A-Z]+)@@/g,(_,key)=>{
    assert.ok(Object.hasOwn(values,key),key)
    return values[key]
  })
  assert.ok(!/@@|https?:\/\/|<script[^>]+src=/i.test(page))
  return {'peony.html':Buffer.from(page),'peony.zh-Hans.vtt':Buffer.from(score.vtt())}
}
function run(mode){
  if(mode==='--extract'){
    saveAssets(extract())
    console.log('Extracted two synthetic PNGs and views.json into inputs/')
    return
  }
  assert.ok(['--check','--build','--from-inputs'].includes(mode),'Use --check, --extract, --build or --from-inputs')
  const output=compose(mode==='--from-inputs'?fromAssets():extract())
  if(mode!=='--check')fs.mkdirSync(file('rebuilt'),{recursive:true})
  for(const [name,b] of Object.entries(output)){
    if(mode==='--check')assert.ok(b.equals(get(name)),'mismatch '+name)
    else fs.writeFileSync(file('rebuilt',name),b)
    console.log(name,b.length,digest(b))
  }
}
module.exports={file,get,text,digest,readCard,extract,compose}
if(require.main===module)run(process.argv[2]||'--check')
