// Independent of the solver. Never look at the search outcome when freezing a map.
'use strict'
const {encode}=require('../experiment.js')
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')
function sample() {
  return Array.from({length:108},(_,i)=>{
    const seed=2026121300+i,blocked=i>=96
    let state=seed
    const cells=Array.from({length:345},(_,id)=>{
      state=(state+0x6d2b79f5)>>>0
      let x=Math.imul(state^(state>>>15),state|1)
      x^=x+Math.imul(x^(x>>>7),x|61)
      const r=((x^(x>>>14))>>>0)/4294967296
      return (blocked&&id%23===11)||r<0.24?0:r<0.43?5:1
    })
    cells[162]=cells[182]=1
    const code=encode({preset:'random',seed,weighted:true,grid:{cols:23,rows:15,cells,start:162,goal:182}})
    const id=(blocked?'B':'R')+String(blocked?i-95:i+1).padStart(3,'0')
    return {id,seed,group:blocked?'barrier':'raw',code}
  })
}
function source(){
  return '// Frozen maps only. No search or reachability filtering. See study/PLAN.md.\n'+
    '(function (root,rows) {\n  rows.forEach(Object.freeze)\n  Object.freeze(rows)\n'+
    "  if (typeof module === 'object' && module.exports) module.exports=rows\n  else root.RouteCohort=rows\n})(globalThis,[\n  "+
    sample().map(row=>JSON.stringify(row)).join(',\n  ')+'\n])\n'
}
if(require.main===module){
  const path=join(__dirname,'cohort.js')
  if(process.argv[2]==='--create')writeFileSync(path,source(),{flag:'wx'})
  if(readFileSync(path,'utf8')!==source()) throw Error('Frozen map manifest mismatch')
  console.log('108 fixed map codes reproduced without search')
}
module.exports={sample,source}
