// Render an unscored example from a deterministic exercise. No user input.
const Replay = require('./session.js')
const bank = require('./questions.js')
const s = Replay.create(() => 0)
s.select('auto',1)
s.reveal()
process.stdout.write('> 合成样本 · 自动化方向。只展开第 2 题示范，未计时、未作答、未自评。\n\n'+
  Replay.report(s.read(),bank,'zh'))
