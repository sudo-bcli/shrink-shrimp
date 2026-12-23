# 压缩虾 · Shrink Shrimp

[English](README.md) · [使用指南和演示](https://sudo-bcli.github.io/shrink-shrimp/) · [发布说明与校验文件](https://github.com/sudo-bcli/shrink-shrimp/releases/tag/0.2.0)

把一份或多份扫描版 PDF 拖给小虾，选好 96、150 或 300 dpi，再点「开始压缩」。文件在本机处理，只有变小才在原文件夹中保存带 `shrink_` 前缀的副本。原件和已有副本都会保留。

![压缩虾批量处理三份样例 PDF](docs/media/preview.gif)

## 下载 0.2.0

[Windows x64 · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-windows-x64.zip) · [macOS Apple 芯片 · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-macos-arm64.zip) · [macOS Intel · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-macos-x64.zip) · [Linux x64 · TAR.GZ](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-linux-x64.tar.gz)

完整解压后，Windows 运行 `Shrink Shrimp.exe`，macOS 将应用移到「应用程序」，Linux 在解压目录内运行 `./shrink-shrimp`。Windows 版未签名，macOS 版使用临时签名，未经 Apple 公证。

所有平台都需要 [Ghostscript](https://ghostscript.com/releases/gsdnld.html)。如果应用提示缺少依赖，请安装后点击「重新检测」。使用 Homebrew 可运行 `brew install ghostscript`，Ubuntu 或 Debian 可运行 `sudo apt install ghostscript`。

## 开发

使用 Node.js 22.12 或更高版本，依次运行 `npm ci` 和 `npm start`。用 `npm test` 检查压缩与队列，用 `npm run test:app` 配合 Ghostscript 检查桌面应用。在目标系统上运行 `npm run build-win`、`npm run build-mac` 或 `npm run build-lin`。打包和项目页维护见 [AGENTS.md](AGENTS.md)。

[反馈问题](https://github.com/sudo-bcli/shrink-shrimp/issues) · [MIT](LICENSE)

<details>
<summary>查看 0.1.0 历史说明和旧版下载</summary>

# 压缩虾 #

**一个可以运行GhostScript的Electron图形化界面，可以用于批量压缩PDF文件**

[English Ver.](README_CN.md)

![logo](assets/img/shrimp.png)

## 效果展示 ##

![showcase](showcase.gif)

## 下载 ##

**当前版本： 0.1.0**

* [Windows 64位](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-win32-x64.rar)
* [OSX](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-darwin.zip)
* [Linux 64位](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-linux-x64.tar.gz)

或访问[发布页面](https://github.com/bclicn/shrink-shrimp/releases)直接下载

## 使用 ##

1. 将一个或多个PDF文件**拖拽到虾米**
2. 等待压缩完成
3. 压缩后的PDF文件与源文件在相同文件夹下，并有*shrink*前缀
4. 压缩后点击右下角的虾米图标重置页面
5. 如果遇到错误，将鼠标挪到记录上可查看错误信息

__注意:__ 在**OSX**或**Ubuntu**上使用需要预先安装 `GhostScript`。**Windows** 版本安装包已经包括`GhostScript`，无需另行安装

* __OSX:__ `brew install ghostscript`
* __Ubuntu:__ `sudo apt-get install ghostscript` (你可能需要设置镜像，请自行百度)

## 开发 ##

假设你已经安装了 `node 10+` 和 `npm`

    cd /to/some/dir/
    git clone https://github.com/bclicn/shrink-shrimp.git

    cd shrink-shrimp

    // 中国用户下载electron会很慢，建议先添加淘宝npm源
    npm install -g mirror-config-china --registry=http://registry.npm.taobao.org

    npm install
    npm start

## 编译 ##

首先执行**开发**中的步骤，然后

    // 在 Windows 64位 上
    npm run build-win

    // 在 OSX 上
    npm run build-mac
    
    // 在 Linux 上
    npm run build-lin

**注意:** 在**Windows**上编译完成后，下载[gs-926-win32-x64.zip](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/gs-926-win32-x64.zip), 并将 `gsdll64.dll`和`gs.exe`拷贝到`shrink_shrimp.exe`所在目录

## 错误报告 ##

请使用[错误报告页面](https://github.com/bclicn/shrink-shrimp/issues),

## 证书 ##
[MIT](LICENSE)



</details>
