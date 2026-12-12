(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./report.js'))
  else root.TraceExport = factory(root.TraceReport)
})(globalThis, function (reports) {
  'use strict'
  const mint = '#54e5c5', peach = '#ff866c', lilac = '#a697ff'
  const muted = '#a9afc5', white = '#f5f5ff'
  const escapeXML = value => String(value).replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
  })[ch])

  function text(x, y, value, size, color = white, weight = 500, anchor = 'start', maxWidth) {
    // Fit long labels without losing characters. Keep short labels at natural width.
    const units = [...String(value)].reduce((sum, c) =>
      sum + (/^[ -~]$/.test(c) ? 0.73 : 1.08), 0)
    const fit = size * units > maxWidth ? ' textLength="' + maxWidth +
      '" lengthAdjust="spacingAndGlyphs"' : ''
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}"${fit}>${escapeXML(value)}</text>`
  }

  function rect(x, y, w, h, radius, color, animation = '') {
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${color}">${animation}</rect>`
  }

  // All animations share the same clock. Without SMIL the final comparison stays visible.
  function animate(attr, values, times) {
    return `<animate attributeName="${attr}" values="${values.join(';')}" keyTimes="${times.map(t => +(t / 8).toFixed(5)).join(';')}" dur="8s" repeatCount="indefinite"/>`
  }
  const reveal = (start, end, content) =>
    `<g>${animate('opacity', [0,0,1,1], [0,start,end,8])}${content}</g>`
  const fmt = ms => ms + ' ms'

  function renderSVG(input) {
    // Recheck at this boundary so every variable inserted into XML is constrained.
    const report = reports.parse(JSON.stringify(input), input.source === 'synthetic')
    const stats = reports.compare(report)
    const count = stats.rows.length
    const sample = report.source === 'synthetic'
    const source = sample ? '合成示例数据' : '自定义数据'
    const sourceColor = sample ? '#ffd387' : mint
    const peak = Math.max(...stats.rows.flatMap(({a,b}) => [a.ms,b.ms]))
    const rowHeight = Math.min(116, Math.floor(444 / count))
    const top = 90 + Math.floor((444 - rowHeight * count) / 2)
    const rowTop = top + 66
    const bottom = rowTop + rowHeight * count
    const size = count > 9 ? 16 : count > 6 ? 18 : 20
    const fragments = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720" xml:lang="zh-CN" xml:space="preserve" font-family="system-ui, PingFang SC, Microsoft YaHei, sans-serif">',
      `<title>Trace Studio · 基准测试对比 · ${source}</title>`,
      `<desc>${escapeXML(report.before.version)} 通过 ${stats.passedBefore} 项，${escapeXML(report.after.version)} 通过 ${stats.passedAfter} 项，共 ${count} 项。条形共用同一毫秒刻度。</desc>`,
      rect(0, 0, 1280, 720, 0, '#121524'),
      '<path d="M42 46h9l6-14 8 28 6-14h9" fill="none" stroke="#54e5c5" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
      text(96, 55, 'Trace Studio', 26, white, 720),
      text(293, 54, '基准测试对比', 21, muted, 550),
      rect(1068, 26, 172, 40, 20, sample ? '#342e2a' : '#18373a'),
      `<circle cx="1094" cy="46" r="4" fill="${sourceColor}"/>`,
      text(1165, 52, source, 17, sourceColor, 600, 'middle'),
      rect(32, top, 1216, bottom - top + 76, 22, '#1b1f31'),
      text(57, top + 41, '测试用例', 18, muted, 600),
      text(151, top + 41, String(count).padStart(2,'0'), 18, muted),
      text(1182, top + 41, '变化', 18, muted, 600, 'middle'),
      rect(54, rowTop - 1, 1172, 1, 0, '#373b52')
    ]

    function heading(x, label, version, passed, color) {
      return rect(x, top + 18, 30, 30, 8, '#2c3049') +
        text(x + 15, top + 40, label, 18, color, 740, 'middle') +
        text(x + 42, top + 41, version, 20, white, 620, 'start', 193) +
        text(x + 345, top + 40, `${passed}/${count} 通过`, 17, color, 650, 'end', 99)
    }
    fragments.push(heading(374,'A', report.before.version, stats.passedBefore, lilac),
      reveal(2,2.25,heading(750,'B', report.after.version, stats.passedAfter, mint)))

    function measure(x, y, item, color, start, end) {
      const width = peak ? +(154 * item.ms / peak).toFixed(3) : 0
      const tone = item.ok ? mint : peach
      return rect(x, y - 5, 154, 10, 5, '#30344a') +
        rect(x, y - 5, width, 10, 5, item.ok ? color : peach,
          animate('width', [0,0,width,width], [0,start,end,8])) +
        text(x + 284, y + 6, fmt(item.ms), 17, white, 540, 'end', 118) +
        text(x + 345, y + 6, item.ok ? '通过' : '失败', 16, tone, 620, 'end')
    }

    const changes = {matched:['均通过',muted], fixed:['已修复',mint],
      broken:['回归',peach], unresolved:['均失败',peach]}
    stats.rows.forEach(({a,b,key}, index) => {
      const y = rowTop + (index + 0.5) * rowHeight
      const [label,color] = changes[key]
      const fraction = index / Math.max(1, count - 1)
      const start = 2 + 1.8 * fraction
      if (index) fragments.push(rect(54, y-rowHeight/2, 1172, 1, 0, '#2a2e41'))
      fragments.push(
        text(57,y + 6,String(index + 1).padStart(2, '0'),15,muted),
        text(98,y + Math.round(size / 3),a.name,size,white,570,'start',254),
        measure(374,y,a,lilac,0.01 + fraction * 0.45,1.2 + fraction * 0.45),
        reveal(start, start + 0.25, measure(750,y,b,mint,start,start + 0.95) +
          text(1182,y + 6,label,17,color,630,'middle'))
      )
    })

    const totals = stats.matched
      ? `两版均通过的 ${stats.matched} 项合计耗时    ${fmt(stats.oldTime)}  →  ${fmt(stats.newTime)}`
      : '没有两版均通过的用例，无法比较合计耗时'
    fragments.push(
      rect(54, bottom, 1172, 1, 0, '#373b52'),
      `<g opacity="0">${animate('opacity',[1,1,0,0],[0,4.5,4.7,8])}${text(57,bottom+45,'耗时合计只统计两版均通过的用例',18,muted)}</g>`,
      reveal(4.7,5,text(57,bottom + 45,totals,19,white,560,'start',826) +
        text(1020,bottom + 45,`修复  ${stats.fixed}`,19,mint,650,'middle') +
        text(1176,bottom + 45,`回归  ${stats.broken}`,19,peach,650,'middle')),
      rect(0,716,1280,4,0,'#30344a'),
      rect(0,716,1280,4,0,mint,animate('width',[0,1280],[0,8])),
      '</svg>'
    )
    return fragments.join('\n')
  }
  return {renderSVG}
})
