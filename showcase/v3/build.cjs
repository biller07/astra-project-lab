'use strict'
const fs=require('node:fs')
const path=require('node:path')
const film=require('./film.js')
const input=require('./inputs.json')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
function timestamp(frame){
  const ms=Math.round(1000*frame/film.fps)
  return '00:00:'+String(Math.floor(ms/1000)).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
function outputs(){
  const page=read('player.html').replace('/*FILM*/',()=>read('film.js'))
    .replace('/*INPUT*/',()=>JSON.stringify(input).replaceAll('<','\\u003c'))
    .replace('/*PREDICT*/',()=>read('predict.js'))
  const subs=film.cues.map(([frame,caption],i)=>{
    return timestamp(frame)+' --> '+timestamp(film.cues[i+1]?.[0]??film.frames)+'\n'+caption+'\n'
  }).join('\n')
  return {'v3-replay.html':page,'v3.zh-Hans.vtt':'WEBVTT\n\n'+subs}
}
if(require.main===module) {
  for(const [name,contents] of Object.entries(outputs())){
    fs.writeFileSync(path.join(__dirname,name),contents)
    console.log(name,Buffer.byteLength(contents),'bytes')
  }
}
module.exports=outputs
