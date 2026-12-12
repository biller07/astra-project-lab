// Two independent timed attempts against the same immutable sequence of events.
const AckDrill = (() => {
  const seconds = 60
  function analyze(trace) {
    if (trace?.scenario !== 'timeout') throw Error('Expected the lost-acknowledgement trace')
    return ['before','after'].flatMap(key => {
      const events = trace[key]
      if (!Array.isArray(events) || events[0]?.kind !== 'enqueue' || events.at(-1)?.kind !== 'ack' ||
          !events.some(e => e.kind === 'timeout') ||
          events.some((e,i) => e.id !== 'M1' || !Number.isFinite(e.time) ||
            e.time < (i ? events[i-1].time : 0))) throw Error('Invalid M1 timeline')
      return ['start','apply'].map(kind => {
        const times = events.filter(e => e.kind === kind).map(e => e.time)
        return {key,kind,times,repeat:times.length>1}
      })
    })
  }

  function create(trace, now = () => performance.now()) {
    const facts = analyze(trace)
    let phase, deadline, answers, expired
    function reset() {
      phase = 'ready'
      deadline = null
      answers = [Array(4).fill(null),Array(4).fill(null)]
      expired = [false,false]
    }
    reset()
    const round = () => phase==='first' ? 0 : phase==='second' ? 1 : -1
    function lock(timedOut) {
      expired[round()] = timedOut
      phase = phase==='first' ? 'review' : 'done'
      deadline = null
    }
    function sync() {
      if (deadline===null) return phase==='done' ? 0 : seconds
      const remaining = deadline-now()
      if (remaining<=0) {
        lock(true)
        return phase==='done' ? 0 : seconds
      }
      return Math.ceil(remaining/1000)
    }
    function start() {
      if (phase!=='ready' && phase!=='review') return
      phase = phase==='ready' ? 'first' : 'second'
      deadline = now()+seconds*1000
    }
    function pick(i,value) {
      sync()
      if (round()<0 || !Number.isInteger(i) || i<0 || i>=4 || typeof value!=='boolean') return
      answers[round()][i] = value
    }
    function submit() {
      sync()
      if (round()>=0 && answers[round()].every(v=>v!==null)) lock(false)
    }
    function read() {
      const left = sync()
      return {
        phase,left,expired:expired.slice(),answers:answers.map(a=>a.slice()),
        results:phase==='done' ? facts.map((f,i)=>({
          ...f, times:f.times.slice(), first:answers[0][i], second:answers[1][i]
        })) : null
      }
    }
    return {start,pick,submit,reset,read}
  }

  // A scripted example. These choices are intentionally separate from the log.
  function demo(trace) {
    const run = create(trace,()=>0)
    for (const choices of [[true,true,true,true],[true,true,true,false]]) {
      run.start()
      choices.forEach((value,i)=>run.pick(i,value))
      run.submit()
    }
    return run.read()
  }
  return {analyze,create,demo,seconds}
})()
if (typeof module !== 'undefined') module.exports = AckDrill
