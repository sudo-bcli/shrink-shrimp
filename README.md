# Shrink Shrimp

[中文说明](README_CN.md) · [Guide and demo](https://sudo-bcli.github.io/shrink-shrimp/?lang=en) · [Release notes and checksums](https://github.com/sudo-bcli/shrink-shrimp/releases/tag/0.2.0)

Batch compress scanned PDFs locally. Drop in one or more files, choose 96, 150 or 300 dpi and click **Compress**. Only smaller copies are saved, with a `shrink_` prefix, alongside the originals. Existing files stay intact.

![Compressing three sample PDFs in Shrink Shrimp](docs/media/preview.gif)

## Download 0.2.0

[Windows x64 · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-windows-x64.zip) · [macOS Apple silicon · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-macos-arm64.zip) · [macOS Intel · ZIP](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-macos-x64.zip) · [Linux x64 · TAR.GZ](https://github.com/sudo-bcli/shrink-shrimp/releases/download/0.2.0/shrink-shrimp-0.2.0-linux-x64.tar.gz)

Extract the complete archive. Launch `Shrink Shrimp.exe` on Windows, move the app to Applications on macOS, or run `./shrink-shrimp` inside the extracted folder on Linux. Windows builds are unsigned. The macOS builds are ad hoc signed and have not been notarized by Apple.

All platforms need [Ghostscript](https://ghostscript.com/releases/gsdnld.html). If prompted, install it and click **Check again**. With Homebrew, use `brew install ghostscript`. On Ubuntu or Debian, use `sudo apt install ghostscript`.

## Development

With Node.js 22.12 or newer, run `npm ci`, then `npm start`. Run `npm test` for the compression and queue tests and `npm run test:app` for the desktop checks with Ghostscript. Build on the target OS with `npm run build-win`, `npm run build-mac` or `npm run build-lin`. See [AGENTS.md](AGENTS.md) for packaging and the static site.

[Report an issue](https://github.com/sudo-bcli/shrink-shrimp/issues) · [MIT](LICENSE)

<details>
<summary>Archived 0.1.0 documentation and legacy downloads</summary>

# Shrink Shrimp #

**Batch shrink scanned PDFs, a Electron GUI wrapper for GhostScript**

[中文版说明点这里](README_CN.md)

![logo](assets/img/shrimp.png)

## Showcase ##

![showcase](showcase.gif)

## Download ##

**Current Version 0.1.0**

* [Windows 64bit](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-win32-x64.rar)
* [OSX](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-darwin.zip)
* [Linux 64bit](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/shrink_shrimp-0.1.0-linux-x64.tar.gz)

Or visit [Release Page](https://github.com/bclicn/shrink-shrimp/releases).

## Use ##

1. __Drag & Drop__ one or multiple PDFs to the __Shrimp__
2. Wait for the process to finish
3. Shrinked PDFs would be in the same directory with the prefix of __shrink__
4. Click the shrimp icon at the bottom right to reset
5. If you encounter errors, hover on the records to see details

__Note:__  You would need to pre-install `GhostScript` on __OSX__ and __Ubuntu__ in order to use this app. You __DO NOT__ have to pre-install
GhostScript on Windows.

* __OSX:__ `brew install ghostscript`
* __Ubuntu:__ `sudo apt-get install ghostscript` (additional mirror may be required)

## Develop ##

Assume you have `node 10+` and `npm` installed

    cd /to/some/dir/
    git clone https://github.com/bclicn/shrink-shrimp.git

    cd shrink-shrimp

    // for chinese users
    npm install -g mirror-config-china --registry=http://registry.npm.taobao.org

    npm install
    npm start

## Build ##

Follow the steps in __Develop__ then

    // on Windows 64bit
    npm run build-win

    // on OSX
    npm run build-mac

    // on Linux
    npm run build-lin

__Note:__ after building on Windows, you can download [gs-926-win32-x64.zip](https://github.com/bclicn/shrink-shrimp/releases/download/0.1.0/gs-926-win32-x64.zip), then copy `gsdll64.dll` and `gs.exe` to the directory of `shrink_shrimp.exe`

## Bug ##

Please use [Issue Tab](https://github.com/bclicn/shrink-shrimp/issues) if you encounter a bug.

## License ##
[MIT](LICENSE)



</details>
