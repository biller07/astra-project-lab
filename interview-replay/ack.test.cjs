'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const Drill = require('./ack.js')
const trace = require('./ack-trace.js')

const empty = [null, null, null, null]
const expected = [
  { times: [0, 3], repeat: true },
  { times: [1, 4], repeat: true },
  { times: [0, 5], repeat: true },
  { times: [1], repeat: false }
]

function practice(events = trace) {
  // Start off zero to catch deadlines calculated from the clock origin.
  let ms = 123456
  const drill = Drill.create(events, () => ms)
  return { drill, advance(delta) { ms += delta } }
}

function answer(drill, choices) {
  choices.forEach((value, index) => drill.pick(index, value))
  drill.submit()
}

function checkState(drill, phase, first, second, left) {
  const state = drill.read()
  assert.equal(state.phase, phase)
  assert.deepEqual(state.answers, [first, second])
  if (left !== undefined) assert.equal(state.left, left)
  if (phase !== 'done') assert.equal(state.results, null)
  return state
}

function checkResults(drill, first, second, facts = expected) {
  const { results } = checkState(drill, 'done', first, second)
  assert.deepEqual(
    results.map(({ first, second, times, repeat }) => ({ first, second, times, repeat })),
    facts.map(({ times, repeat }, i) => ({ first: first[i], second: second[i], times, repeat }))
  )
}

test('start measures processing and apply measures writes, regardless of retry or dedup', () => {
  assert.equal(trace.scenario, 'timeout')
  assert.equal(trace.before.length, 8)
  assert.equal(trace.after.length, 8)
  const facts = Drill.analyze(trace)
  assert.deepEqual(facts.map(({ times, repeat }) => ({ times, repeat })), expected)
})

test('changing the last dedup to apply changes the evidence in both analysis and final review', () => {
  const changed = structuredClone(trace)
  const skipped = changed.after.find(event => event.id === 'M1' && event.kind === 'dedup')
  assert.ok(skipped)
  skipped.kind = 'apply'
  const facts = [...expected.slice(0, 3), { times: [1, skipped.time], repeat: true }]
  assert.deepEqual(Drill.analyze(changed).map(({ times, repeat }) => ({ times, repeat })), facts)

  const { drill } = practice(changed)
  const first = [true, true, true, false]
  const second = [true, true, true, true]
  drill.start()
  answer(drill, first)
  drill.start()
  answer(drill, second)
  checkResults(drill, first, second, facts)
})

test('only a complete round can be submitted early, including answers of false', () => {
  const { drill, advance } = practice()
  const first = [false, true, false, true]
  const second = [false, false, false, false]
  checkState(drill, 'ready', empty, empty)
  answer(drill, first)
  checkState(drill, 'ready', empty, empty)
  drill.start()
  checkState(drill, 'first', empty, empty, 60)
  advance(17000)
  answer(drill, first.slice(0, 3))
  checkState(drill, 'first', [false, true, false, null], empty, 43)
  drill.pick(3, true)
  drill.submit()
  checkState(drill, 'review', first, empty)
  answer(drill, second)
  advance(300000)
  checkState(drill, 'review', first, empty)
  drill.start()
  checkState(drill, 'second', first, empty, 60)
  answer(drill, second.slice(0, 3))
  checkState(drill, 'second', first, [false, false, false, null], 60)
  drill.pick(3, false)
  drill.submit()
  checkResults(drill, first, second)
  answer(drill, first)
  checkResults(drill, first, second)
})

test('exact deadlines preserve partial answers, and review consumes no second-round time', () => {
  const { drill, advance } = practice()
  const first = [null, false, null, true]
  const second = [true, null, false, null]
  drill.start()
  drill.pick(1, false)
  advance(59000)
  drill.pick(3, true)
  checkState(drill, 'first', first, empty, 1)
  advance(1000)
  checkState(drill, 'review', first, empty)
  advance(720000)
  drill.start()
  checkState(drill, 'second', first, empty, 60)
  drill.pick(0, true)
  drill.pick(2, false)
  advance(60000)
  checkResults(drill, first, second)
})

test('late actions lock empty rounds even if no read or timer tick occurred during the wait', () => {
  const { drill, advance } = practice()
  drill.start()
  advance(90000)
  drill.pick(0, true)
  checkState(drill, 'review', empty, empty)
  drill.start()
  advance(60001)
  drill.submit()
  checkResults(drill, empty, empty)
})

test('read snapshots isolate nested answers and final evidence from subsequent edits', () => {
  const { drill } = practice()
  const first = [true, true, false, false]
  const second = [false, true, true, false]
  drill.start()
  const initial = drill.read()
  answer(drill, first)
  assert.deepEqual(initial.answers, [empty, empty])
  const review = drill.read()
  // Frozen snapshots and detached mutable copies both satisfy isolation.
  Reflect.set(review.answers[0], 0, false)
  Reflect.set(review.answers[1], 2, true)
  checkState(drill, 'review', first, empty)
  drill.start()
  answer(drill, second)
  checkResults(drill, first, second)
  const done = drill.read()
  Reflect.set(done.answers[1], 0, true)
  Reflect.set(done.results[0], 'first', false)
  Reflect.set(done.results[0].times, 0, 999)
  checkResults(drill, first, second)
})

test('reset discards unfinished rounds, deadlines and previous results before replay', () => {
  const { drill, advance } = practice()
  const first = [true, true, true, false]
  const second = [false, false, true, true]
  drill.start()
  drill.pick(0, true)
  advance(59000)
  drill.reset()
  checkState(drill, 'ready', empty, empty)
  drill.start()
  advance(2000)
  checkState(drill, 'first', empty, empty, 58)
  answer(drill, first)
  drill.start()
  drill.pick(1, false)
  drill.reset()
  advance(75000)
  checkState(drill, 'ready', empty, empty)
  drill.start()
  answer(drill, first)
  drill.start()
  answer(drill, second)
  checkResults(drill, first, second)
  drill.reset()
  checkState(drill, 'ready', empty, empty)
  drill.start()
  checkState(drill, 'first', empty, empty, 60)
})
