'use strict'
const fs=require('node:fs')
const path=require('node:path')
const film=require('./film.js')
const input=require('./meshes.json')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
function timestamp(frame){
  const ms=Math.round(1000*frame/film.fps)
  return '00:00:'+String(Math.floor(ms/1000)).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
function outputs(){
  require('./mesh.js').inspect(input)
  const page=read('player.html').replace('/*LIB*/',()=>['mesh.js','scene.js','film.js'].map(read).join('\n;\n'))
    .replace('/*INPUT*/',()=>JSON.stringify(input).replaceAll('<','\\u003c'))
    .replace('/*LICENSE*/',()=>read('LICENSE'))
  const {cues}=film
  const subs=cues.map(([frame,caption],i)=>{
    return timestamp(frame)+' --> '+timestamp(cues[i+1]?.[0]??film.frames)+'\n'+caption+'\n'
  }).join('\n')
  return {'bridge.html':page,'bridge.zh-Hans.vtt':'WEBVTT\n\n'+subs}
}
if(require.main===module) {
  for(const [name,contents] of Object.entries(outputs())){
    fs.writeFileSync(path.join(__dirname,name),contents)
    console.log(name,Buffer.byteLength(contents),'bytes')
  }
}
module.exports=outputs
