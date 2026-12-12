// Orthographic vector renderer. The same projected polygons go to the page and file.
;(function (root) {
  'use strict'
  const Geometry = typeof module !== 'undefined' ? require('./geometry.js') : root.ArchGeometry
  const {sin, cos, min, max, abs, PI} = Math
  const rad = PI / 180
  const sub = (a, b) => a.map((v, i) => v - b[i])
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
  const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a]
  const xy = p => p[0].toFixed(2) + ',' + p[1].toFixed(2)
  const path = points => 'M' + points.map(xy).join('L')
  const rect = points => {
    const x = points.map(p => p[0]), y = points.map(p => p[1])
    return {left:min(...x), right:max(...x), top:min(...y), bottom:max(...y)}
  }

  // Clip two convex silhouettes. At a shared interior pixel, compare depths
  // on the two face planes. Sorting only by centres hides near joints on turns.
  function intersection(poly, clip) {
    let a = clip.at(-1)
    for (const b of clip) {
      if (!poly.length) break
      const side = p => (b[1]-a[1])*(p[0]-a[0]) - (b[0]-a[0])*(p[1]-a[1])
      let s = poly.at(-1), f = side(s)
      const out = []
      for (const t of poly) {
        const g = side(t)
        if ((f > 0) !== (g > 0)) {
          const k = f / (f-g)
          out.push([s[0]+k*(t[0]-s[0]), s[1]+k*(t[1]-s[1])])
        }
        if (g > 0) out.push(t)
        s = t
        f = g
      }
      a = b
      poly = out
    }
    return poly
  }

  function order(faces) {
    for (let i = 0; i < faces.length; i++) {
      const a = faces[i]
      for (let j = 0; j < i; j++) {
        const b = faces[j]
        if (a.part === b.part || a.left >= b.right || a.right <= b.left ||
            a.top >= b.bottom || a.bottom <= b.top) continue
        const overlap = intersection(a.points, b.points)
        if (overlap.length < 3) continue
        // Sample inside the overlap, away from a shared edge.
        const mean = k => overlap.reduce((sum,p) => sum + p[k],0)/overlap.length
        const x = mean(0), y = mean(1)
        const depth = face => {
          const [u,v,w] = face.plane, [X,Y,Z] = face.points[0]
          return Z - (u*(x-X)+v*(y-Y)) / w
        }
        const d = depth(a) - depth(b)
        if (abs(d) > 1e-5) (d > 0 ? a : b).behind.push(d > 0 ? b : a)
      }
    }
    const result = []
    function visit(face) {
      if (face.visited) return
      face.visited = true
      face.behind.forEach(visit)
      result.push(face)
    }
    faces.forEach(visit)
    return result
  }

  const paint = {
    stone:   [[231,208,171], '#725f48', '#fff3d5'],
    key:     [[224,110,57],  '#904225', '#ffd196'],
    support: [[99,142,136],  '#345757', '#bcd5c9']
  }
  function surface(face) {
    const {part, points, shade} = face
    const [base, ink, rim] = paint[part.kind]
    const color = base.map(c => min(255, Math.round(c*shade)))
    const d = path(points) + 'Z'
    return `<g data-part="${part.id}"><path d="${d}" fill="rgb(${color})" stroke="${rim}" stroke-width="3"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="1.4"/></g>`
  }

  function render(model, {yaw=30, pitch=20, dims=true, file=false, onFrame} = {}) {
    if (![yaw,pitch].every(Number.isFinite)) throw new TypeError('Expected numeric view angles')
    const {span:L, rise:h, depth, count, explode, radius, halfAngle, centerZ} = model
    const a = yaw*rad, b = pitch*rad
    const right = [cos(a),sin(a),0], down = [sin(a)*sin(b),-cos(a)*sin(b),-cos(b)]
    const eye = [sin(a)*cos(b),-cos(a)*cos(b),sin(b)]
    const raw = p => [dot(p,right),dot(p,down),dot(p,eye)]
    // Keep the framing fixed during assembly by fitting both endpoints.
    const fit = [0,1].flatMap(e => Geometry.build({span:L,rise:h,count,explode:e})
      .parts.flatMap(part => part.vertices.map(raw)))
    const bounds = rect(fit)
    const scale = min(918/(bounds.right-bounds.left), 475/(bounds.bottom-bounds.top))
    const ox = 500-(bounds.left+bounds.right)*scale/2
    const oy = 263-(bounds.top+bounds.bottom)*scale/2
    const project = v => {
      const [x,y,z] = raw(v)
      return [ox+x*scale,oy+y*scale,z*scale]
    }
    // Tests can inspect the exact vertices used below, including culled corners.
    const projected = onFrame ? new Map() : null
    const faces = []
    for (const part of model.parts) {
      const vertices = part.vertices.map(project)
      projected?.set(part.id,vertices)
      for (const indices of part.faces) {
        const points = indices.map(i => vertices[i])
        const [p,q,r] = points
        const plane = cross(sub(q,p), sub(r,p))
        if (plane[2] >= -1e-6) continue
        const normal = plane.map(x => -x/Math.hypot(...plane))
        const light = dot(normal,[-.46,-.73,.5])
        const shade = .76 + .34*light + .09*normal[2]
        faces.push({part, points, plane, ...rect(points), behind:[], shade})
      }
    }
    const line = (p,q, style='') => `<path d="${path([p,q])}" ${style}/>`
    const title = `单孔石拱桥，跨径 ${L} 米，拱高 ${h} 米，${count} 块拱石，分解 ${Math.round(explode*100)}%`
    let drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="896" viewBox="0 0 1000 560" stroke-linejoin="round" font-family="Arial, sans-serif"><title>${title}</title>`
    if (file) drawing += '<rect width="1000" height="560" fill="#faf9f4"/>'
    const foot = -.15*L
    if (pitch > 0) {
      // Ground contact stays with the plinths, including in the exploded pose.
      for (const part of model.parts.filter(p => p.id.endsWith('_base'))) {
        const footprint = part.vertices.filter(v => abs(v[2]-foot) < 1e-6)
          .map(([x,y,z]) => project([x,y,z]))
        if (footprint.length === 4) {
          const base = [0,1,3,2].map(i => footprint[i])
          for (let i=1;i<=5;i++) {
            drawing += `<path d="${path(base)}Z" transform="translate(${i} ${i})" stroke="#183c35" fill="#183c35" opacity=".042" stroke-width="${i*2.8}"/>`
          }
        }
      }
    }
    const near = (cos(a)>=0 ? -1 : 1)*depth/2
    const point = (x,z) => project([x,near,z])
    if (explode > .2) {
      const arc = Array.from({length:81},(_,i) => {
        const t = (i/40-1)*halfAngle
        return point(radius*sin(t), centerZ + radius*cos(t))
      })
      drawing += `<path d="${path(arc)}" fill="none" stroke="#996842" stroke-width="1.6" stroke-dasharray="6 6"/>`
    }
    drawing += order(faces).map(surface).join('')
    if (onFrame) onFrame({model,projected,scale,ox,oy})
    if (dims) {
      const label = (x,y,text) => `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="19" font-weight="600" text-anchor="middle" fill="#214745" stroke="#faf9f4" stroke-width="7" paint-order="stroke">${text}</text>`
      const left = point(-L/2,0), rightEnd = point(L/2,0)
      const center = point(0,0), top = point(0,h)
      const offset = 32+min(98,.16*L*scale*cos(b))
      const bottom = min(521,max(left[1],rightEnd[1])+offset)
      const low = p => [p[0], p[1]+bottom-max(left[1],rightEnd[1])]
      const dash = 'stroke-dasharray="4 5"'
      const tick = ([x,y]) => line([x-5,y+5],[x+5,y-5])
      drawing += '<g fill="none" stroke="#356662" stroke-width="1.45">'
      if (abs(left[0]-rightEnd[0]) > 145) {
        const p = low(left), q = low(rightEnd)
        drawing += line(left,p,dash)+line(rightEnd,q,dash)+line(p,q)+tick(p)+tick(q)
        drawing += label((p[0]+q[0])/2,(p[1]+q[1])/2+7,`L  ${L} m`)
      }
      if (center[1]-top[1] > 47 && abs(cos(a)) > .25) {
        drawing += line(left,rightEnd,dash)+line(center,top)+tick(center)+tick(top)
        drawing += label(top[0],(top[1]+center[1])/2+7,`h  ${h} m`)
      }
      drawing += '</g>'
    }
    if (file) drawing += `<text x="24" y="548" font-size="13" fill="#385c55">ARCH STUDIO  /  ${count} blocks  ·  ${Math.round(explode*100)}% exploded  ·  Educational illustration only</text>`
    return drawing+'</svg>'
  }
  const api = {render}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.ArchView = api
})(globalThis)
