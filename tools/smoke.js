// Only loaded by the development build, never included in the packaged app.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { app } = require('electron');
const { createSamples } = require('./samples');

async function run(win, batch, record) {
  const temp = app.getPath('userData');
  const view = win.webContents;
  const media = path.resolve(__dirname, '../docs/media');
  const files = await createSamples(path.join(temp, '示例 PDF'));
  assert.ok(batch.gs, 'Install Ghostscript for the app test.');
  console.log('Using', batch.gs);
  const frames = [];
  const draw = () => view.executeJavaScript(
    'document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))'
  );
  async function capture(name, ticks) {
    await draw();
    const image = await view.capturePage(undefined, { stayHidden: true });
    assert.ok(!image.isEmpty());
    const png = image.resize({ width: 800, height: 560 }).toPNG();
    const file = path.join(temp, name + '.png');
    await fs.writeFile(file, png);
    if (record && ['select', 'progress', 'complete'].includes(name)) {
      await fs.writeFile(path.join(media, 'preview-' + name + '.png'), png);
    }
    frames.push({ name, ticks });
  }

  await capture('select', 5);
  assert.equal(await view.executeJavaScript("document.querySelector('#choose').innerText.trim()"), '选择 PDF');
  if (!record) {
    // Simulate an absent installation in this test window only.
    const inspect = expression => view.executeJavaScript(expression);
    const probe = batch.detect.bind(batch);
    batch.detect = () => probe(async () => null);
    await batch.detect();
    await capture('missing-ghostscript', 0);
    assert.ok(await inspect("document.querySelector('#setup').open"));
    assert.equal(await inspect("document.querySelector('#download').hidden"), process.platform !== 'win32');
    await inspect("document.querySelector('#retry').onclick()");
    await draw();
    assert.equal(await inspect("document.querySelector('#setup-status').dataset.key"), 'unavailable');
    await inspect("document.querySelector('#dismiss').click()");
    await batch.add([files[0]]);
    await draw();
    assert.ok(await inspect("!document.querySelector('#setup').open && !document.querySelector('#missing').hidden && document.querySelector('#run').disabled"));
    await inspect("document.querySelector('#language').click(); document.querySelector('#guide').click()");
    assert.equal(await inspect("document.querySelector('#retry').innerText"), 'Check again');
    delete batch.detect;
    await inspect("document.querySelector('#retry').onclick()");
    await draw();
    assert.ok(await inspect("!document.querySelector('#setup').open && document.querySelector('#missing').hidden && !document.querySelector('#run').disabled"));
    assert.equal(batch.items.length, 1);
    await inspect("document.querySelector('#language').click()");
    batch.clear();
    await draw();
  }
  assert.equal(await batch.add([...files, files[0], 'ignored.txt']), 2);
  await capture('queue', 5);
  assert.equal(await view.executeJavaScript("document.querySelectorAll('.row').length"), 3);
  const notify = batch.notify;
  batch.notify = async () => {
    notify();
    if (batch.phase === 'running') {
      const index = batch.items.findIndex(item => item.status === 'running');
      await capture(['first', 'progress', 'last'][index], 3);
    }
  };
  await batch.start('balanced');
  batch.notify = notify;
  assert.deepEqual(batch.items.map(item => item.status), ['saved', 'saved', 'saved']);
  await capture('complete', 8);
  assert.equal(await view.executeJavaScript("document.querySelectorAll('.row.saved').length"), 3);
  for (const item of batch.items) {
    assert.ok(item.before > item.after);
    console.log(path.basename(item.input), item.before, item.after);
  }
  batch.clear();
  await draw();
  assert.equal(await view.executeJavaScript("document.querySelector('#welcome').hidden"), false);
  if (record) {
    // Hold real UI frames for readability. These durations are not benchmarks.
    const entries = frames.flatMap(({ name, ticks }) => Array(ticks).fill("file '" + name + ".png'"));
    await fs.writeFile(path.join(temp, 'frames.txt'), entries.join('\n'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', 'frames.txt',
      '-filter_complex', 'setpts=N/(2*TB),split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
      '-r', '2', '-loop', '0', path.join(media, 'preview.gif')], { cwd: temp, windowsHide: true });
  }
  console.log('Desktop checks passed. Captures:', temp);
}
module.exports = { run };
