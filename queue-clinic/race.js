// Two synthetic deliveries of M1. One turn is a read, a write attempt, or an
// acknowledgement decision. A transaction protects the write pair, not the read.
(function (root) {
  'use strict'
  const policies = Object.freeze(['plain','unique','atomic'])
  const cuts = Object.freeze(['none','A','B'])
  const phases = ['read','write','ack']

  function orders(prefix = '') {
    if (prefix.length === 6) return [prefix]
    return ['A','B'].flatMap(actor => prefix.split(actor).length <= 3 ? orders(prefix + actor) : [])
  }
  const schedules = Object.freeze(orders())

  function check(order, cut) {
    if (!schedules.includes(order) || !cuts.includes(cut)) throw new RangeError('Invalid schedule or interruption')
  }

  // Move the next requested turn to the cursor. Keep the played prefix and
  // preserve the relative order of all other turns.
  function take(order, cursor, actor) {
    check(order, 'none')
    if (!['A','B'].includes(actor) || !Number.isInteger(cursor) || cursor < 0 || cursor > 6)
      throw new RangeError('Invalid turn')
    const at = order.indexOf(actor, cursor)
    if (at < 0) throw new RangeError('Consumer has finished')
    return order.slice(0,cursor) + actor + order.slice(cursor,at) + order.slice(at+1)
  }

  function trace(order, cut, policy) {
    const markers = [], commits = [], acknowledgements = []
    const workers = { A:{turn:0}, B:{turn:0} }
    let requests = 0, conflicts = 0
    return Array.from(order, (actor, i) => {
      const worker = workers[actor]
      const phase = phases[worker.turn++]
      let event
      if (phase === 'read') {
        requests++
        worker.hit = markers.length > 0
        event = worker.hit ? 'hit' : 'miss'
      } else if (phase === 'write') {
        if (worker.hit) {
          event = 'skip'
        } else if (policy !== 'plain' && markers.length > 0) {
          // Only the database constraint can reject a stale miss.
          conflicts++
          event = 'conflict'
        } else if (actor === cut) {
          worker.stopped = true
          if (policy === 'atomic') {
            event = 'rollback'
          } else {
            markers.push(actor)
            event = 'orphan'
          }
        } else {
          markers.push(actor)
          commits.push('W' + actor)
          event = 'commit'
        }
      } else if (worker.stopped) {
        event = 'stopped'
      } else if (!commits.length) {
        // An orphan marker is not proof of a completed business effect.
        event = 'hold'
      } else {
        const own = commits.includes('W' + actor)
        const ref = own ? 'W' + actor : commits[0]
        event = own ? 'ackNew' : 'ackDuplicate'
        acknowledgements.push({actor, ref, duplicate:!own})
      }
      return { step:i+1, actor, phase, event, requests, markers:[...markers], commits:[...commits],
        conflicts, acknowledgements:acknowledgements.map(a => ({...a})) }
    })
  }

  function replay(order = 'ABABAB', cut = 'none') {
    check(order, cut)
    const traces = Object.fromEntries(policies.map(p => [p, trace(order,cut,p)]))
    return { format:'queue-clinic/race-1', key:'M1', order, cut, traces }
  }
  const api = Object.freeze({ policies, cuts, schedules, take, replay })
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
    if (require.main === module) {
      const args = process.argv.slice(2)
      try {
        if (args.length > 2) throw new RangeError()
        const result = args.length === 1 && args[0] === '--all'
          ? schedules.flatMap(order => cuts.map(cut => replay(order,cut)))
          : replay(...args)
        process.stdout.write(JSON.stringify(result) + '\n')
      } catch {
        console.error('Usage: node race.js [ABABAB] [none|A|B] or node race.js --all')
        process.exitCode = 2
      }
    }
  } else root.RaceLab = api
})(globalThis)
