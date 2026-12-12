// A retry is an actual redelivery. A failed attempt alone never establishes
// dead-lettering. Preserve event order even when timestamps are equal.
const PoisonDrill = (() => {
  function frames(events) {
    let attempts=0, retries=0, dead=false, previous=-1
    return events.map(({time,id,kind}) => {
      if (id!=='M1' || !Number.isFinite(time) || time<0 || time<previous || dead ||
          !['enqueue','start','retry','fail','dead'].includes(kind)) throw Error('Invalid poison event')
      previous=time
      if (kind==='retry') retries++
      if (kind==='start') attempts++
      if (kind==='dead') dead=true
      return {time,id,kind,attempts,retries,dead}
    })
  }

  function diagnose(trace) {
    if (trace.scenario!=='poison') throw Error('Expected poison trace')
    const before=frames(trace.before), after=frames(trace.after)
    const start=after.findLastIndex(e=>e.kind==='start')
    const stop=after.findIndex(e=>e.kind==='dead')
    const fail=after.findLastIndex(e=>e.kind==='fail')
    if (start<0 || fail<=start || stop<=fail || before.at(-1)?.time!==trace.horizon ||
        before.at(-1).kind!=='fail' || after[stop].time>trace.horizon) throw Error('Incomplete poison trace')
    return [
      {side:'after',index:start,answer:String(after[start].retries)},
      {side:'after',index:stop,answer:String(after[stop].time)},
      {side:'after',index:fail,answer:after[fail].dead?'yes':'no'},
      {side:'before',index:before.length-1,answer:before.at(-1).dead?'dead':'pending'}
    ]
  }

  const options=[['0','1','2','3'],['4','8','9','10'],['yes','no'],['dead','pending','success']]
  function create(trace) {
    const facts=diagnose(trace)
    let choices,locked,side,index
    function reset() {
      choices=options.map(()=>'')
      locked=false
      side='after'
      index=0
    }
    reset()
    function pick(i,v) {
      if (!locked && Number.isInteger(i) && options[i]?.includes(v)) choices[i]=v
    }
    function lock() {
      if (locked || choices.includes('')) return
      locked=true
      const row=facts.find((f,i)=>f.answer!==choices[i]) || facts[0]
      seek(row.side,row.index)
    }
    function seek(which,i) {
      if (!locked || !['before','after'].includes(which) || !Number.isInteger(i)) return
      side=which
      index=Math.max(0,Math.min(trace[side].length-1,i))
    }
    function read() {
      return {locked,choices:choices.slice(),side,index,
        review:locked?facts.map((f,i)=>({...f,correct:choices[i]===f.answer})):null}
    }
    return {read,pick,lock,seek,reset}
  }
  return {frames,diagnose,create,options}
})()
if (typeof module!=='undefined') module.exports=PoisonDrill
