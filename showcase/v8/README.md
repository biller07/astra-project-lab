# 转了轴，为什么桥座仍缺面？

A 38-second Chinese engineering lesson and offline 3D inspector. Compare three saved Apple Model I/O imports of the same synthetic arch at 45% disassembly. Inspect the bridge orientation, four open pentagonal ends and the triangles that close them.

[单文件交互演示](bridge.html) · [38 秒短片](bridge.mp4) · [封面](cover.png) · [简体中文字幕](bridge.zh-Hans.vtt)

用现代浏览器打开 `bridge.html` 即可，单个文件包含绘图代码和三组导入几何。无需服务器、联网、原生导入器或视频文件。MP4 无音轨，已带画面字幕。VTT 可单独检索文字。

## 用一分钟核对

1. 点“三维核对”，选“全桥”。三幅图使用同一机位，场景向上都是 +Y。原版桥身沿 +Z，后两版沿 +Y。蓝色是拱顶石，金色是桥座。
2. 选“左桥座”，转动方位滑杆。近景相机按构件对齐，原版与仅转轴版应重合。红色实线标近端开口，虚线透视远端。切换“标注”可看到未加轮廓的三角形表面。
3. 点“前端”或“后端”。原版和仅转轴版可看穿，三角面版的绿色端面上有三个三角形。展开“查看当前桥座的开口边和端面索引”核对每圈五条边。再换“右桥座”。
4. 返回讲解，用左右键切换章节。进度条支持逐帧查看，开启“静读”后逐段查看 10 个代表画面。系统偏好减少动态效果时默认静读。窄屏上三种输入依次纵向排列。

## 本次实验

固定跨度 12 m、矢高 4 m、13 块拱石，拆解比例 45%。每版含 19 个构件、156 个顶点，按 1 单位 = 1 m 解释。数据来自 macOS 26.5 的 Model I/O，MDLAsset 的 preserveTopology 设为 NO，保存世界变换后的 Float32 顶点及分组索引。以下开口边按每个构件内只属于一个三角形的无向边计算。

| 输入 | 导出形式 | 桥身朝上 | 与场景夹角 | 导入三角形 | 开口边 |
| --- | --- | --- | ---: | ---: | ---: |
| z-45.obj | 原始多边形 | +Z | 90° | 224 | 20 |
| y-45.obj | 仅转轴，实验对照 | +Y | 0° | 224 | 20 |
| ty-45.obj | 转轴并预先切分 | +Y | 0° | 236 | 0 |

- 原版 OBJ 的 116 个多边形本来封闭。绕 X 轴转 −90° 得到 (x, z, −y)，保留顶点间关系和绕序。仅转轴对照不改变任何面索引。桥身向上取两底座中心的中点指向拱顶石中心。转轴后拱顶石中心 Y 约 5.946806 m，拱石厚度约 3.12 m。
- 前两组导入网格的左右桥座各保留 10 个侧面三角形，各少前后两个五边形端面，4 圈 × 5 条边 = 20 条开口边。预切分后每个凸五边形导入 3 个三角形，单座从 10 个增至 16 个，全桥增加 12 个。其他构件各自仍有 12 个三角形。四边形上的内部对角线不必相同。
- 原版前端朝 −Y，另两版朝 +Z。单件近景使用构件坐标对齐镜头，全桥保留原始坐标。讲解第 8 秒开始的短暂旋转为刚体变换示意，结束后显示仅转轴对照的实测数据。所有标注使用投影后的实测索引，配色仅作区分。
- 结论只适用于以上系统、设置、模型和三次保存结果。不能据此外推其他软件、版本或多边形，也不能判断实体桥梁的结构安全。演示未执行新的原生导入。

## 来源和重建

Arch Studio 0.5.0，Astra Project Lab 1.5.0，提交 `8307dd2335f2e59a4159c6c0414033ba0fb55dbb` 的 `arch-studio/geometry.js`。只用原创合成几何、系统字体和本地代码。MP4 封装器及部分测试复用本系列此前的实现。遵循 [MIT 许可](LICENSE)。

[meshes.json](meshes.json) 保存姿态、基准多边形、三次导入的场景上方向、坐标、分组索引和输入摘要。[mesh.js](mesh.js) 按构件匹配坐标并核对每个多边形的覆盖、绕序与边界。[scene.js](scene.js) 用正交相机和逐采样点深度缓冲绘制三维网格。[film.js](film.js) 控制绝对帧和字幕。

在此目录内用 Node.js 20 以上执行，实测 24.22.3。以下步骤只需要交付文件，无需原始工程及系统导入器。

```sh
shasum -a 256 -c SHA256SUMS
node build.cjs
node --test *.test.cjs
```

可选的浏览器复验需要本地可解析的 Playwright 和 Chrome。用第一条 Node 命令读回交付 MP4。第二条会覆盖本目录内的 MP4 与封面，需要 H.264 WebCodecs 编码支持。使用 `--screens` 可另存抽帧至临时目录。重新编码的文件摘要可能因字体、系统和编码器不同而变化。

```sh
mkdir -p .build
TMPDIR="$PWD/.build" node browser.cjs --check-movie
TMPDIR="$PWD/.build" node browser.cjs --cover --movie
node --test *.test.cjs
```

持有原始合成导入快照和含该提交的本地项目库时，还可以从来源复查。给 `capture.cjs` 依次传入快照目录与项目库目录。快照需含 `downloads/{z-45.obj,ty-45.obj,import.json}` 和 `axis-only/{y-45.obj,import.json}`。脚本只读固定 Git 对象和输入摘要匹配的样本，比较生成器和原始 OBJ，再逐字节核对精简数据。末尾追加 `--write` 可重新生成本目录的 `meshes.json`。这一步仅用于追溯来源。
