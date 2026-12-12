'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const {parseManifest,audit,redacted,redactedLocations} = require('../core.js')
const sample = require('../location-sample.js')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const record = (name,content) => ({name,bytes:Buffer.byteLength(content),sha256:sha(content)})
const actual = (name,content) => ({name,file:new Blob([content])})
const one = (sources,extras,incomplete=false) => [{sources,extras,incomplete}]
const none = {groups:[],unmatched:[],noDigest:[],incomplete:[]}
const fail = () => { throw Error('SYNTHETIC_READ_FAILURE') }

function traced(name,content,reads,intercept) {
  function trace(blob) {
    return {
      size:blob.size,
      slice:(a,b)=>trace(blob.slice(a,b)),
      async arrayBuffer() {
        reads.push(blob.size)
        if (intercept) await intercept(blob.size)
        return blob.arrayBuffer()
      }
    }
  }
  return {name,file:trace(new Blob([content]))}
}

test('four independent sample directories use one v1 manifest and retain all issue counts', async ()=>{
  const cases = {
    single:[one(['记录/潮汐.txt'],['新目录/涨落时刻.txt']),[1,2,1,3,0,1]],
    spread:[one(['记录/潮汐.txt'],['备份/潮位摘录.txt','新目录/涨落时刻.txt']),[1,2,1,4,1,1]],
    shared:[one(['归档/灯塔副本.txt','记录/灯塔.txt'],['备份/海岸信号.txt']),[0,3,1,4,0,1]],
    decoys:[[],[1,2,1,3,0,1]]
  }
  const first = await sample('single')
  for (const [name,[groups,counts]] of Object.entries(cases)) {
    const {text,files} = await sample(name)
    assert.equal(text,first.text)
    const manifest = parseManifest(text)
    const result = await audit(manifest,files)
    assert.deepEqual(result.locations.groups,groups)
    assert.deepEqual(result.locations.noDigest,['记录/风向.txt'])
    assert.deepEqual(result.unverified.map(r=>r.name),['记录/雨量.txt'])
    assert.deepEqual(['ok','missing','damaged','extra','duplicate','unverified'].map(k=>result[k].length),counts)
    if (name==='decoys') {
      const wrong = files.find(f=>f.name==='新目录/潮汐.txt')
      const a = Buffer.from(await first.files.at(-1).file.arrayBuffer())
      const b = Buffer.from(await wrong.file.arrayBuffer())
      assert.equal(a.length,b.length)
      assert.equal(a.filter((byte,i)=>byte!==b[i]).length,1)
      assert.equal(sha(a),manifest[0].sha256)
      assert.notEqual(sha(b),manifest[0].sha256)
      assert.deepEqual(result.locations.unmatched,['记录/潮汐.txt','记录/灯塔.txt'])
    }
  }
})

test('one full read only for a lone eligible extra, preserving the one-byte probe for other sizes', async ()=>{
  const a=[], b=[], c=[], d=[], ticks=[]
  const entries=[record('gone','abc'),{name:'empty-digest',bytes:4},{...record('todo','abcde'),pending:true}]
  const result=await audit(entries,[traced('new','abc',a),traced('x','abcd',b),
    traced('y','abcde',c),traced('z','abcdef',d)],{onProgress:({done,total})=>ticks.push([done,total])})
  assert.deepEqual([a,b,c,d],[[3],[1],[1],[1]])
  assert.deepEqual(ticks,[[0,4],[1,4],[2,4],[3,4],[4,4]])
  assert.deepEqual(result.locations,{...none,groups:one(['gone'],['new']),noDigest:['empty-digest']})
})

test('an extra preceding the original is hashed once after size damage is confirmed',async()=>{
  const a=[],b=[],order=[]
  const files=[traced('copy','content',a,()=>order.push('copy')),traced('at-path','cut',b,()=>order.push('original'))]
  const result=await audit([record('at-path','content')],files)
  assert.deepEqual(order,['original','copy'])
  assert.deepEqual([a,b],[[7],[1]])
  assert.deepEqual(result.locations.groups,one(['at-path'],['copy']))
  assert.equal(result.damaged[0].reason,'大小不符')
  assert.equal(result.extra.length,1)
})

test('a valid listed path, another listed duplicate, pending and unverified paths cannot become candidates',async()=>{
  const entries = [record('gone','bytes'),record('kept','bytes'),{...record('todo','bytes'),pending:true},
    record('unreadable','bytes'),{name:'old',bytes:5,modified:1}]
  const result=await audit(entries,[actual('kept','bytes'), actual('todo','bytes'),
    traced('unreadable','bytes',[],fail),actual('old','bytes')])
  assert.deepEqual(result.locations,{...none,unmatched:['gone']})
  assert.deepEqual(result.unverified.map(r=>r.name),['todo','unreadable','old'])
  const more=await audit(entries,[actual('kept','bytes'),actual('todo','bytes'),
    traced('unreadable','bytes',[],fail),actual('old','bytes'),actual('elsewhere','bytes')])
  assert.deepEqual(more.locations.groups,one(['gone'],['elsewhere']))
  assert.equal(more.duplicate.length,3)
})

test('neither size alone nor a matching digest with contradictory bytes nor a shortened digest counts', async ()=>{
  const result=await audit([{...record('old/path','abc'),bytes:4},{name:'old/nohash',bytes:3}],
    [actual('new/path','abc'),actual('new/nohash','abc'),actual('wrong','abcd')])
  assert.deepEqual(result.locations,{...none,unmatched:['old/path'],noDigest:['old/nohash']})
  await assert.rejects(audit([{name:'old',bytes:3,sha256:sha('abc').slice(0,12)}],[]),/64/)
  await assert.rejects(audit([record('../bad','a')],[]),/相对路径/)
})

test('normalized v1 map, uppercase digest, split buckets at equal length and no source mutation',async()=>{
  const manifest={version:1,files:{a:{...record('e\u0301','abc'),sha256:sha('abc').toUpperCase()},
    b:record('B','xyz')}}
  const entries=parseManifest(JSON.stringify(manifest))
  entries.forEach(Object.freeze)
  const files=[actual('copy2','xyz'),actual('copy1','abc')]
  files.forEach(Object.freeze)
  const result=await audit(Object.freeze(entries),Object.freeze(files))
  assert.deepEqual(result.locations.groups,[...one(['é'],['copy1']),...one(['B'],['copy2'])])
  assert.deepEqual(result.extra.map(row=>row.name),['copy2','copy1'])
  await assert.rejects(audit(entries,[actual('é','abc'),actual('e\u0301','xyz')]),/重复路径/)
})

test('many:many uses a single group with two lists and reuses hashes from duplicate detection',async()=>{
  const reads=[]
  const entries=Array.from({length:80},(_,i)=>record('gone'+i,'repeated'))
  const files=Array.from({length:100},(_,i)=>traced('copy'+i,'repeated',reads))
  const result=await audit(entries,files)
  assert.deepEqual(result.locations.groups,one(entries.map(r=>r.name).sort(),files.map(r=>r.name).sort()))
  assert.deepEqual(reads,Array(100).fill(8))
  assert.equal(result.duplicate.length,99)
  assert.equal(redactedLocations(result).groups[0].extras.length,100)
})

test('optional hash failure plus successful probe leaves v1 unchanged and marks the search incomplete',async()=>{
  const reads=[]
  const result=await audit([record('lost','abcd'),record('other','12345')],
    [traced('copy','abcd',reads,n=>{if(n>1)fail()})])
  assert.deepEqual(reads,[4,1])
  assert.deepEqual(result.locations,{...none,incomplete:['lost'],unmatched:['other']})
  assert.equal(result.unverified.length,0)
  assert.equal(result.extra.length,1)
  const short={name:'short',file:{size:4,arrayBuffer:async()=>new ArrayBuffer(3),slice:()=>new Blob(['a'])}}
  assert.deepEqual((await audit([record('lost','abcX')],[short])).locations.incomplete,['lost'])
})

test('failed probe, unknown metadata and unreadable peers never create a spurious unique result',async()=>{
  const list=[record('gone','abc'),record('other','12345')]
  const broken=traced('broken','abc',[],fail)
  const alone=await audit(list,[broken])
  assert.deepEqual(alone.locations,{...none,incomplete:['gone'],unmatched:['other']})
  assert.equal(alone.unverified.length,1)
  const peer=await audit(list,[broken,actual('moved','abc')])
  assert.deepEqual(peer.locations.groups,one(['gone'],['moved'],true))
  assert.deepEqual(peer.locations.unmatched,['other'])
  const unknown=await audit(list,[{name:'unknown',file:{get size(){fail()}}},actual('moved','abc')])
  assert.deepEqual(unknown.locations,{...none,groups:one(['gone'],['moved'],true),incomplete:['other']})
  assert.equal(redactedLocations(unknown).groups[0].incomplete,true)
})

test('an unreadable original cannot trigger an optional full read, even on a size mismatch',async()=>{
  const reads=[]
  const result=await audit([record('blocked','abc')],[traced('elsewhere','abc',reads),traced('blocked','x',[],fail)])
  assert.deepEqual(reads,[1])
  assert.deepEqual(result.locations,none)
  assert.equal(result.unverified.length,1)
})

test('empty files still require readable content and a complete trusted digest', async ()=>{
  const reads=[]
  const result=await audit([record('zero',''),{name:'no',bytes:0}],[traced('empty','',reads)])
  assert.deepEqual(reads,[0])
  assert.deepEqual(result.locations,{...none,groups:one(['zero'],['empty']),noDigest:['no']})
  const denied=await audit([record('zero','')],[traced('empty','',[],fail)])
  assert.deepEqual(denied.locations.incomplete,['zero'])
})

test('optional hash cancellation does not fall through to a probe or publish partial results, retry is clean',async()=>{
  const reads=[], ctrl=new AbortController(), entries=[record('gone','abc')]
  await assert.rejects(audit(entries,[traced('moved','abc',reads,()=>ctrl.abort())],{signal:ctrl.signal}),{name:'AbortError'})
  assert.deepEqual(reads,[3])
  const result=await audit(entries,[traced('moved','abc',reads)])
  assert.deepEqual(result.locations.groups,one(['gone'],['moved']))
  assert.deepEqual(reads,[3,3])
})

test('lone large extra uses bounded SHA-256 slices and a last-byte edit cannot match',async()=>{
  const limit=4*1024*1024, data=Buffer.alloc(limit+19,0x23), reads=[]
  const entries=[record('a',data)]
  const ok=await audit(entries,[traced('b',data,reads)])
  assert.deepEqual(ok.locations.groups,one(['a'],['b']))
  data[data.length-1]^=1
  const wrong=await audit(entries,[traced('b',data,reads)])
  assert.deepEqual(wrong.locations.unmatched,['a'])
  assert.deepEqual(reads,[limit,19,limit,19])
})

test('redaction links only existing issue IDs, retaining v1 and excluding paths, hash, sizes, metadata and arbitrary keys',async()=>{
  const secret='SYNTHETIC_ONLY'
  const entries=parseManifest(JSON.stringify({version:1,files:{[secret]:record(secret+'/old',secret)}}))
  const data=await audit(entries,[actual(secret+'/new',secret)])
  data.locations.groups[0].injected=secret
  const before=redacted(data), after=redactedLocations(data)
  assert.deepEqual(Object.keys(before),['version','counts','issues'])
  assert.deepEqual(after,{...before,kind:'location-review',...none,groups:one(['F0001'],['F0002'])})
  assert.doesNotMatch(JSON.stringify(after),/SYNTHETIC|[a-f0-9]{64}|bytes|name|sha256|modified|injected|originalPath/i)
  assert.deepEqual(redacted(data),before)
})
