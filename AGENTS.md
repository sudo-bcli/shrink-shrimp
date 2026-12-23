# Shrink Shrimp · 压缩虾

## 修改前

- 先看 `git status`、`README.md`、`README_CN.md` 和相关源码。保留已有文档、资源和用户的本地修改。仅修改项目页文案无需启动 Electron 或修改软件版本。
- 在 [Releases](https://github.com/sudo-bcli/shrink-shrimp/releases) 核实下载包、版本和依赖。软件版本见 `package.json`，版本标签不带 v 前缀。当前发布版为 `0.2.0`。公开下载链接只能指向已发布的文件。版本变化时同步检查此处与双语文档。
- 只在本仓库工作。个人主页是外部入口。未经明确要求，不修改其仓库，不推送、不打标签、不创建 Release 或启用 Pages。

## 桌面应用

- 使用 Node.js 22.12.0 或更高版本及 npm。运行 `npm install` 安装依赖，`npm start` 启动 Electron。0.2.0 在所有平台上都使用本机的 Ghostscript，不随包分发。Windows 可检查 `gswin64c.exe`，macOS 和 Linux 可检查 `gs`。
- 检测需验证 Ghostscript 可执行且支持 pdfwrite。缺失时提供对应系统的双语安装提示，保持队列并禁用压缩。重新检测成功后再允许开始。安装由用户操作，官方链接固定在主进程中。
- `main.js` 创建窗口、注册 IPC 并载入 `assets/index.html`。`preload.js` 通过 `contextBridge` 暴露必要接口。保持渲染进程的沙箱和上下文隔离，关闭 Node 集成。界面逻辑在 `assets/js/renderer.js`，双语文案在 `assets/js/locales.js`。文件名和错误消息按纯文本显示。
- `lib/batch.js` 管理队列和停止操作。`lib/compress.js` 探测 Ghostscript、调用 `pdfwrite` 并清理临时文件。通过参数数组启动子进程，避免把文件路径拼进 shell 命令。三个模式 `small`、`balanced`、`quality` 的图像目标分辨率依次为 96、150、300 dpi。
- 文件添加后等待用户开始压缩。仅当结果更小时在原目录保存 `shrink_文件名.pdf`，重名依次加 ` (2)`、` (3)` 等后缀。勿覆盖原件或已有副本。保留逐项错误反馈，取消时清理临时文件。
- 运行 `npm test` 检查 Node 测试，`npm run test:app` 检查 Electron 应用。改动压缩流程后，用临时目录的样例验证拖放和文件选择、去重、非 PDF、中文和空格路径、同名输出、未变小跳过、失败后继续、停止与清空。确认原件完好，输出可打开、可定位。
- 在相应系统运行 `npm run build-win`、`npm run build-mac` 或 `npm run build-lin`。这些命令使用 electron-builder 生成本地解包目录，输出至 `release-builds/<版本>/`，不发布。不要提交构建产物。
- 发布时，更新 `package.json`、锁文件和 `releases/<版本>.md`。在 GitHub Actions 的 Desktop packages 中手动运行工作流。默认仅生成归档，勾选 draft 且从 master 运行才会创建 Release 草稿。Windows x64 只用 ZIP，macOS Apple 芯片和 Intel 各用一份 ZIP，Linux x64 使用 tar.gz。检查签名状态、四份归档与 SHA256SUMS.txt，并核对目标提交后，按用户授权发布。

## 静态项目页

- 在 `docs/index.html` 成对维护中英文，包括按钮、图片替代文本和无障碍名称。样式在 `docs/style.css`，交互在 `docs/site.js`。保留无需构建、能直接打开的静态结构，站内文件使用相对路径。不要让页面依赖仓库根目录或个人主页的运行时资源。
- `docs/media/shrimp.webp` 与个人主页的 `public/media/shrimp.webp` 为同一封面。应用打包也会读取该文件、Jersey 10 字体和 `jersey-10-OFL.txt`。需要更新应用图标时，在仓库根目录用 FFmpeg 和 `node tools/icons.js` 从同一封面生成 `assets/icon/app.png` 和 `app.ico`。
- 应用截图和演示位于 `docs/media/`，分别是 `preview-select.png`、`preview-progress.png`、`preview-complete.png` 和 `preview.gif`。用 `npm run demo` 和 `tools/samples.js` 生成的三份合成 PDF 采集真实操作，检查画面与双语说明一致。保留历史演示 `showcase.gif` 及原有截图，样例数字仅表示本次结果。
- 从仓库根目录运行 `python -m http.server 4173 --bind 127.0.0.1 --directory docs`，打开 <http://127.0.0.1:4173/>。也可直接打开 `docs/index.html`。用 `node --check docs/site.js` 检查脚本语法。
- 交付前检查手机和电脑宽度、中英文切换、键盘导航、截图与动图、下载资产、FAQ 和外链。再以 `/shrink-shrimp/` 子路径检查站内链接、锚点、字体和图片。说明哪些平台没有实测。
- 本项目从 `master` 分支的 `/docs` 发布 GitHub Pages。变更推送后，在 Pages 构建完成时核验 <https://sudo-bcli.github.io/shrink-shrimp/> 、中英文下载地址和资源路径。
