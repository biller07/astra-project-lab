// Write only a new tree of synthetic fixtures, never an imported manifest.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const sample = require('../location-sample.js')

async function create(root) {
  fs.mkdirSync(root)
  for (const mode of ['single', 'spread', 'shared', 'decoys']) {
    const {text, files} = await sample(mode)
    if (mode === 'single') fs.writeFileSync(path.join(root,'manifest.json'), text, {flag:'wx'})
    for (const {name,file} of files) {
      const target = path.join(root,mode,name)
      fs.mkdirSync(path.dirname(target), {recursive:true})
      fs.writeFileSync(target, new Uint8Array(await file.arrayBuffer()), {flag:'wx'})
    }
  }
}
module.exports = create
if (require.main === module) create(path.join(__dirname,'locations'))
  .then(() => console.log('已新建 examples/locations/，导入 manifest.json，再选其中一个子目录。'))
  .catch(error => {
    console.error(error.code === 'EEXIST' ? '目录已存在，未覆盖。' : '无法生成示例。')
    process.exitCode = 1
  })
