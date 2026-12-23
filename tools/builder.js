const { build, Platform } = require('electron-builder');

// Keep the original per-platform commands. Package only a local app directory.
module.exports = async function buildLocal(target) {
  if (target !== process.platform) {
    throw new Error('Run this build on ' + target + ' (current platform: ' + process.platform + ').');
  }
  const platform = { win32: Platform.WINDOWS, darwin: Platform.MAC, linux: Platform.LINUX }[target];
  require('electron'); // Ensure the matching development runtime is installed.
  await build({ targets: platform.createTarget('dir'), publish: 'never' });
};
