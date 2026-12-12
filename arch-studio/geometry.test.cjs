'use strict'
const assert = require('node:assert/strict')
const {build, toOBJ} = require('./geometry.js')

const eps = 1e-9
const near = (a, b) => assert(Math.abs(a - b) < eps, a + ' ≠ ' + b)
const sub = (p, q) => p.map((v, i) => v - q[i])
const dot = (p, q) => p[0]*q[0] + p[1]*q[1] + p[2]*q[2]
const cross = ([x,y,z], [u,v,w]) => [y*w-z*v, z*u-x*w, x*v-y*u]

// Every face is planar and outward. Every directed edge has exactly one mate.
function solid({vertices, faces}) {
  const edges = new Set()
  assert(vertices.every(v => v.length === 3 && v.every(Number.isFinite)))
  for (const face of faces) {
    const [a,b,c] = face.map(i => vertices[i])
    const normal = cross(sub(b,a), sub(c,a))
    assert(Math.hypot(...normal) > eps)
    for (const [i, v] of vertices.entries()) {
      const side = dot(sub(v,a), normal)
      if (face.includes(i)) near(side, 0)
      else assert(side < -eps)
    }
    for (let i = 0; i < face.length; i++) {
      const edge = [face[i], face[(i+1) % face.length]].join('/')
      assert(!edges.has(edge))
      edges.add(edge)
    }
  }
  for (const edge of edges) assert(edges.has(edge.split('/').reverse().join('/')))
  assert.equal(vertices.length - edges.size/2 + faces.length, 2)
}

// All solids are prisms overlapping at Y=0. Separating axes in XZ suffice.
function separated(a,b) {
  return [a,b].some(poly => poly.some(([x,,z], i) => {
    const [u,,w] = poly[(i+1) % poly.length]
    const project = ([px,,pz]) => (w-z)*px - (u-x)*pz
    return Math.max(...a.map(project)) <= Math.min(...b.map(project)) + eps ||
           Math.max(...b.map(project)) <= Math.min(...a.map(project)) + eps
  }))
}

function assembly(m) {
  const {span, rise, radius, count, centerZ, thickness, parts} = m
  assert.equal(parts.length, count + 6)
  assert.equal(new Set(parts.map(p => p.id)).size, parts.length)
  assert.equal(parts.filter(p => p.kind === 'key').length, 1)
  assert.equal(parts[(count-1)/2].kind, 'key')
  near(radius + centerZ, rise)
  near(Math.hypot(span/2, centerZ), radius)
  near(parts[0].vertices[0][0], -span/2)
  near(parts[count-1].vertices[1][0], span/2)
  for (let i = 0; i < count; i++) {
    const v = parts[i].vertices
    for (let k = 0; k < 4; k++) {
      const [x,,z] = v[k]
      near(Math.hypot(x, z - centerZ), radius + (k >= 2 ? thickness : 0))
    }
    if (i > 0) {
      const prev = parts[i-1].vertices
      assert.deepEqual([v[0],v[3],v[4],v[7]], [prev[1],prev[2],prev[5],prev[6]])
    }
  }
}

function pose(m, original) {
  const profiles = []
  for (const [i, part] of m.parts.entries()) {
    solid(part)
    const profile = part.faces[0].map(k => part.vertices[k])
    for (const other of profiles) assert(separated(profile, other), 'overlap ' + part.id)
    profiles.push(profile)
    if (part.kind !== 'key' && m.explode <= 0.2) near(Math.hypot(...part.offset), 0)
    if (part.kind === 'key' && m.explode > 0) assert(part.offset[2] > 0)
    for (const [k, v] of part.vertices.entries()) {
      const [x,y,z] = v
      assert(Math.abs(x) <= 0.78*m.span && Math.abs(y) <= 0.17*m.span)
      assert(z >= -0.15*m.span - eps && z <= m.rise + 0.31*m.span)
      sub(v, original.parts[i].vertices[k]).forEach((u, j) => near(u, part.offset[j]))
    }
  }
}

function obj(m) {
  const lines = toOBJ(m).trim().split('\n')
  assert.match(lines.shift(), /^# .*metres, Z up$/)
  let start = 1
  for (const {id, vertices, faces} of m.parts) {
    assert.match(id, /^[a-z0-9_]+$/)
    assert.equal(lines.shift(), 'o ' + id)
    for (const v of vertices) {
      const [tag, ...xyz] = lines.shift().split(' ')
      assert.equal(tag, 'v')
      xyz.map(Number).forEach((u,i) => near(u, v[i]))
      assert.equal(xyz.length, 3)
    }
    for (const f of faces) {
      const [tag, ...indices] = lines.shift().split(' ')
      assert.equal(tag, 'f')
      assert.deepEqual(indices.map(k => Number(k) - start), f)
    }
    start += vertices.length
  }
  assert.equal(lines.length, 0)
}

for (const bad of [{count: 8}, {count: 7.5}, {count: 5}, {count: 25}, {span: NaN},
  {span: 5}, {span: 19}, {span: '12'}, {rise: 1.4}, {rise: 6.1}, {explode: -0.01},
  {explode: 1.01}, {explode: Infinity}, {explode: null}]) {
  assert.throws(() => build(bad), RangeError)
}
assert.equal(build().radius, 6.5)
obj(build())
obj(build({span: 18, rise: 9, count: 23, explode: 1}))
obj(build({span: 6, rise: 1.5, count: 7, explode: 0.4}))

let checked = 0
for (const span of [6, 9.5, 12, 18]) {
  for (const rise of [1.5, span/2 - 0.1, span/2]) {
    for (let count = 7; count <= 23; count += 2) {
      const original = build({span, rise, count})
      assembly(original)
      for (const explode of [0, 0.1, 0.2, 0.5, 1]) {
        pose(build({span, rise, count, explode}), original)
        checked++
      }
    }
  }
}
console.log('Geometry OK — ' + checked + ' sampled poses, 3 OBJ round trips, 14 invalid inputs rejected')
