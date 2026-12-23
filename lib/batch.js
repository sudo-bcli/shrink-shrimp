const { stat } = require('node:fs/promises');
const path = require('node:path');
const { compress, findGhostscript } = require('./compress');

class Batch {
  constructor(onChange) {
    this.notify = onChange;
    this.items = [];
    this.nextId = 1;
    this.phase = 'idle';
    this.gs = undefined;
    this.checking = false;
  }

  snapshot() {
    return {
      available: Boolean(this.gs), detecting: this.gs === undefined || this.checking,
      phase: this.phase,
      items: this.items.map(({ id, input, status, before, after, output, error }) => ({
        id, status, before, after, error, name: path.basename(input),
        folder: path.dirname(input), savedAs: output && path.basename(output)
      }))
    };
  }

  async detect(find = findGhostscript) {
    if (this.controller || this.checking) return;
    this.checking = true;
    this.notify();
    try {
      this.gs = (await find()) || null;
      return Boolean(this.gs);
    } catch {
      // A failed system probe must still allow the user to retry.
      this.gs = null;
      return false;
    } finally {
      this.checking = false;
      this.notify();
    }
  }

  async add(paths) {
    if (this.phase !== 'idle' || !Array.isArray(paths)) return;
    this.phase = 'adding';
    this.notify();
    let ignored = 0;
    const key = name => process.platform === 'win32' ? name.toLowerCase() : name;
    const seen = new Set(this.items.map(item => key(item.input)));
    try {
      for (const input of paths) {
        if (typeof input !== 'string' || !path.isAbsolute(input)
          || path.extname(input).toLowerCase() !== '.pdf' || seen.has(key(input))) {
          ignored++;
          continue;
        }
        const info = await stat(input).catch(() => null);
        if (!info?.isFile()) {
          ignored++;
          continue;
        }
        this.items.push({ id: this.nextId++, input, before: info.size, status: 'waiting' });
        seen.add(key(input));
      }
    } finally {
      this.phase = 'idle';
      this.notify();
    }
    return ignored;
  }

  remove(id) {
    if (this.phase !== 'idle') return;
    this.items = this.items.filter(item => item.id !== id);
    this.notify();
  }

  clear() {
    if (!['idle', 'done'].includes(this.phase)) return;
    this.items = [];
    this.phase = 'idle';
    this.notify();
  }

  async start(preset) {
    if (this.phase !== 'idle' || this.checking || !this.gs || !this.items.length ||
        !['small', 'balanced', 'quality'].includes(preset)) return;
    this.phase = 'running';
    this.controller = new AbortController();
    const { signal } = this.controller;
    try {
      for (const item of this.items) {
        // If Ghostscript went away mid-batch, resume only the unprocessed files.
        if (item.status !== 'waiting') continue;
        if (signal.aborted) {
          item.status = 'cancelled';
          continue;
        }
        item.status = 'running';
        await this.notify();
        try {
          const result = await compress(item.input, { gs: this.gs, preset, signal });
          Object.assign(item, result);
          item.status = result.output ? 'saved' : 'skipped';
        } catch (error) {
          if (signal.aborted || error.code === 'ABORT_ERR') item.status = 'cancelled';
          else if (error.code === 'GS_MISSING') {
            item.status = 'waiting';
            this.gs = null;
            break;
          } else {
            item.status = 'failed';
            item.error = error.code || 'GS_FAILED';
          }
        }
      }
    } finally {
      this.controller = null;
      this.phase = this.gs ? 'done' : 'idle';
      this.notify();
    }
  }

  stop() {
    if (this.phase !== 'running') return;
    this.phase = 'stopping';
    this.controller.abort();
    this.notify();
  }
}

module.exports = { Batch };
