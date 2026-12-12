// Merge by simulated second and occurrence within that second. Each strategy
// keeps its last state while waiting. Never advance a lane to a future event.
function alignRuns(before, after) {
  const lanes = [before.events, after.events]
  const positions = [0,0], current = [null,null], frames = []
  while (positions.some((i,k) => i < lanes[k].length)) {
    const next = positions.map((i,k) => lanes[k][i])
    const time = Math.min(...next.map(e => e ? e.time : Infinity))
    const changed = next.map(e => e?.time === time)
    changed.forEach((move,k) => {
      if (move) current[k] = lanes[k][positions[k]++]
    })
    frames.push({time, changed, events:current.slice()})
  }
  return frames
}
if (typeof module !== 'undefined') module.exports = alignRuns
