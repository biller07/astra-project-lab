# 一张花卡，还能转吗？ · Can a saved peony turn again?

[中英入口 / Start here](index.html) · [交互演示 / Try it](peony.html) · [42 秒短片 / Film](peony.mp4) · [中文字幕 / Captions](peony.zh-Hans.vtt) · [MIT](LICENSE)

打开入口观看 42 秒无声短片，或单独带走 `peony.html`。它内置整花、分层两张原始观赏卡，离线即可预览、取消、应用并旋转。切换样卡会重置导览。使用现代浏览器，预览需要 DecompressionStream。已设置减少动态效果时可直接选章节，或恢复连续播放。

Open the entry page for the silent film and English transcript. The interactive file works on its own, with no server or personal photos. Choose 亲手试一试 (Try it), then 分层 (Layers) and 预览原卡 (Preview). Press Escape to cancel. Preview again, choose 应用视角 (Apply) and press ← once. The azimuth changes from 0.49 to 0.63 radians. The elevation stays at 0.065 radians.

## 片中对照 · What changed

1.1.0 的网页能保存带视角的 PNG。1.2.0 在本机读回原卡，由你决定是否应用。试试六层青瓷绿，左转八次后仰角仍为 46°。换成自由展台保存的五层卡，水平转动时仰角仍是约 3.72°。片中把 4° 的下限放大解释，这个差异在 1.2.0 发布前测试时发现并修复。整数滑块显示的 4° 不能替代原卡精度。转发或重新编码可能清除参数。

The film uses the original Pocket Peony 3D model and projection with illustrated controls and smooth transitions. The 1.1.0 web app could save cards. The 1.2.0 tour can read them locally. The 4° illustration at 00:30 reconstructs a pre-release finding fixed before 1.2.0 shipped. The released tour preserves the imported elevation during horizontal turns. The film has Chinese captions burned in, so no additional subtitle track is needed.

两张合成原卡由 Pocket Peony 1.1.0（80a9425）生成，在 1.2.0（5da6843）实测。花瓣几何、投影和读取器沿用原作。画面按参数重绘，未录制操作系统。静止封面可见 [cover.png](cover.png)。本目录保留 Pocket Peony 与 Astra Project Lab 的 MIT 署名。

## 离线核验 · Offline checks

在本目录执行。使用 Node.js 24 与系统的 SHA-256 工具。播放不需要 Node.js。

Run these commands here with Node.js 24. The Node checks need no third-party packages. The checksum list covers the distributed files. The tests read the two original PNGs from the page, compare their opaque pixels against the model and check the preview, pose sequence, subtitles and MP4 timing.

```sh
shasum -a 256 -c SHA256SUMS
node build.cjs --check
node --test verify.cjs
```

## 重建 · Rebuild

`node build.cjs --build` 从现有单页的固定 JSON 字段提取两张卡和视角，配合 `src/` 中的可编辑源码生成 `rebuilt/peony.html` 和 `rebuilt/peony.zh-Hans.vtt`。输入页面不会被当作程序执行。也可在新的副本里执行下列步骤。首次提取会新建 `inputs/`，已有同名目录时停止。后续重建仅需该目录、源码、许可和构建脚本。

For a separate build, use a fresh copy. Extraction writes two synthetic PNGs and the view data once. The second command builds from these files without reading the original HTML or VTT. The comparison commands check exact bytes. Generated files stay under `inputs/` and `rebuilt/`.

```sh
node build.cjs --extract
node build.cjs --from-inputs
cmp peony.html rebuilt/peony.html
cmp peony.zh-Hans.vtt rebuilt/peony.zh-Hans.vtt
```

## 视频复验与重建 · Video checks and encoding

选做，需要本机已有的 Playwright 和 Chrome。第一条核验入口、原卡下载、键盘操作并回读发行视频。第二条重建单页与字幕。第三条需要支持 WebCodecs H.264 的 Chrome，按 24 帧/秒重绘并编码到 `rebuilt/peony.mp4`。发行视频不被覆盖。若已提取素材，只需把 inputs/、src/、LICENSE、build.cjs 和 browser.cjs 放在同一新目录中，先运行 `node build.cjs --from-inputs`，再运行 `node browser.cjs --movie`，无需原视频、入口或原单页。

Optional, with Playwright and Chrome already available locally. Run the first command to check the entry page, downloads and original video. The last two commands rebuild the player and render its 1,008 frames to a separate H.264 video using WebCodecs. Both video checks compare 14 decoded frames against the player at 640 × 360, with a mean absolute RGB error below 5 per frame on a 0–255 scale. Fonts and encoders can change the exact MP4 bytes. Use the same rendering environment for visual comparisons.

```sh
node browser.cjs
node build.cjs --build
node browser.cjs --movie
```
