# Astra Project Lab · 十个可复现实验

[28 秒短片](showcase/build-notes.mp4) · [演示入口](index.html) · [English](#english)

一次重试会不会重复写入？两份大小一样的文件，如何找出改动？最短的路线一定代价最低吗？这里把五组问题做成十个可以自己验证的项目。

![程序生成的牡丹瓷与花瓣分层示意](showcase/cover.png)

**快速开始**　下载解压本仓库，在桌面浏览器打开根目录的 `index.html`。八个独立工具可以离线打开。ClipLoom 和 Pocket Peony 各有自己的仓库和发布包，点对应链接前往 GitHub。短片为 28 秒无声 MP4，自带中文解说文字。

| 项目 | 动手试一遍 | 可以检查的结果 |
|---|---|---|
| 01 [ClipLoom](https://github.com/biller07/cliploom) | 运行扩展的模拟归档流程 | 初次、重跑、缺项和遇验证时的写入差异 |
| 02 [Receipt Lens](receipt-lens/) | 打开合成示例，比较文件大小和内容校验 | 能否发现只改变一个字节的条目 |
| 03 [Pocket Peony](https://github.com/biller07/pocket-peony) | 在中英导览中转动六层花瓣、切换焦点 | 对比焦点顺序和重绘结果 |
| 04 [Arch Studio](arch-studio/) | 调节跨度、拱高和分段，分解后导出 | 参数、视图、模型顶点是否一致 |
| 05 [Hack Window](hack-window/) | 播放模拟赛事订阅的筛选过程 | 重复项、冲突时间和过期项如何处理 |
| 06 [Deadline Lab](deadline-lab/) | 切换含评审日期的用例 | 同一输入下两种规则的判定及依据 |
| 07 [Interview Replay](interview-replay/) | 按岗位选择问题，计时、自评、复盘 | 导出的 Markdown 是否包含选定的练习记录 |
| 08 [Queue Clinic](queue-clinic/) | 让第一个确认丢失，步进到重试 | 观察写入次数、重投和确认时间 |
| 09 [Trace Studio](trace-studio/) | 导入两版样本，导出 SVG 回放 | 排除失败项，检查同名用例是否配对 |
| 10 [Route Race](route-race/) | 在加权网格下比较三种路径搜索 | 同时观察步数、总代价与访问节点 |

## 验证及演示数据

用支持 IANA 时区的 Python 3.10+ 及 Node.js 22+，运行 `python3 -B check.py` 检查八个目录的离线测试与网页引用。另装 Playwright 和桌面 Chrome 后可运行 `node gallery-smoke.cjs`，测试两种视口、筛选和短片播放。各项目的使用说明列出具体测试边界。

- [短片](showcase/build-notes.mp4)四段分别是程序化花瓣拆层、合成归档的新增请求、早期日期实验、模拟消息确认丢失。图表是结果回放。重绘需要 Node、@napi-rs/canvas、可用中文字体与支持 H.264 的 FFmpeg。在根目录运行 `node showcase/reel.cjs /path/to/ffmpeg`。渲染器来自上述 Pocket Peony，保留 MIT 许可。
- [片中日期实验](showcase/README.md)的 16 条固定输入是早期开发集，包含四条公开日程改写和十二条构造样例。片中 6/16 与 16/16 只反映该次回归。可发布版 Deadline Lab 使用独立的合成数据与更严格的标签。两个分数不能相互替代。
- 所有界面示例和性能输入只用于说明方法。演示和源码由 AI 辅助制作，呈现任务与项目迭代，不用于给模型评级。工具不需要上传个人文件。使用本地导出时，请自行保管记录。

## English

Ten small projects, five pairs of engineering questions. Download and extract this repository, then open `index.html`. Eight browser demos work locally. The two separately released projects are linked above. The 28-second silent reel shows four worked examples with Chinese captions. The code and fixtures are intended for reproducible practice. Results on the fixed examples are not predictions of real-world performance.

MIT for original code. See individual license and source notes for details.
