const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')
const {mux} = require('./mp4.js')

// Structural fixtures only. Real decoding needs the browser's AVC encoder and decoder.
const config = Uint8Array.of(1,66,0xc0,31,255,225,0,4,103,66,0xc0,31,1,0,2,104,128)
function sample(i,fps) {
  const key = i % fps === 0
  const data = Uint8Array.of(0,0,0,key ? 4 : 3,key ? 0x65 : 0x41,i >>> 8,i & 255,128)
  return {data:key ? data : data.slice(0,-1), key, timestamp:Math.round(i * 1e6/fps)}
}
function movie(frames = 912,fps = 24) {
  return {frames,fps,width:1280,height:720,avcC:config.slice(),
    samples:Array.from({length:frames},(_,i) => sample(i,fps))}
}

// Parse boxes independently, checking that sizes exactly partition each parent.
function boxes(bytes) {
  const result = {}
  for (let i = 0; i < bytes.length;) {
    const len = bytes.readUInt32BE(i)
    const kind = bytes.toString('ascii',i+4,i+8)
    assert.ok(len >= 8 && i+len <= bytes.length,kind)
    assert.ok(!Object.hasOwn(result,kind),kind)
    result[kind] = bytes.subarray(i+8,i+len)
    i += len
  }
  return result
}
function ints(bytes) {
  assert.equal(bytes.length % 4,0)
  return Array.from({length:bytes.length/4},(_,i) => bytes.readUInt32BE(i*4))
}

test('38 s fast-start layout, exact timebase, one silent video track and all 912 sample offsets', () => {
  const fixture = movie()
  const bytes = Buffer.from(mux(fixture))
  const file = boxes(bytes)
  assert.deepEqual(Object.keys(file),['ftyp','moov','mdat'])
  assert.equal(file.ftyp.toString('ascii',0,4),'isom')
  const moov = boxes(file.moov)
  assert.deepEqual(Object.keys(moov),['mvhd','trak'])
  assert.deepEqual(ints(moov.mvhd).slice(3,5),[24000,912000])
  const {tkhd,mdia} = boxes(moov.trak)
  assert.equal(tkhd.length,84)
  assert.deepEqual(ints(tkhd).slice(-2),[1280*65536,720*65536])
  assert.equal(tkhd.readUInt32BE(20),912000)
  const {hdlr,mdhd,minf} = boxes(mdia)
  assert.equal(hdlr.toString('ascii',8,12),'vide')
  assert.deepEqual(ints(mdhd).slice(3,5),[24000,912000])
  const {stsd,stsc,stts,stsz,stss,stco,ctts} = boxes(boxes(minf).stbl)
  assert.equal(ctts,undefined)
  const {avc1} = boxes(stsd.subarray(8))
  assert.equal(avc1.readUInt16BE(24),1280)
  assert.equal(avc1.readUInt16BE(26),720)
  assert.deepEqual(boxes(avc1.subarray(78)).avcC,Buffer.from(config))
  assert.deepEqual(ints(stsc),[0,1,1,912,1])
  assert.deepEqual(ints(stts),[0,1,912,1000])
  assert.deepEqual(ints(stss),[0,38,...Array.from({length:38},(_,i) => i*24+1)])
  const sizes = ints(stsz)
  assert.deepEqual(sizes.slice(0,3),[0,0,912])
  let pos = bytes.length-file.mdat.length
  assert.deepEqual(ints(stco),[0,1,pos])
  for (const [i,{data}] of fixture.samples.entries()) {
    assert.equal(sizes[i+3],data.length)
    assert.deepEqual(bytes.subarray(pos,pos+data.length),Buffer.from(data))
    pos += data.length
  }
  assert.equal(pos,bytes.length)
})

test('reject reordered, missing or corrupt AVC samples before export', () => {
  for (const change of [
    x => x.width = 1279,
    x => x.fps = 0,
    x => x.samples.pop(),
    x => x.samples.reverse(),
    x => x.samples[3].timestamp++,
    x => x.samples[24].key = false,
    x => x.samples[1].key = true,
    x => x.samples[1].data[3] = 0,
    x => x.samples[1].data[3] = 30,
    x => x.samples[1].data[4] = 6,
    x => x.avcC[1] = 100,
    x => x.avcC[7] = 100,
    x => x.avcC = undefined
  ]) {
    const input = movie(25)
    change(input)
    assert.throws(() => mux(input))
  }
})

function simulated(mode) {
  const stats = {framesClosed:0,encoderClosed:false,peak:0,draws:[],options:[]}
  class VideoFrame {
    constructor(canvas,info) { this.index = canvas.index; Object.assign(this,info) }
    close() { stats.framesClosed++ }
  }
  class VideoEncoder {
    static async isConfigSupported(c) {
      stats.options.push(c.hardwareAcceleration)
      return {supported:c.hardwareAcceleration === 'no-preference'}
    }
    constructor({output}) { this.output = output; this.queue = [] }
    configure(settings) {
      assert.equal(settings.avc.format,'avc')
      assert.equal(settings.latencyMode,'realtime')
      this.fps = settings.framerate
    }
    encode(frame,{keyFrame}) {
      const i = frame.index
      const {key,timestamp,data} = sample(i,this.fps)
      assert.equal(keyFrame,key)
      assert.equal(frame.timestamp,timestamp)
      assert.equal(timestamp+frame.duration,Math.round((i+1)*1e6/this.fps))
      this.queue.push({i,timestamp,key,data})
      stats.peak = Math.max(stats.peak,this.queue.length)
    }
    async flush() {
      for (const {i,timestamp,key,data} of this.queue.splice(0)) {
        if (mode === 'drop' && i === 3) continue
        const description = config.slice()
        if (mode === 'change' && i === 2) description[2] = 0
        this.output({timestamp,type:key ? 'key' : 'delta',byteLength:data.length,
          copyTo(target) { target.set(data) }},{decoderConfig:{description:description.buffer}})
      }
    }
    close() { stats.encoderClosed = true }
  }
  const ctx = vm.createContext({VideoFrame,VideoEncoder})
  vm.runInContext(readFileSync(require.resolve('./mp4.js'),'utf8'),ctx)
  const canvas = {width:1280,height:720}
  const run = () => ctx.BridgeMovie.encode(canvas,i => {
    stats.draws.push(i)
    canvas.index = i
    if (mode === 'fail' && i === 6) throw new Error('draw failed')
  },{frames:49,fps:24})
  return {run,stats}
}

test('WebCodecs simulation limits pending frames, closes resources and tries a fallback', async () => {
  const {run,stats} = simulated()
  assert.deepEqual(Buffer.from(await run()),Buffer.from(mux(movie(49))))
  assert.deepEqual(stats.options,['prefer-software','no-preference'])
  assert.deepEqual(stats.draws,Array.from({length:49},(_,i) => i))
  assert.ok(stats.peak <= 3)
  assert.equal(stats.framesClosed,49)
  assert.equal(stats.encoderClosed,true)
})

test('WebCodecs simulation propagates frame loss, changed SPS/PPS and drawing errors', async () => {
  for (const [mode,regex] of [['drop',/丢帧/],['change',/更改/],['fail',/draw failed/]]) {
    const {run,stats} = simulated(mode)
    await assert.rejects(run(),regex)
    assert.equal(stats.framesClosed,mode === 'fail' ? 6 : stats.draws.length)
    assert.equal(stats.encoderClosed,true)
  }
})

test('delivered MP4 has 912 actual AVC pictures and 38 seconds of silent video',()=>{
  const data=readFileSync(require('node:path').join(__dirname,'bridge.mp4'))
  const file=boxes(data)
  assert.deepEqual(Object.keys(file),['ftyp','moov','mdat'])
  const movie=boxes(file.moov)
  assert.deepEqual(Object.keys(movie),['mvhd','trak'])
  const track=boxes(boxes(movie.trak).mdia)
  assert.equal(track.hdlr.toString('ascii',8,12),'vide')
  assert.deepEqual(ints(track.mdhd).slice(3,5),[24000,912000])
  const table=boxes(boxes(track.minf).stbl)
  const stream=boxes(table.stsd.subarray(8)).avc1
  assert.equal(stream.readUInt16BE(24),1280)
  assert.equal(stream.readUInt16BE(26),720)
  const prefix=(boxes(stream.subarray(78)).avcC[4]&3)+1
  assert.deepEqual(ints(table.stts),[0,1,912,1000])
  const keys=ints(table.stss).slice(2)
  const lengths=ints(table.stsz).slice(3)
  assert.equal(lengths.length,912)
  let at=ints(table.stco)[2]
  assert.equal(at,data.length-file.mdat.length)
  for(const [i,size] of lengths.entries()){
    const end=at+size
    let idr=false,hasPicture=false
    while(at<end){
      const n=data.readUIntBE(at,prefix)
      at+=prefix
      assert.ok(n>0 && at+n<=end)
      const kind=data[at]&31
      if(kind===5) idr=true
      if(kind===1||kind===5)hasPicture=true
      at+=n
    }
    assert.equal(hasPicture,true)
    assert.equal(keys.includes(i+1),idr)
    if(i%24===0)assert.ok(idr)
    assert.equal(at,end)
  }
  assert.equal(at,data.length)
})
