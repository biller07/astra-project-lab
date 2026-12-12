// Arch Studio • original extruded masonry for a classroom model, in metres.
// X crosses the opening, the front faces -Y, and Z=0 is the springing line.
;(function (root) {
  'use strict'

  function inRange(name, value, min, max) {
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(name + ' outside [' + min + ', ' + max + ']')
    }
  }

  function build({span = 12, rise = Math.min(4, span / 2), count = 13, explode = 0} = {}) {
    inRange('span', span, 6, 18)
    inRange('rise', rise, 1.5, span / 2)
    inRange('count', count, 7, 23)
    if (!Number.isInteger(count) || count % 2 === 0) {
      throw new RangeError('count must be an odd integer')
    }
    inRange('explode', explode, 0, 1)

    const half = span / 2
    const radius = (half * half + rise * rise) / (2 * rise)
    const centerZ = rise - radius
    const halfAngle = 2 * Math.atan(rise / half)
    const thickness = 0.095 * span
    const depth = 0.26 * span
    const parts = []

    // Move centres apart, keeping each solid rigid. The wider end of the
    // keystone faces upwards, so it can be removed first and inserted last.
    const spread = Math.max(0, (explode - 0.2) / 0.8) * 0.17
    const lift = Math.min(1, explode / 0.2) * 0.09 * span
    const baseCenterZ = -0.1325 * span
    function extrude(id, kind, profile, width) {
      // Profiles wind counter-clockwise in the XZ plane as seen from -Y.
      const n = profile.length
      const cx = profile.reduce((s, p) => s + p[0], 0) / n
      const cz = profile.reduce((s, p) => s + p[1], 0) / n
      const dx = spread * cx
      const dz = spread * (cz - baseCenterZ) + (kind === 'key' ? lift : 0)
      const vertices = [-width / 2, width / 2].flatMap(y =>
        profile.map(([x, z]) => [x + dx, y, z + dz]))
      const front = profile.map((_, i) => i)
      const faces = [front, front.map(i => 2 * n - 1 - i)]
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        faces.push([i, i + n, j + n, j])
      }
      parts.push({id, kind, vertices, faces, offset: [dx, 0, dz]})
    }

    // Share cut points between neighbours. The curve describes the joints,
    // while the inner and outer surfaces of each wedge are straight chords.
    const cuts = []
    for (let i = 0; i <= count; i++) {
      const angle = (2 * i - count) * halfAngle / count
      const end = i === 0 || i === count
      const x = end ? (i === 0 ? -half : half) : radius * Math.sin(angle)
      const z = end ? 0 : centerZ + radius * Math.cos(angle)
      const outer = [x + thickness * x / radius, z + thickness * (z - centerZ) / radius]
      cuts.push({inner: [x, z], outer})
    }
    for (let i = 0; i < count; i++) {
      const a = cuts[i], b = cuts[i + 1]
      const key = i === (count - 1) / 2
      extrude(key ? 'keystone' : 'stone_' + String(i + 1).padStart(2, '0'),
        key ? 'key' : 'stone', [a.inner, b.inner, b.outer, a.outer], depth)
    }

    // The sloping seat follows the outermost joint exactly, including the
    // horizontal limiting case of a semicircle. The plinth stays on the floor.
    const [toeX, toeZ] = cuts[count].outer
    for (const sign of [-1, 1]) {
      function support(name, profile, width) {
        const side = sign < 0 ? 'left_' : 'right_'
        if (sign < 0) profile = profile.reverse().map(([x, z]) => [-x, z])
        extrude(side + name, 'support', profile, width * span)
      }
      const seat = [[half, -0.032 * span], [0.644 * span, -0.032 * span],
        [0.644 * span, toeZ]]
      if (toeZ > 0) seat.push([toeX, toeZ])
      seat.push([half, 0])
      support('seat', seat, 0.308)
      function block(name, x1, x2, z1, z2, width) {
        support(name, [[x1, z1], [x2, z1], [x2, z2], [x1, z2]]
          .map(([x, z]) => [x * span, z * span]), width)
      }
      block('pier', 0.496, 0.63, -0.115, -0.032, 0.284)
      block('base', 0.47, 0.669, -0.15, -0.115, 0.332)
    }

    return {span, rise, count, explode, radius, centerZ, halfAngle, thickness, depth, parts}
  }

  // Keep vertex ranges separate so OBJ readers can select individual pieces.
  function toOBJ(model, {up = 'Z', triangles = false} = {}) {
    if (up !== 'Z' && up !== 'Y') throw new RangeError('expected Y or Z up')
    const lines = ['# Arch Studio | educational illustration only | metres, ' + up + ' up']
    let first = 1
    for (const {id, vertices, faces} of model.parts) {
      lines.push('o ' + id)
      // A quarter turn around X, preserving handedness and every face index.
      for (const [x,y,z] of vertices) {
        lines.push('v ' + (up === 'Y' ? [x,z,-y] : [x,y,z]).join(' '))
      }
      for (const face of faces) {
        const indices = face.map(i => i + first)
        if (!triangles) lines.push('f ' + indices.join(' '))
        else {
          // Every profile and side here is convex. A fan keeps the original
          // winding and avoids lost pentagonal seat caps on triangle import.
          for (let j = 1; j < indices.length - 1; j++) {
            lines.push('f ' + [indices[0],indices[j],indices[j+1]].join(' '))
          }
        }
      }
      first += vertices.length
    }
    return lines.join('\n') + '\n'
  }

  const api = {build, toOBJ}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.ArchGeometry = api
})(globalThis)
