// Plain script for file:// and CommonJS for the test runner. No saved identities.
const Replay = (() => {
  const roles = ['auto','qa','ui']
  const seconds = [120,180,300]
  const fresh = () => ({elapsed:0, checks:[false,false,false], reviewed:false, seen:false})
  const clock = s => [Math.floor(s / 60), Math.floor(s % 60)].map(n => String(n).padStart(2,'0')).join(':')
  const names = {
    zh:['自动化','质量保障 QA','前端开发'], en:['Automation','Quality assurance','Front end']
  }
  const grades = {zh:['基础','进阶','挑战'],en:['Core','Intermediate','Challenge']}

  function create(now = () => performance.now()) {
    let role = 'auto', index = 0, start = null
    const sheets = Object.fromEntries(roles.map(r => [r, seconds.map(fresh)]))
    const row = () => sheets[role][index]
    function sync() {
      if (start !== null) {
        const t = now()
        row().elapsed = Math.min(seconds[index]*1000, row().elapsed + Math.max(0,t-start))
        start = t
        if (row().elapsed >= seconds[index]*1000) start = null
      }
    }
    function read() {
      sync()
      const rows = sheets[role].map(r => ({...r, checks:r.checks.slice(), used:Math.floor(r.elapsed/1000)}))
      return {role,index,rows,current:rows[index],running:start !== null,left:seconds[index]-rows[index].used}
    }
    function pause() { sync(); start = null }
    function toggle() {
      if (start !== null) return pause()
      if (row().elapsed < seconds[index]*1000) start = now()
    }
    function select(r, i) {
      if (!roles.includes(r) || !Number.isInteger(i) || i<0 || i>=seconds.length) throw RangeError('Invalid selection')
      pause()
      role = r
      index = i
    }
    function reset() { pause(); sheets[role][index] = fresh() }
    function mark(i, value) {
      if (![0,1,2].includes(i)) throw RangeError('Invalid check')
      row().checks[i] = !!value
      row().reviewed = false
    }
    function review() { pause(); row().reviewed = true }
    function reveal() { row().seen = true }
    return {read,select,toggle,pause,mark,review,reset,reveal}
  }

  function report(state, bank, lang) {
    const bi = (z,e) => lang === 'zh' ? z : e
    const title = names[lang][roles.indexOf(state.role)]
    const lines = ['# Interview Replay · ' + title, '',
      bi('匿名练习。勾选项仅供手动自查。请单独确认每题的复盘状态。',
         'Anonymous practice. Checkmarks are self-reported. Unconfirmed items are still open.'),
      bi('用时只计开启计时的整秒。改答来自固定示范。',
         'Times count whole seconds on the timer. Revised examples are scripted.'),'']
    state.rows.forEach((r,i) => {
      const q = bank[state.role][i][lang]
      const status = r.reviewed ? bi('已确认','Reviewed') : bi('待确认','Open')
      lines.push('## ' + grades[lang][i] + ' · ' + q.title, '',
        [status, clock(r.used)+' / '+clock(seconds[i]),r.seen?bi('已展开示范','Example opened'):bi('未展开示范','Example unopened')].join(' · '),'',
        q.ask, '', '~~~',q.fixture,'~~~','', '**'+bi('追问','Follow-up')+'** '+q.follow, '')
      q.checks.forEach((item,j) => lines.push('- ['+(r.checks[j]?'x':' ')+'] '+item))
      const next = q.checks.find((_,j) => !r.checks[j])
      lines.push('', '**'+bi('下一轮','Next round')+'** '+(!r.reviewed ? bi('先作答并确认自评。','Answer and confirm your review.') :
        next || bi('改变一个输入，重新预测结果。','Change one input and predict the result.')),
        '', '**'+bi('示范初答','Sample draft')+'** '+q.before,'', '**'+bi('示范改答','Sample revision')+'** '+q.after,
        '', '**'+bi('证据边界','Evidence limit')+'** '+q.limit,'')
    })
    return lines.join('\n')
  }
  return {create,report,clock,roles,names,grades,seconds}
})()
if (typeof module !== 'undefined') module.exports = Replay
