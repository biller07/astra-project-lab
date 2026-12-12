// Optional read-only verification against the two local, saved Model I/O captures.
// Usage: node capture.cjs <capture-directory> <local-lab-repo> [--write]
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const vm=require('node:vm')
const A=require('./mesh.js')
const revision='8307dd2335f2e59a4159c6c0414033ba0fb55dbb'
const sha=b=>createHash('sha256').update(b).digest('hex')
const hashes={
  'geometry.js':'abef384e34960351ddaafb1ccb53e51c646619068c29cda72851a29edacd8ac3',
  'z-45.obj':'15b66630f67122f617b330ff1b0f21753a19a7646353404b5964f6f972279859',
  'y-45.obj':'c7111265c1eae610e29d4763c129e8ba4f33727112e22102f548822ed7adf0cc',
  'ty-45.obj':'3145d7d17e7c61d2c9cc4222536899a450461823029b4dfe4d3adafbdd930eaa',
  'control':'3180fd2c0c42b8435073d61db21dcdf7b6255914438147e30790bb6144886774',
  'export':'c57bd728f609aedb54f8abc557e4ae946130ce2dde02343adeeb0154ceb1cd88'
}
function checked(key,b){
  assert.equal(sha(b),hashes[key],key)
  return b.toString('utf8')
}
function obj(s){
  const points=[], groups=[]
  for(const line of s.trim().split('\n')){
    const [key,...values]=line.trim().split(/\s+/)
    if(key==='o')groups.push({name:values[0],faces:[]})
    else if(key==='v')points.push(values.map(Number))
    else if(key==='f')groups.at(-1).faces.push(values.map(x=>Number(x)-1))
    else assert.equal(key,'#')
  }
  return {points,groups}
}
function run([root,repo,flag]){
  assert.ok(root&&repo&&(!flag||flag==='--write'),'two local inputs required')
  const raw=spawnSync('git',['--no-optional-locks','-C',repo,'show',revision+':arch-studio/geometry.js'],
    {env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_NO_LAZY_FETCH:'1'},timeout:10000})
  assert.equal(raw.status,0,'release unavailable')
  const context={module:{exports:{}}}
  vm.runInNewContext(checked('geometry.js',raw.stdout),context)
  const G=context.module.exports
  const pose={span:12,rise:4,count:13,explode:0.45}
  const model=G.build(pose)
  const get=(dir,name,key=name)=>checked(key,fs.readFileSync(path.join(root,dir,name)))
  const imported={...JSON.parse(get('downloads','import.json','export')),
    ...JSON.parse(get('axis-only','import.json','control'))}
  const source=obj(G.toOBJ(model))
  const runs=['z','y','ty'].map(key=>{
    const name=key+'-45.obj'
    const original=obj(get(key==='y'?'axis-only':'downloads',name))
    const generated=obj(G.toOBJ(model,{up:key==='z'?'Z':'Y',triangles:key==='ty'}))
    assert.deepEqual(original.groups,generated.groups)
    assert.equal(original.points.length,generated.points.length)
    original.points.forEach((v,i)=>assert.ok(A.distance(v,generated.points[i])<2e-12))
    const {assetUp,meshes}=imported[name]
    assert.equal(meshes.length,1)
    const {points,groups}=meshes[0]
    return {key,assetUp,points,groups:groups.map(({name,indices})=>({name,indices}))}
  })
  const packed={revision,pose,experiment:{os:'macOS 26.5',reader:'Model I/O · MDLAsset',preserveTopology:false},hashes,source,runs}
  const result=A.inspect(packed)
  const bytes=Buffer.from(JSON.stringify(packed)+'\n')
  const file=path.join(__dirname,'meshes.json')
  if(flag==='--write')fs.writeFileSync(file,bytes)
  assert.ok(bytes.equals(fs.readFileSync(file)))
  console.log('3 OBJ files, 468 imported positions, 57 groups. SHA-256',sha(bytes))
  console.log(result.map(r=>[r.key,r.up,r.triangles,r.open,r.error]))
}
try{run(process.argv.slice(2))}catch(e){
  console.error('Capture verification failed',e.code||e.name,e.code==='ENOENT'?'missing input':e.message.split('\n')[0].slice(0,110))
  process.exitCode=1
}
