// Logical events for one synthetic message. The original timed engine is independent.
(function (root) {
  'use strict'
  const plans = Object.freeze({
    early: Object.freeze(['mark', 'write']),
    late: Object.freeze(['write', 'mark']),
    atomic: Object.freeze(['stage', 'commit'])
  })
  const policies = Object.freeze(Object.keys(plans))
  const faults = Object.freeze(['between', 'beforeAck', 'none'])
  const phases = ['receive', 'lookup', 'first', 'second', 'crash', 'timeout', 'ack']

  function run(policy, fault = 'between') {
    if (!policies.includes(policy) || !faults.includes(fault)) throw new RangeError('未知策略或中断位置')
    const events = []
    let store = { writes: [], marked: false }
    let attempt = 0
    let staged = false
    let acked = false

    function emit(phase, kind) {
      events.push({ id: 'M1', policy, attempt, phase, kind,
        writes: [...store.writes], marked: store.marked, staged, acked })
    }

    function apply(operation) {
      switch (operation) {
        case 'mark':
          store.marked = true
          break
        case 'write':
          store.writes.push('W' + (store.writes.length + 1))
          break
        case 'stage':
          staged = true
          break
        case 'commit':
          if (!staged) throw new Error('没有待提交的事务')
          // One visible transition. There is no crash point inside this assignment.
          store = { writes: [...store.writes, 'W' + (store.writes.length + 1)], marked: true }
          staged = false
          break
      }
    }

    while (!acked) {
      attempt++
      emit('receive', attempt === 1 ? 'receive' : 'retry')
      emit('lookup', store.marked ? 'hit' : 'miss')
      if (store.marked) {
        emit('first', 'skip')
      } else {
        const [first, second] = plans[policy]
        apply(first)
        emit('first', first)
        const cutBetween = attempt === 1 && fault === 'between'
        if (!cutBetween) {
          apply(second)
          emit('second', second)
        }
        if (cutBetween || (attempt === 1 && fault === 'beforeAck')) {
          // Forget only uncommitted work. The next consumer reads the surviving marker.
          staged = false
          emit('crash', 'crash')
          emit('timeout', 'timeout')
          continue
        }
      }
      acked = true
      emit('ack', 'ack')
    }
    return events
  }

  // A skipped write has no second operation. Keep that lane's last snapshot on
  // screen without generating another event in the raw trace.
  function compare(fault = 'between') {
    const traces = policies.map(policy => run(policy, fault))
    const frames = []
    const last = []
    const attempts = Math.max(...traces.map(trace => trace.at(-1).attempt))
    for (let attempt = 1; attempt <= attempts; attempt++) {
      for (const phase of phases) {
        const current = traces.map(trace => trace.find(e => e.attempt === attempt && e.phase === phase))
        if (!current.some(Boolean)) continue
        const lanes = current.map((event, i) => {
          if (event) last[i] = event
          const snapshot = last[i]
          return { ...snapshot, writes: [...snapshot.writes], held: !event }
        })
        frames.push({ attempt, phase, lanes })
      }
    }
    return frames
  }

  const api = Object.freeze({ run, compare, plans, policies, faults })
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.CommitLab = api
})(globalThis)
