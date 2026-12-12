// Output only the scripted comparison. No input or prior session is read.
'use strict'
const trace = require('./ack-trace.js')
const {demo} = require('./ack.js')
const {results} = demo(trace)
const yesNo = value => value ? '是' : '否'
console.log('# 确认丢失 · 两轮合成演示\n')
console.log('这是固定选项的演示，未采集口述或个人答案。第一轮假设只要重新处理就会重新写入，第二轮逐条读日志后重新判断。\n')
console.log('| 策略 | 判断 | 第一轮 | 第二轮 | 日志 | 事件时刻 |')
console.log('| --- | --- | --- | --- | --- | --- |')
for(const row of results) {
  const label = row.kind==='start'?'重复处理':'重复写入'
  const times = row.times.map(t=>t+'s').join('、')
  console.log('| '+[row.key==='before'?'修正前':'修正后',label,yesNo(row.first),yesNo(row.second),yesNo(row.repeat),row.kind+' · '+times].join(' | ')+' |')
}
console.log('\n同一 M1 的 start 表示进入处理，apply 表示产生业务写入，dedup 表示跳过写入。每列独立按时间顺序阅读。\n')
console.log('| 修正前 | 修正后 |')
console.log('| --- | --- |')
const event = e => e ? [e.time+'s',e.id,e.kind].join(' ') : '—'
for (let i=0;i<Math.max(trace.before.length,trace.after.length);i++) {
  console.log('| '+event(trace.before[i])+' | '+event(trace.after[i])+' |')
}
console.log('\n[亲自试答](ack.html) · [查看离线事件快照](ack-trace.js)')
