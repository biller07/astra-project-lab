// 海岸观察 · 所有图形、声音和观测记录均为合成样例。
globalThis.ReceiptSample = (() => {
  function coast(sky, sea, sun, x) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
  <rect width="640" height="400" fill="${sky}"/>
  <circle cx="${x}" cy="152" r="60" fill="${sun}"/>
  <path fill="${sea}" d="M0 200H640V400H0Z"/>
  <g transform="translate(${x} 215)" stroke="${sun}" stroke-width="6" stroke-linecap="round" opacity=".7">
    <path d="M-56 0H52 M-35 16H44 M-17 32H30 M-28 48H9 M-8 64H11"/>
  </g>
  <path fill="#fffaed" d="M448 120H482L495 250H435Z"/>
  <path fill="#d95437" d="M445 150H485L488 180H442Z M438 94L465 74L492 94Z"/>
  <path fill="#153948" d="M445 94H485V120H445Z M440 116H490V124H440Z M458 208H472V249H458Z"/>
  <path fill="#ffe89a" d="M452 98H478V116H452Z"/>
  <path fill="#153948" d="M640 216L557 231L526 218L417 244L338 292L291 343L159 400H640Z"/>
  <path stroke="#153948" stroke-width="4" fill="none" d="M280 73q14-6 24 7q6-12 19-12 M340 96q9-5 16 4q5-9 14-8"/>
</svg>`;
  }

  // 8 kHz、单声道、8 位 PCM。固定波表让浏览器和 Node 生成相同字节。
  function chime(two) {
    const wav = new Uint8Array(44 + 6400);
    const view = new DataView(wav.buffer);
    const label = (offset, text) => wav.set(new TextEncoder().encode(text), offset);
    label(0, "RIFF");
    view.setUint32(4, wav.length - 8, true);
    label(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 8000, true);
    view.setUint32(28, 8000, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    label(36, "data");
    view.setUint32(40, wav.length - 44, true);
    const wave = [0, 23, 42, 55, 60, 55, 42, 23, 0, -23, -42, -55, -60, -55, -42, -23];
    const period = two ? 3200 : 6400;
    for (let i = 0; i < 6400; i++) {
      const t = i % period;
      const gain = Math.min(t / 120, 1) * (1 - t / period) ** 2;
      const step = i >= period ? 2 : 1;
      wav[44 + i] = 128 + Math.round(wave[(i * step) % 16] * gain);
    }
    return wav;
  }

  function observations(field, value) {
    let csv = `时间,${field}\n`;
    for (let i = 0; i < 96; i++) {
      const hh = String(Math.floor(i / 4)).padStart(2, "0");
      const mm = String((i % 4) * 15).padStart(2, "0");
      csv += `${hh}:${mm},${value(i)}\n`;
    }
    return csv;
  }

  const types = { svg: "image/svg+xml", csv: "text/csv", md: "text/markdown", wav: "audio/wav", txt: "text/plain" };
  function entry(name, data) {
    const type = types[name.split(".").pop()];
    const file = new File([data], name.split("/").pop(), { type, lastModified: 0 });
    return { name, file };
  }

  async function describe({ name, file }) {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    return { name, bytes: file.size, sha256 };
  }

  return async function ReceiptSample(after = false) {
    const dawn = coast("#a9dee2", "#187987", "#fff0aa", 158);
    const tide = observations("潮位（厘米）", i => Math.round(120 + 35 * Math.cos(i * Math.PI / 24)));
    const files = [
      entry("图绘/晨光与白塔.svg", dawn),
      entry("图绘/月上礁岸.svg", coast("#2e5276", "#12324a", "#f6f0d8", 215)),
      entry("记录/风速.csv", observations("风速（厘米每秒）", i => 210 + (i * 17) % 81)),
      entry("记录/观测札记.md", "# 海岸观察\n\n清晨，白塔的影子落在礁石上。潮水退去，石缝间留下了几面小小的镜子。\n\n本示例的潮位和风速每十五分钟记录一次。图绘、记录和提示音均为合成素材。\n"),
      entry("声音/单音.wav", chime(false)),
      entry("记录/潮位.csv", tide),
      entry("图绘/晚霞与白塔.svg", coast("#f4ab8b", "#96596b", "#ffe0a0", 245)),
      entry("声音/双音.wav", chime(true))
    ];
    const text = JSON.stringify({ version: 1, files: await Promise.all(files.map(describe)) }, null, 2);
    if (after) return { text, files };

    // 保留前五项，修改一个等长数值，遗漏最后两项，另放入两份暂存文件。
    const before = [
      ...files.slice(0, 5),
      entry("记录/潮位.csv", tide.replace("00:00,155", "00:00,159")),
      entry("暂存/晨光副本.svg", dawn),
      entry("暂存/配色草稿.txt", "晨光：浅青、海绿、奶黄。\n晚霞：珊瑚、藕紫、杏黄。\n")
    ];
    return { text, files: before };
  };
})();
