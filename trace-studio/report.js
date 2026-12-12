(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.TraceReport = api
})(globalThis, function () {
  'use strict'
  const limit = 65536
  function label(value, max, where) {
    if (typeof value !== 'string' || !value.trim() || [...value.trim()].length > max ||
        /[\p{Cc}\p{Cs}\uFFFE\uFFFF\u202A-\u202E\u2066-\u2069]/u.test(value)) {
      throw new Error(where + ' 需为 1–' + max + ' 个可显示字符')
    }
    return value.trim().normalize('NFC')
  }
  function run(input, key) {
    const version = label(input?.version, 18, key + '.version')
    if (!Array.isArray(input.cases) || input.cases.length < 1 || input.cases.length > 12)
      throw new Error(key + '.cases 需包含 1–12 项用例')
    const seen = new Set()
    const cases = input.cases.map((item, i) => {
      const field = key + '.cases[' + i + ']'
      const name = label(item?.name, 24, field + '.name')
      if (seen.has(name)) throw new Error(key + ' 中用例名重复「' + name + '」')
      seen.add(name)
      const {ms, ok} = item
      if (!Number.isFinite(ms) || ms < 0 || ms > 999999.99 || Number(ms.toFixed(2)) !== ms)
        throw new Error(field + '.ms 需为 0–999999.99 毫秒，最多两位小数')
      if (typeof ok !== 'boolean') throw new Error(field + '.ok 仅接受 true 或 false')
      return {name, ms, ok}
    })
    return {version, cases}
  }
  function parse(text, sample = false) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > limit)
      throw new Error('输入上限为 64 KiB')
    let input
    try { input = JSON.parse(text) } catch { throw new Error('无法解析 JSON，请检查引号、逗号和括号') }
    const before = run(input?.before, 'before')
    const after = run(input.after, 'after')
    const byName = new Map(after.cases.map(item => [item.name, item]))
    if (after.cases.length !== before.cases.length || before.cases.some(item => !byName.has(item.name)))
      throw new Error('两版的用例名称和数量必须一致，顺序可以不同')
    after.cases = before.cases.map(item => byName.get(item.name))
    return {source: sample ? 'synthetic' : 'custom', before, after}
  }
  function compare(report) {
    let oldTime = 0, newTime = 0
    const stats = {passedBefore:0, passedAfter:0, fixed:0, broken:0, matched:0, unresolved:0}
    const rows = report.before.cases.map((a,i) => {
      const b = report.after.cases[i]
      const key = a.ok ? (b.ok ? 'matched' : 'broken') : (b.ok ? 'fixed' : 'unresolved')
      stats[key]++
      stats.passedBefore += Number(a.ok)
      stats.passedAfter += Number(b.ok)
      if (key === 'matched') {
        oldTime += Math.round(a.ms * 100)
        newTime += Math.round(b.ms * 100)
      }
      return {a,b,key}
    })
    return {...stats,rows,oldTime:oldTime/100,newTime:newTime/100,
      percent: oldTime ? (newTime-oldTime) * 100 / oldTime : null}
  }
  return {parse, compare, limit}
})
