'use strict';

const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { promisify } = require('node:util');

const run = promisify(execFile);
const resolutions = { small: 96, balanced: 150, quality: 300 };

function failure(code, message) {
  return Object.assign(new Error(message), { code });
}

function checkCancellation(signal) {
  if (signal?.aborted) throw failure('ABORT_ERR', 'Compression cancelled.');
}

async function findGhostscript() {
  const candidates = new Set();
  const env = { ...process.env };
  delete env.GS_OPTIONS;
  const windows = process.platform === 'win32';
  const names = windows ? ['gswin64c.exe', 'gswin32c.exe', 'gs.exe'] : ['gs'];
  function addDirectory(directory) {
    // Never run a relative path from the directory of a dropped document.
    if (directory && path.isAbsolute(directory)) {
      for (const name of names) candidates.add(path.join(directory, name));
    }
  }

  if (windows) {
    // Use the console binary directly so cancelling stops the actual worker.
    const scoop = process.env.SCOOP || path.join(os.homedir(), 'scoop');
    addDirectory(path.join(scoop, 'apps', 'ghostscript', 'current', 'bin'));
    for (const base of new Set([process.env.ProgramW6432, process.env.ProgramFiles, process.env['ProgramFiles(x86)']])) {
      if (!base || !path.isAbsolute(base)) continue;
      const root = path.join(base, 'gs');
      const versions = await fs.readdir(root).catch(() => []);
      versions.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
      for (const version of versions) {
        if (/^gs\d+(\.\d+)*$/i.test(version)) addDirectory(path.join(root, version, 'bin'));
      }
    }
  } else {
    for (const dir of ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']) addDirectory(dir);
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) addDirectory(dir.replace(/^"|"$/g, ''));

  for (const candidate of candidates) {
    try {
      await fs.access(candidate, fs.constants.X_OK);
      const { stdout } = await run(candidate, ['-P-', '-h'], { env, windowsHide: true, timeout: 4000 });
      if (/Ghostscript/i.test(stdout) && /\bpdfwrite\b/.test(stdout)) return candidate;
    } catch {
      // Missing, not executable or broken installation. Try the next one.
    }
  }
  return null;
}

function convert(gs, input, directory, dpi, signal) {
  const args = [
    '-q', '-P-', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-dPDFSTOPONERROR',
    '-sDEVICE=pdfwrite', '-dAutoRotatePages=/None', '-sstdout=%stderr', '-sOutputFile=result.pdf',
    ...['Color', 'Gray', 'Mono'].flatMap(type => [
      `-dDownsample${type}Images=true`,
      `-d${type}ImageResolution=${dpi}`,
      `-d${type}ImageDownsampleThreshold=1.0`,
      `-d${type}ImageDownsampleType=/${type === 'Mono' ? 'Subsample' : 'Bicubic'}`
    ]),
    '-'
  ];

  // A PDF on stdin is spooled by Ghostscript. Keep all scratch files in the
  // private working directory, even on cancellation. No user paths enter argv.
  const env = { ...process.env, TMPDIR: '.', TMP: '.', TEMP: '.' };
  delete env.GS_OPTIONS;
  return new Promise((resolve, reject) => {
    const child = spawn(gs, args, {
      cwd: directory, env, signal, windowsHide: true, stdio: [input.fd, 'ignore', 'pipe']
    });
    let launchError;
    let diagnostic = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { diagnostic = (diagnostic + chunk).slice(-1200); });
    // Abort emits 'error' before the process has released its file handles.
    child.on('error', error => { launchError = error; });
    child.once('close', code => {
      if (signal?.aborted) return reject(failure('ABORT_ERR', 'Compression cancelled.'));
      if (launchError) return reject(failure('GS_MISSING', launchError.message));
      if (code !== 0) return reject(failure('GS_FAILED', diagnostic.trim() || 'Ghostscript could not process this PDF.'));
      resolve();
    });
  });
}

async function resultSize(file) {
  // Do not offer a truncated output even if the process reports success.
  const pdf = await fs.open(file, 'r');
  try {
    const { size } = await pdf.stat();
    const tail = Buffer.alloc(Math.min(size, 64));
    await pdf.read(tail, 0, tail.length, size - tail.length);
    if (!/%%EOF\s*$/.test(tail.toString('latin1'))) {
      throw failure('GS_FAILED', 'Ghostscript produced an incomplete PDF.');
    }
    return size;
  } finally {
    await pdf.close();
  }
}

async function saveCopy(source, input, signal) {
  const { dir, name } = path.parse(input);
  for (let i = 1; ; i++) {
    checkCancellation(signal);
    const suffix = i === 1 ? '' : ` (${i})`;
    const output = path.join(dir, `shrink_${name}${suffix}.pdf`);
    try {
      // Exclusive creation also protects against another batch winning the race.
      await fs.copyFile(source, output, fs.constants.COPYFILE_EXCL);
      return output;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

async function compress(input, { gs, preset = 'balanced', signal } = {}) {
  checkCancellation(signal);
  if (!Object.hasOwn(resolutions, preset)) throw failure('INVALID_PRESET', 'Unknown compression preset.');
  if (!gs || !path.isAbsolute(gs)) throw failure('GS_MISSING', 'Ghostscript is unavailable.');
  if (typeof input !== 'string' || !path.isAbsolute(input) || !/\.pdf$/i.test(input) || !(await fs.stat(input)).isFile()) {
    throw failure('INVALID_PDF', 'Select a PDF file.');
  }

  const source = await fs.open(input, 'r');
  let work;
  try {
    const { size: before } = await source.stat();
    const header = Buffer.alloc(5);
    await source.read(header, 0, header.length, 0);
    if (header.toString() !== '%PDF-') throw failure('INVALID_PDF', 'Missing PDF signature.');

    work = await fs.mkdtemp(path.join(os.tmpdir(), 'shrink-shrimp-'));
    checkCancellation(signal);
    await convert(gs, source, work, resolutions[preset], signal);
    checkCancellation(signal);
    const result = path.join(work, 'result.pdf');
    const after = await resultSize(result);
    checkCancellation(signal);
    const output = after < before ? await saveCopy(result, input, signal) : null;
    return { output, before, after };
  } finally {
    await source.close();
    if (work) await fs.rm(work, { recursive: true, force: true, maxRetries: 3 });
  }
}

module.exports = { findGhostscript, compress };
