'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Drill = require('./poison.js')
const trace = require('./poison-trace.js')

const blank = ['', '', '', '']
const right = ['2', '9', 'no', 'pending']
const wrong = ['3', '8', 'yes', 'dead']

function choose(drill, answers) {
  answers.forEach((answer, index) => drill.pick(index, answer))
}

function evidence(log, stopTime) {
  const kinds = log.after.map(event => event.kind)
  return [
    { side: 'after', index: kinds.lastIndexOf('start'), answer: '2' },
    { side: 'after', index: kinds.lastIndexOf('dead'), answer: stopTime },
    { side: 'after', index: kinds.lastIndexOf('fail'), answer: 'no' },
    { side: 'before', index: log.before.length - 1, answer: 'pending' }
  ]
}

function diagnosis({ side, index, answer }) {
  return { side, index, answer }
}

function checkReview(drill, answers, expected) {
  const state = drill.read()
  assert.equal(state.locked, true)
  assert.deepEqual(state.choices, answers)
  assert.deepEqual(
    state.review.map(item => ({ ...diagnosis(item), correct: item.correct })),
    expected.map((item, i) => ({ ...item, correct: item.answer === answers[i] }))
  )
}

function checkCursor(drill, side, index) {
  const state = drill.read()
  assert.equal(state.side, side)
  assert.equal(state.index, index)
}

test('each event has its own cumulative frame, including events at equal times', () => {
  assert.equal(trace.scenario, 'poison')
  assert.equal(trace.horizon, 10)
  assert.equal(trace.before.length, 30)
  assert.equal(trace.after.length, 10)
  for (const events of [trace.before, trace.after]) {
    const frames = Drill.frames(events)
    assert.equal(frames.length, events.length)
    events.forEach((event, index) => {
      const seen = events.slice(0, index + 1)
      const { time, kind, attempts, retries, dead } = frames[index]
      assert.deepEqual({ time, kind, attempts, retries, dead }, {
        time: event.time,
        kind: event.kind,
        attempts: seen.filter(row => row.kind === 'start').length,
        retries: seen.filter(row => row.kind === 'retry').length,
        dead: seen.some(row => row.kind === 'dead')
      })
    })
  }
})

test('the third start is retry two and the final failure precedes dead-lettering at second nine', () => {
  const facts = evidence(trace, '9')
  assert.deepEqual(Drill.diagnose(trace).map(diagnosis), facts)
  const [start, dead, fail] = facts
  const frames = Drill.frames(trace.after)
  assert.equal(frames[start.index].attempts, 3)
  assert.equal(frames[start.index].retries, 2)
  assert.ok(start.index < fail.index && fail.index < dead.index)
  assert.equal(frames[fail.index].time, 9)
  assert.equal(frames[dead.index].time, 9)
  assert.equal(frames[fail.index].dead, false)
  assert.equal(frames[dead.index].dead, true)
})

test('the original trace ends pending and the observation limit does not imply dead-lettering', () => {
  const frames = Drill.frames(trace.before)
  const last = frames.length - 1
  assert.ok(frames[last].time <= trace.horizon)
  assert.equal(frames[last].dead, false)
  assert.deepEqual(diagnosis(Drill.diagnose(trace)[3]), {
    side: 'before', index: last, answer: 'pending'
  })
})

test('moving fail and dead to the horizon changes the diagnosis and grading without merging frames', () => {
  const moved = structuredClone(trace)
  const facts = evidence(moved, '10')
  const [, dead, fail] = facts
  moved.after[fail.index].time = moved.horizon
  moved.after[dead.index].time = moved.horizon
  const frames = Drill.frames(moved.after)
  assert.equal(frames[fail.index].time, 10)
  assert.equal(frames[dead.index].time, 10)
  assert.equal(frames[fail.index].dead, false)
  assert.equal(frames[dead.index].dead, true)
  assert.deepEqual(Drill.diagnose(moved).map(diagnosis), facts)
  const drill = Drill.create(moved)
  choose(drill, right)
  drill.lock()
  checkReview(drill, right, facts)
  assert.deepEqual(Drill.diagnose(trace).map(diagnosis), evidence(trace, '9'))
})

test('partial answers cannot lock or seek, and a locked mixed submission cannot be edited', () => {
  const drill = Drill.create(trace)
  const initial = drill.read()
  assert.equal(initial.locked, false)
  assert.deepEqual(initial.choices, blank)
  assert.equal(initial.review, null)
  const mixed = ['3', '9', 'yes', 'pending']
  choose(drill, mixed.slice(0, 3))
  drill.lock()
  const partial = drill.read()
  assert.equal(partial.locked, false)
  assert.equal(partial.review, null)
  assert.deepEqual(partial.choices, ['3', '9', 'yes', ''])
  drill.seek(partial.side === 'before' ? 'after' : 'before', 2)
  checkCursor(drill, partial.side, partial.index)
  drill.pick(3, mixed[3])
  drill.lock()
  checkReview(drill, mixed, evidence(trace, '9'))
  choose(drill, ['2', '8', 'no', 'dead'])
  checkReview(drill, mixed, evidence(trace, '9'))
})

test('seeking after lock keeps same-second evidence distinct and clamps to each side', () => {
  const drill = Drill.create(trace)
  const facts = evidence(trace, '9')
  choose(drill, right)
  drill.lock()
  for (const { side, index } of facts) {
    drill.seek(side, index)
    checkCursor(drill, side, index)
  }
  for (const side of ['after', 'before']) {
    drill.seek(side, -7)
    checkCursor(drill, side, 0)
    drill.seek(side, trace[side].length + 100)
    checkCursor(drill, side, trace[side].length - 1)
  }
  checkReview(drill, right, facts)
})

test('snapshots and separate sessions isolate personal choices, review grades and a fresh attempt', () => {
  const a = Drill.create(trace)
  const b = Drill.create(trace)
  const initial = a.read()
  choose(a, wrong)
  a.lock()
  assert.deepEqual(initial.choices, blank)
  assert.equal(initial.review, null)
  assert.deepEqual(b.read().choices, blank)
  const facts = evidence(trace, '9')
  checkReview(a, wrong, facts)
  const snapshot = a.read()
  // Both frozen snapshots and mutable detached copies preserve session state.
  Reflect.set(snapshot.choices, 0, '2')
  Reflect.set(snapshot.review[0], 'correct', true)
  Reflect.set(snapshot.review[1], 'answer', '8')
  checkReview(a, wrong, facts)
  choose(b, right)
  b.lock()
  checkReview(b, right, facts)
  checkReview(a, wrong, facts)
  a.reset()
  const reset = a.read()
  assert.equal(reset.locked, false)
  assert.deepEqual(reset.choices, blank)
  assert.equal(reset.review, null)
  checkReview(b, right, facts)
  choose(a, right)
  a.lock()
  checkReview(a, right, facts)
})
