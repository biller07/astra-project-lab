// One synthetic operation. No I/O, timer, randomness or external service.
(function (root) {
  'use strict'
  const worlds = Object.freeze(['empty', 'lost'])
  const policies = Object.freeze(['blind', 'keyed', 'reconcile'])
  const conditions = Object.freeze(['normal', 'expired', 'inconclusive'])
  const intent = Object.freeze({ key: 'K7', payload: 'BLUE+1' })

  function localLog() {
    return [
      '00 s  PLAN     ' + intent.key + '  ' + intent.payload,
      '01 s  SEND     A1  ' + intent.key,
      '04 s  TIMEOUT  A1',
      '05 s  PENDING  ' + intent.key
    ]
  }

  // The lookup policy sees only the reply, never the simulator's hidden world.
  function decide(reply) {
    if (!reply || reply.request !== 'A1' || reply.key !== intent.key ||
        reply.payload !== intent.payload || reply.final !== true) return 'hold'
    if (reply.status === 'CLOSED_EMPTY' && reply.receipt === null) return 'retry'
    if (reply.status === 'APPLIED' && typeof reply.receipt === 'string' &&
        /^R[1-9][0-9]*$/.test(reply.receipt)) return 'accept'
    return 'hold'
  }

  function run(world, policy, condition = 'normal') {
    if (!worlds.includes(world) || !policies.includes(policy) || !conditions.includes(condition)) {
      throw new RangeError('Unknown timeout fixture')
    }
    const receipts = []
    const cache = new Map()
    const events = []
    const keyed = policy === 'keyed'

    // Only a completed effect occupies the key. The mapping and effect are
    // assumed to take effect together. A hit returns the old receipt unchanged.
    function apply(request) {
      const previous = cache.get(request.key)
      if (previous) {
        if (previous.payload !== request.payload) throw new Error('Key and payload conflict')
        return previous
      }
      const receipt = { ...request, ref: 'R' + (receipts.length + 1) }
      receipts.push(receipt)
      if (keyed) cache.set(request.key, receipt)
      return receipt
    }

    const initial = { ...intent, request: 'A1' }
    const first = world === 'lost' ? apply(initial) : null
    // A final negative assertion fences A1. A missing lookup row does not.
    const proof = { ...initial, final: true, status: first ? 'APPLIED' : 'CLOSED_EMPTY',
      receipt: first ? first.ref : null }
    if (condition === 'expired') cache.clear()

    let action = 'retry'
    if (policy === 'reconcile') {
      const reply = condition === 'inconclusive' ? null : proof
      events.push({ kind: 'lookup', result: reply ? reply.status : 'UNKNOWN' })
      action = decide(reply)
    }
    if (action === 'retry') {
      const next = { ...intent, request: 'A2' }
      events.push({ kind: 'send', ...next })
      const result = apply(next)
      events.push({ kind: result.request === next.request ? 'apply' : 'reuse', receipt: result.ref })
    } else if (action === 'accept') {
      events.push({ kind: 'accept', receipt: proof.receipt })
    } else {
      events.push({ kind: 'hold' })
    }
    return { world, policy, condition, local: localLog(), proof, events, receipts,
      pending: action === 'hold', attempts: 1 + Number(action === 'retry') }
  }

  // Keep the audience's decision separate from all evidence disclosed later.
  function create() {
    let choice, policy, condition
    function reset() {
      choice = policy = null
      condition = 'normal'
    }
    reset()
    function judge(value) {
      if (!choice && ['none', 'done', 'unknown'].includes(value)) choice = value
    }
    function select(value) {
      if (choice && policies.includes(value)) policy = value
    }
    function change(value) {
      if (!policy || !conditions.includes(value)) return
      condition = value
      if (value === 'expired') policy = 'keyed'
      if (value === 'inconclusive') policy = 'reconcile'
    }
    function view() {
      const local = localLog()
      if (!choice) return { stage: 'judge', local }
      if (!policy) return { stage: 'choose', local, choice }
      const rows = policies.map(id => ({ id, cases: worlds.map(w => run(w, id, condition)) }))
      return { stage: 'review', local, choice, policy, condition, rows }
    }
    return { judge, select, change, reset, view }
  }

  const api = Object.freeze({ create, run, decide, worlds, policies, conditions })
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.RemoteDrill = api
})(globalThis)
