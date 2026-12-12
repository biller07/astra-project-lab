'use strict'

const { emitKeypressEvents } = require('node:readline')

const glyphs = new Intl.Segmenter('zh', { granularity: 'grapheme' })
const wide = /[\p{Script=Han}\p{Emoji_Presentation}\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\ufe10-\ufe19\ufe30-\ufe6f\ufe0f\uff01-\uff60\uffe0-\uffe6]/u

function wrap(text, width) {
  const rows = []
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '', used = 0
    const plain = paragraph.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')
    for (const { segment, index } of glyphs.segment(plain)) {
      const size = wide.test(segment) ? 2 : 1
      // Keep trailing Chinese punctuation with the preceding glyph.
      const next = plain[index + segment.length]
      const reserve = /[，。；：、？！）》】」”]/.test(next) ? 2 : 0
      if (used && used + size + reserve > width) {
        rows.push(line)
        line = ''
        used = 0
      }
      line += segment
      used += size
    }
    rows.push(line)
  }
  return rows
}

// Raw key events only. No prompt, line buffer, history or transcript.
function run(game, { input = process.stdin, output = process.stdout, width = Infinity } = {}) {
  let view = game.view('zh')
  let selected = 0, top = 0, stopped = false
  const wasRaw = !!input.isRaw

  function draw(move = 0) {
    const columns = Math.min(width, output.columns || 80)
    const capacity = Math.max(1, (output.rows || 24) - 2)
    const lines = [view.title, ...view.lines, ''].flatMap(text => wrap(text, columns))
    view.actions.forEach(({ label }, i) => {
      const group = wrap(`${i === selected ? '>' : ' '} ${i + 1}. ${label}`, columns)
      if (move === 'focus' && i === selected &&
          (lines.length < top || lines.length + group.length > top + capacity)) top = lines.length
      lines.push(...group)
    })
    if (typeof move === 'number') top += move * capacity
    top = Math.max(0, Math.min(top, lines.length - capacity))
    const visible = lines.slice(top, top + capacity)
    visible.push(`1-${view.actions.length} 直选 上下+Enter [${selected + 1}]`)
    visible.push(lines.length > capacity ? 'PgUp/PgDn 翻页  q 退出' : 'q 退出')
    output.write('\x1b[2J\x1b[H' + visible.join('\r\n'))
  }

  function stop() {
    if (stopped) return
    stopped = true
    input.off('keypress', onKey)
    input.off('end', stop)
    output.off('resize', draw)
    process.off('exit', stop)
    input.setRawMode(wasRaw)
    input.pause()
    output.write('\x1b[?25h\x1b[?1049l')
  }

  function onKey(_, key = {}) {
    const { name, ctrl, meta } = key
    if (name === 'q' || (ctrl && name === 'c')) return stop()
    if (ctrl || meta) return
    if (name === 'pageup' || name === 'pagedown') return draw(name === 'pageup' ? -1 : 1)
    if (name === 'up' || name === 'down') {
      const n = view.actions.length
      selected = (selected + (name === 'up' ? n - 1 : 1)) % n
      return draw('focus')
    }
    const index = name === 'return' || name === 'enter' ? selected
      : /^[1-6]$/.test(name) ? Number(name) - 1 : -1
    if (!view.actions[index]) return
    game.act(view.actions[index].id)
    view = game.view('zh')
    selected = top = 0
    draw()
  }

  emitKeypressEvents(input)
  process.once('exit', stop)
  input.setRawMode(true)
  output.write('\x1b[?1049h\x1b[?25l')
  input.on('keypress', onKey)
  input.once('end', stop)
  output.on('resize', draw)
  draw()
  return stop
}

module.exports = { run, wrap }

if (require.main === module) {
  const args = process.argv.slice(2)
  const width = args.length ? Number(/^--width=(\d+)$/.exec(args[0])?.[1]) : Infinity
  if (args.length > 1 || (args.length && (!Number.isSafeInteger(width) || width < 24))) {
    console.error('用法 node triage-terminal.cjs [--width=32]，最小宽度为 24 列。')
    process.exitCode = 1
  } else if (!process.stdin.isTTY || !process.stdout.isTTY || process.stdout.columns < 24) {
    console.error('请使用至少 24 列的交互终端。')
    process.exitCode = 1
  } else {
    run(require('./triage.js').create(require('./receipt-trace.js')), { width })
  }
}
