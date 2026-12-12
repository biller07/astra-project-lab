// 纯内存的教学时间线。浏览器用普通 script 标签，Node 用 require。
(function (root) {
  'use strict'

  const horizon = 10
  const lease = 3
  const maxAttempts = 3

  // 同样的输入交给两种策略。at 表示一次外部投递，重试由下方循环生成。
  function inputs(scenario) {
    switch (scenario) {
      case 'timeout': return [{ at: 0, loseFirstAck: true }]
      case 'poison': return [{ at: 0, invalid: true }]
      case 'duplicate': return [{ at: 0 }, { at: 3 }]
      default: throw new RangeError('场景应为 timeout、poison 或 duplicate')
    }
  }

  function run(scenario, fixed = false) {
    if (typeof fixed !== 'boolean') throw new TypeError('fixed 必须是布尔值')
    const events = []
    const stats = { attempts: 0, timeouts: 0, retries: 0, dead: 0,
      applied: 0, duplicates: 0, skipped: 0 }
    const id = 'M1'
    let appliedBefore = false

    function emit(time, kind, title, detail) {
      events.push({ time, id, kind, title, detail, stats: { ...stats } })
    }

    for (const input of inputs(scenario)) {
      let time = input.at
      emit(time, 'enqueue', time === 0 ? '消息入队' : '同一消息再次入队',
        time === 0 ? '队列收到 M1，等待消费者取走。' : '上游又发来 M1。它和第一条使用相同的业务标识。')

      // 三个预设都串行处理。窗口终点只结算已有尝试，不再开始新尝试。
      for (let attempt = 1; time < horizon; attempt++) {
        if (attempt > 1) {
          stats.retries++
          emit(time, 'retry', '重新投递', '队列把未完成的 M1 再交给消费者。')
        }
        stats.attempts++
        emit(time, 'start', '开始处理', '本次入队的第 ' + attempt + ' 次尝试。')
        const started = time
        time++
        const delay = fixed ? 2 ** attempt : 0
        const exhausted = fixed && attempt >= maxAttempts
        function nextStep() {
          if (exhausted) return ''
          if (time + delay >= horizon) return '观察到第 10 秒为止，消息仍待重试。'
          return delay ? '等待 ' + delay + ' 秒再重试。' : '立即重试。'
        }
        if (input.invalid) {
          emit(time, 'fail', '格式校验失败', 'M1 缺少必填字段。原样重试仍会失败。' + nextStep())
        } else {
          if (fixed && appliedBefore) {
            stats.skipped++
            emit(time, 'dedup', '跳过重复写入', 'M1 已经生效，这次只需确认。')
          } else {
            stats.applied++
            if (appliedBefore) stats.duplicates++
            emit(time, 'apply', appliedBefore ? '重复写入' : '写入成功',
              appliedBefore ? '同一个 M1 再次产生业务效果。' : '业务结果已生效，队列仍在等确认。')
            appliedBefore = true
          }
          if (!input.loseFirstAck || attempt > 1) {
            emit(++time, 'ack', '收到确认', '队列结束这次投递。')
            break
          }
          time = started + lease
          stats.timeouts++
          emit(time, 'timeout', '等待确认超时', '第一次确认丢失。队列等满 3 秒，无法据此判断写入是否成功。' + nextStep())
        }

        if (exhausted) {
          stats.dead++
          emit(time, 'dead', '转入死信队列', '连续 3 次未成功。保留 M1 供排查，停止自动重试。')
          break
        }

        time += delay
      }
    }
    return { events, stats }
  }

  const api = Object.freeze({ run })
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.QueueEngine = api
})(globalThis)
