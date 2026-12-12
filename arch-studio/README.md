# 斗拱之外 · Arch Studio

把一座单孔石拱桥拆开，再看看正中的橙色拱顶石如何合拢。打开 [index.html](index.html) 即可离线操作。保留同目录的 CSS 和三个 JS 文件，无需安装、构建、账号或服务器。

**Arch Studio** is a small offline 3D classroom tool for exploring a circular masonry arch. Open `index.html`, change the span, rise and number of blocks, then rotate the model. Select 分解 (Explode) and 播放装配 (Play assembly) to see how the keystone fits. 导出 (Export) saves the current SVG view or 3D OBJ parts. The geometry is illustrative and has no engineering validation.

![相同参数和视角下的分解与合拢，橙色为拱顶石](assembly.svg)

## 做一次对照实验

1. 点 **重置**，再点 **分解**。默认跨径 12 m、拱高 4 m、13 块拱石、水平 30°、俯角 20°。图中另有左右两座桥台，各由三件组成。虚线表示合拢时的理论内弧。
2. 点 **播放装配**。从完全分解到合拢约 4.8 秒，最后 20% 的行程只有橙色拱顶石在动。可暂停、续播或拖动滑杆逐段观察。点 **合拢** 或 **分解** 可随时跳到两个端点。
3. 切到 **正视**，保持跨径和拱高不动，把分段从 7 调到 23。观察内缘直线如何逼近圆弧，以及半径和圆心角为什么保持不变。
4. 拖动模型或用两个角度滑杆旋转。键盘聚焦画面后，方向键每次转 5°，Home 返回轴测。俯视不显示拱高，投影过短时自动省略相应标注。
5. 点 **导出**。SVG 保存当前投影和标注开关状态。OBJ 以米为建模单位，Z 轴朝上，每块都有独立对象名。OBJ 保留分解位置，不含相机、颜色和尺寸线。播放中导出会暂停。

## 几何约定

| 控件 | 可用范围 | 如何影响模型 |
| --- | --- | --- |
| 跨径 L | 6–18 m，步长 0.5 m | 两侧内拱脚的距离。拱圈厚度为 0.095 L，深度为 0.26 L |
| 拱高 h | 1.5 m 到 L / 2，步长 0.1 m | 量到理论内弧。上限向下取到可用刻度，缩小跨径会联动限高 |
| 分段 n | 7–23 之间的奇数 | 等圆心角切分，正中保留一块拱顶石 |
| 水平旋转、俯角 | ±180°、0–90° | 正交投影，切换视角不改变物体坐标 |
| 分解程度 | 0–100% | 每个构件只做刚体平移，0% 合拢，100% 完全分解 |

内弧半径 R = L² / (8h) + h / 2，圆心高度为 h − R，圆心角为 4 atan(2h / L) 弧度。楔块内缘是直弦，因此中心内弦高度为 h − R × (1 − cos(圆心角 / (2n)))。默认参数下 R = 6.50 m，内弦高度约 3.973 m。图上标注始终采用理论尺寸。

## 离线复验

使用 Node 24 在本目录运行，不需要第三方包。

```sh
node test.cjs
node comparison.cjs
node test.cjs
```

- [geometry.test.cjs](geometry.test.cjs) 验证圆弧、共享接缝、封闭性、面朝向、刚体位移、采样姿态下的分离关系及 OBJ 回读。
- [view.test.cjs](view.test.cjs) 检查投影边界、侧视时前后底座遮挡、标签和对比图一致性。[comparison.cjs](comparison.cjs) 按默认参数重建本目录的 `assembly.svg`，会覆盖同名生成文件。
- [controls.test.cjs](controls.test.cjs) 以模拟 DOM 和时钟运行真实脚本，检查限高、键盘、指针、动画、复位和两种导出内容。

## 范围和许可

这是原创的参数化几何示意。支撑尺寸、构件比例、颜色和装配轨迹为教学设定。未建模道路、临时支架、材料、受力或实际施工次序，不能用于工程设计、结构计算或施工。测试未覆盖真机触控、读屏器和浏览器实际下载。

版本 0.1.0 · [变更记录](CHANGELOG.md) · [MIT](LICENSE)
