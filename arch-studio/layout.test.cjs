'use strict'
// Geometry estimate for this stylesheet, not a browser or a font engine.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const css = fs.readFileSync(path.join(__dirname,'studio.css'),'utf8')
const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
const {build} = require('./geometry.js')
const {render} = require('./view.js')
const svg = render(build({explode:.45}))
const [,w,h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number)
assert.match(css,/#scene\{container-type:inline-size/)
assert.match(css,/\.wrap\{width:min\(94%,650px\)/)
assert.match(css,/\.track\{grid-column:1\/-1;grid-row:2;gap:8px\}/)
assert.match(css,/#play,#sample,\.track button\{min-width:44px;min-height:44px;/)
assert.match(css,/@media\(max-width:620px\).*\{\s*\.transport\{grid-template-columns:auto 1fr auto;/)
assert.match(html,/id="scene"[^>]+tabindex="0"/)
assert(!/tabindex="[1-9]/.test(html))
assert.match(html,/id="play"[\s\S]*id="sample"[\s\S]*id="after"[\s\S]*id="explode"[\s\S]*id="before"/)
assert.match(html,/id="explodeValue"[^>]*aria-live="off"/)
const base = Number(css.match(/#scene text\{font-size:(\d+)px/)[1])
const steps = [...css.matchAll(/@container \(max-width:(\d+)px\)\{#scene text\{font-size:(\d+)px/g)]
const widths = [320,360,375,390,412,430,500,540,620,650,768,801,920]
const round = n=>Number(n.toFixed(2))
const rows = widths.map(width=>{
  // Board is single-column through 800, then a 285px sidebar plus 12px gap.
  const drawing = (width<=800 ? Math.min(.94*width,650) : .95*width-285-12)-2
  const minHeight = width<=800 ? Math.min(380,Math.max(220,.57*width)) : 335
  const scale = Math.min(drawing/w,minHeight/h)
  let font = base
  for (const [,limit,size] of steps) if (drawing<=Number(limit)) font = Number(size)
  assert(scale*font>=12.9,'small dimension text at '+width)
  const row = {width,estLabelPx:round(scale*font)}
  if (width<=620 || width>800) {
    const inner = drawing - (width<=500 ? 24 : width<=800 ? 32 : 4*width/100)
    const track = inner - 2*44 - 2*8
    // Conservative estimate of fixed controls with normal-size text and icons.
    const buttons = (width<=500 ? 105 : 130) + 95 + 48 + 16
    assert(inner>=buttons && track>=160,'cramped player at '+width)
    row.estTrackPx=round(track)
  }
  return row
})
console.log('Layout estimate OK — '+widths.length+' simulated widths, '+widths[0]+'–'+widths.at(-1)+' CSS px, minimum label '+Math.min(...rows.map(r=>r.estLabelPx))+' px')
if (require.main===module) console.table(rows)

// Check the real dialog markup and estimate control widths. This does not
// emulate the browser's Tab algorithm, rasterize a page or measure scrolling.
const practice = html.match(/<dialog id="practiceDialog"[\s\S]*?<\/dialog>/)[0]
const choices = [...practice.matchAll(/<label><input id="pick(\d)" type="radio" name="guess"[^>]*>([^<]+)<\/label>/g)]
assert.equal(choices.length,5)
assert(!practice.includes(' checked'))
assert.match(practice,/id="practiceTitle" tabindex="-1" autofocus/)
assert.match(practice,/id="practiceVerdict" tabindex="-1"/)
assert.match(practice,/id="confirmGuess"[^>]*disabled[\s\S]*id="nextQuestion"[^>]*hidden[\s\S]*id="saveOriginal"/)
assert.match(practice,/<form method="dialog"[\s\S]*id="leavePractice"/)
assert.match(practice,/id="practiceResult"[^>]+hidden>[\s\S]*id="practiceReason"><\/p>/)
assert.doesNotMatch(practice,/data-state|aria-checked|aria-pressed|onclick|正确答案|通过全部|发现异常/)
assert.match(css,/#practiceDialog\{width:min\(94vw,780px\);[^}]*overflow:auto/)
assert.match(css,/#practiceDialog \[hidden\]\{display:none!important\}/)
assert.match(css,/\.options label:has\(:focus-visible\)\{outline:/)
assert.match(css,/@media\(max-width:670px\)\{[\s\S]*?\.evidence\{grid-template-columns:1fr;[\s\S]*?\.options\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:6px\}/)
assert.match(css,/\.options label\{justify-content:flex-start;padding:5px 8px;min-height:44px;font-size:13px\}/)
assert.match(css,/\.practice-actions \.primary\{min-height:44px;/)
const dialogs = [320,360,375,390,412,430,500,540,620,650,670,671,700,768,920,1280]
const longest=Math.max(...choices.map(m=>m[2].length))
const practiceRows=dialogs.map(width=>{
  const narrow=width<=670
  const inner=Math.min(.94*width,780)-2-(narrow?32:56)
  const choiceWidth=narrow?(inner-6)/2:(inner-28)/5
  const needed=longest*(narrow?13:14)+16+6+2+(narrow?16:8)
  assert(choiceWidth>=needed,'radio target at '+width)
  assert(inner>=240,'dialog actions at '+width)
  const tableWidth=narrow?inner:(inner-20)*1.07/2
  const cell=tableWidth/3-(narrow?4:8)
  assert(cell>=9*(narrow?13:14)*.65,'reading width at '+width)
  return {width,choicePx:round(choiceWidth),valuePx:round(cell)}
})
console.log('Practice layout estimate OK — '+dialogs.length+' widths, 320–1280 CSS px, 5 native radio choices and scrollable dialog')
if (require.main===module) console.table(practiceRows)
