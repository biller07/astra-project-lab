// Local export helper. Requires a secure Chromium context with an H.264 WebCodecs
// encoder that emits length-prefixed AVC and an AVCDecoderConfigurationRecord.
// Playback of the HTML presentation has no dependency on this file.
(function (root, factory) {
  'use strict'
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.BridgeMovie = {encode:api.encode}
})(globalThis, function () {
  'use strict'

  const byteLimit = 128 * 1024 * 1024
  const zero = n => new Uint8Array(n)
  const str = s => Uint8Array.from(s, c => c.charCodeAt(0))
  function check(ok, message) { if (!ok) throw new Error(message) }
  function join(parts) {
    const out = zero(parts.reduce((n,p) => n + p.byteLength,0))
    let at = 0
    for (const part of parts) {
      out.set(part,at)
      at += part.byteLength
    }
    return out
  }
  function u32(...values) {
    const data = zero(values.length * 4), view = new DataView(data.buffer)
    values.forEach((v,i) => view.setUint32(i * 4,v))
    return data
  }
  function u16(...values) {
    const data = zero(values.length * 2), view = new DataView(data.buffer)
    values.forEach((v,i) => view.setUint16(i * 2,v))
    return data
  }
  function box(type,...parts) {
    return join([u32(8 + parts.reduce((n,p) => n + p.length,0)),str(type),...parts])
  }
  const full = (type,flags,...parts) => box(type,u32(flags),...parts)
  const same = (a,b) => a.length === b.length && a.every((v,i) => v === b[i])
  const time = (i,fps) => Math.round(i * 1e6 / fps)

  function validate({width,height,fps,frames}) {
    check([width,height,fps,frames].every(Number.isSafeInteger) && width > 0 && height > 0 &&
      !(width % 2 || height % 2) && width <= 1280 && height <= 720 &&
      fps >= 1 && fps <= 30 && frames >= 1 && frames <= 3600, '需要不超过 1280×720 的偶数宽高、1–30 整数帧率及 1–3600 帧')
  }

  // Only the single SPS/PPS configuration produced by the native encoder is used.
  function nalWidth(avcC) {
    check(avcC instanceof Uint8Array && avcC.length >= 7 && avcC[0] === 1 && avcC[1] === 66,
      '缺少 H.264 Baseline 配置，或编码器没有提供 AVC 格式')
    const n = 1 + (avcC[4] & 3)
    check(n !== 3, '无效的 AVC 长度字段')
    let pos = 6
    function sets(count,type) {
      check(count > 0, 'AVC 缺少参数集')
      for (let i = 0; i < count; i++) {
        const len = avcC[pos] * 256 + avcC[pos+1]
        pos += 2
        check(len > 0 && pos + len <= avcC.length && (avcC[pos] & 31) === type,'AVC 参数集损坏')
        pos += len
      }
    }
    sets(avcC[5] & 31,7)
    sets(avcC[pos++],8)
    return n
  }

  function checkSample(bytes,key,n) {
    let picture = false
    for (let at = 0; at < bytes.length;) {
      let len = 0
      for (let j = 0; j < n; j++) len = len * 256 + bytes[at++]
      check(len > 0 && at + len <= bytes.length,'AVC 样本不是有效的长度前缀格式')
      const type = bytes[at] & 31
      if (type === 1 || type === 5) {
        check((type === 5) === key, '关键帧与 IDR 标记不一致')
        picture = true
      }
      at += len
    }
    check(picture, 'AVC 样本缺少画面')
  }

  // Single silent video track, one contiguous chunk, 32-bit offsets. 1000 ticks
  // per frame gives an exact integer timebase, even for 24 fps. With no reordering
  // the decode clock (stts) is also the presentation clock; no ctts is needed.
  function mux({width,height,fps,frames,avcC,samples}) {
    validate({width,height,fps,frames})
    check(samples.length === frames, '编码帧数不完整')
    const lengthBytes = nalWidth(avcC)
    const sizes = [], keys = []
    let total = 0
    samples.forEach(({data,key,timestamp},i) => {
      check(timestamp === time(i,fps), '帧时间戳不符或发生重排，帧号 ' + i)
      check(i % fps || key, '缺少每秒起始关键帧，帧号 ' + i)
      checkSample(data,key,lengthBytes)
      sizes.push(data.length)
      if (key) keys.push(i+1)
      total += data.length
    })
    check(total <= byteLimit, '编码结果超出本地导出上限')

    const ftyp = box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'))
    const matrix = u32(65536,0,0, 0,65536,0, 0,0,1073741824)
    const duration = frames * 1000, scale = fps * 1000
    const mvhd = full('mvhd',0,u32(0,0,scale,duration,65536),u16(256),zero(10),matrix,zero(24),u32(2))
    const tkhd = full('tkhd',7,u32(0,0,1,0,duration),zero(16),matrix,u32(width*65536,height*65536))
    const mdhd = full('mdhd',0,u32(0,0,scale,duration),u16(0x55c4,0))
    const hdlr = full('hdlr',0,u32(0),str('vide'),zero(12),str('Video\0'))
    const vmhd = full('vmhd',1,zero(8))
    const dinf = box('dinf',full('dref',0,u32(1),full('url ',1)))
    const video = box('avc1',zero(6),u16(1),zero(16),u16(width,height),u32(72*65536,72*65536,0),
      u16(1),zero(32),u16(24,65535),box('avcC',avcC),box('pasp',u32(1,1)))
    const stsd = full('stsd',0,u32(1),video)
    const stts = full('stts',0,u32(1,frames,1000))
    const stss = full('stss',0,u32(keys.length,...keys))
    const stsc = full('stsc',0,u32(1,1,frames,1))
    const stsz = full('stsz',0,u32(0,frames,...sizes))
    function movie(offset) {
      const stco = full('stco',0,u32(1,offset))
      const tables = box('stbl',stsd,stts,stss,stsc,stsz,stco)
      return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,tables))))
    }
    const moov = movie(ftyp.length + movie(0).length + 8)
    // Never build an intermediate copy of the complete mdat payload.
    return join([ftyp,moov,u32(total + 8),str('mdat'),...samples.map(s => s.data)])
  }

  async function encode(canvas, drawFrame, {frames = 720,fps = 24} = {}) {
    const {width,height} = canvas
    validate({width,height,frames,fps})
    check(typeof VideoEncoder === 'function' && typeof VideoFrame === 'function',
      '当前环境缺少 WebCodecs，请在支持 H.264 的安全浏览器环境中导出')
    const config = {codec:'avc1.42001f',width,height,framerate:fps,bitrate:8_000_000,
      latencyMode:'realtime',avc:{format:'avc'}}
    let selected
    for (const hardwareAcceleration of ['prefer-software','no-preference']) {
      const candidate = {...config,hardwareAcceleration}
      if ((await VideoEncoder.isConfigSupported(candidate)).supported) {
        selected = candidate
        break
      }
    }
    check(selected,'浏览器没有可用的 H.264 Baseline 编码器')
    const samples = []
    let failure, avcC, total = 0
    const encoder = new VideoEncoder({
      error(error) { failure ??= error },
      output(chunk,metadata) {
        if (failure) return
        try {
          const i = samples.length
          check(i < frames && chunk.timestamp === time(i,fps),'编码器丢帧或重排，帧号 ' + i)
          const description = metadata?.decoderConfig?.description
          if (description) {
            const next = new Uint8Array(description)
            check(!avcC || same(avcC,next), '编码器在中途更改了 AVC 参数')
            avcC ??= next.slice()
          }
          check(avcC,'编码器没有提供 AVC 解码配置')
          total += chunk.byteLength
          check(total <= byteLimit, '编码结果超出本地导出上限')
          const data = zero(chunk.byteLength)
          chunk.copyTo(data)
          samples.push({timestamp:chunk.timestamp,key:chunk.type === 'key',data})
        } catch (error) { failure = error }
      }
    })
    try {
      encoder.configure(selected)
      for (let i = 0; i < frames; i++) {
        drawFrame(i)
        check(canvas.width === width && canvas.height === height,'画面尺寸在导出时改变')
        const timestamp = time(i,fps)
        const frame = new VideoFrame(canvas,{timestamp,duration:time(i+1,fps)-timestamp})
        try { encoder.encode(frame,{keyFrame:i % fps === 0}) } finally { frame.close() }
        // Bound pending source frames as well as the compressed output budget.
        if (i === 0 || i+1 - samples.length >= 3 || (i+1) % fps === 0 || i+1 === frames) {
          await encoder.flush()
          if (failure) throw failure
          check(samples.length === i+1,'编码器丢帧，无法导出完整视频')
        }
      }
      return mux({width,height,fps,frames,avcC,samples})
    } catch (error) {
      throw failure ?? error
    } finally {
      if (encoder.state !== 'closed') encoder.close()
    }
  }

  return {encode,mux}
})
