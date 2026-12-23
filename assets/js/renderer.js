const api = window.shrimp;
const get = id => document.getElementById(id);
const mac = api.platform === 'darwin';
const windows = api.platform === 'win32';
const setup = get('setup');
get('command').hidden = windows;
get('command').textContent = mac ? 'brew install ghostscript' : 'sudo apt install ghostscript';
get('download').hidden = !windows;
if (mac) {
  document.body.classList.add('mac');
  get('shortcut').textContent = '⌘ O';
}

let english = localStorage.getItem('language') === 'en';
let preset = localStorage.getItem('preset');
if (!['small', 'balanced', 'quality'].includes(preset)) preset = 'balanced';
let state;
let toastTimer;
const text = key => (copy[key] || copy.failed)[english ? 1 : 0];
const radios = [...document.querySelectorAll('input[name="preset"]')];

function formatSize(bytes) {
  if (bytes < 1000) return bytes + ' B';
  const index = Math.min(3, Math.floor(Math.log10(bytes) / 3));
  return Number((bytes / (1000 ** index)).toFixed(index === 1 ? 0 : 2)) + [' B', ' KB', ' MB', ' GB'][index];
}

function notify(key) {
  clearTimeout(toastTimer);
  get('toast').textContent = text(key);
  get('toast').hidden = false;
  toastTimer = setTimeout(() => { get('toast').hidden = true; }, 3200);
}

function language() {
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  document.querySelectorAll('[data-key]').forEach(el => { el.textContent = text(el.dataset.key); });
  get('language').title = english ? '切换到中文' : 'Switch to English';
  get('instructions').textContent = text(api.platform);
  get('dismiss').title = text('close');
  get('dismiss').setAttribute('aria-label', text('close'));
  get('toast').hidden = true;
  if (state) render(state);
}

function updateRow(row, item, editable) {
  const { status, id, name, before, after, savedAs } = item;
  const saved = status === 'saved';
  row.className = 'row ' + status;
  row.dataset.id = id;
  const filename = row.querySelector('.name');
  filename.textContent = name;
  filename.title = item.folder + (api.platform === 'win32' ? '\\' : '/') + name;
  row.querySelector('.size').textContent = formatSize(before) + (saved ? '  →  ' + formatSize(after) : '');
  const label = row.querySelector('.status');
  const rate = saved ? (1 - after / before) * 100 : 0;
  label.textContent = saved ? (rate < 0.1 ? '<0.1%' : rate > 99.9 ? '>99.9%' : '−' + Number(rate.toFixed(1)) + '%')
    : text(status === 'failed' ? item.error : status);
  const action = row.querySelector('button');
  action.disabled = !saved && !editable;
  action.style.visibility = action.disabled ? 'hidden' : 'visible';
  action.title = saved ? text('reveal') + ' · ' + savedAs : text('remove') + ' · ' + name;
  action.setAttribute('aria-label', action.title);
  action.querySelector('use').setAttribute('href', saved ? '#folder' : '#close');
  action.onclick = () => saved ? api.reveal(id) : api.remove(id);
}

function render(next) {
  const { items, available, phase } = next;
  const editable = phase === 'idle';
  const running = phase === 'running' || phase === 'stopping';
  const done = phase === 'done';
  const queue = get('queue');
  const list = get('list');
  state = next;
  get('welcome').hidden = items.length !== 0;
  queue.hidden = !items.length;
  queue.dataset.phase = phase;
  const warning = get('missing');
  if (!next.detecting) {
    if (available && setup.open) setup.close();
    if (!available && warning.hidden && !setup.open) setup.showModal();
    warning.hidden = available;
  }
  for (const id of ['detect', 'retry']) {
    get(id).disabled = next.detecting;
    get(id).textContent = text(next.detecting ? 'checking' : 'detect');
  }
  get('choose').disabled = !editable;
  radios.forEach(input => {
    input.checked = input.value === preset;
    input.disabled = !editable;
  });
  if (!items.length) {
    list.replaceChildren();
    return;
  }

  const total = items.reduce((sum, item) => sum + item.before, 0);
  const saved = items.filter(item => item.status === 'saved');
  const savings = saved.reduce((sum, item) => sum + item.before - item.after, 0);
  const failed = items.filter(item => item.status === 'failed').length;
  const cancelled = items.some(item => item.status === 'cancelled');
  const skipped = items.filter(item => item.status === 'skipped').length;
  const completed = saved.length + failed + skipped;
  get('summary').textContent = text(cancelled ? 'stopped' : phase);
  get('total').textContent = items.length + (english ? (items.length === 1 ? ' file' : ' files') : ' 个文件') + '  ·  ' + formatSize(total);
  get('add').hidden = !editable;
  get('clear').hidden = !editable;
  get('run').hidden = !editable;
  get('run').disabled = !available || next.detecting;
  get('stop').hidden = !running;
  get('stop').disabled = phase === 'stopping';
  get('again').hidden = !done;
  get('progress').hidden = !running;
  get('progress').max = items.length;
  get('progress').value = completed;
  let note = text('readyHint');
  if (running) note = (completed + 1) + ' / ' + items.length;
  if (done) {
    const parts = [english ? saved.length + ' saved' : '已保存 ' + saved.length + ' 份'];
    if (savings) parts.push((english ? 'Space saved ' : '节省 ') + formatSize(savings));
    if (skipped) parts.push(english ? skipped + ' skipped' : '跳过 ' + skipped + ' 份');
    if (failed) parts.push(english ? failed + ' failed' : '失败 ' + failed + ' 份');
    note = parts.join('  ·  ');
  }
  get('note').textContent = note;

  const rows = new Map([...list.children].map(row => [Number(row.dataset.id), row]));
  for (const item of items) {
    const row = rows.get(item.id) || get('row').content.firstElementChild.cloneNode(true);
    rows.delete(item.id);
    updateRow(row, item, editable);
    if (!row.parentNode) list.append(row);
    if (item.status === 'running') row.scrollIntoView({ block: 'nearest' });
  }
  rows.forEach(row => row.remove());
}

async function addFiles(files) {
  if (state?.phase !== 'idle') return;
  const ignored = files ? await api.drop(files) : await api.pick();
  if (ignored) notify('ignored');
}

get('language').onclick = () => {
  english = !english;
  localStorage.setItem('language', english ? 'en' : 'zh-CN');
  language();
};
radios.forEach(input => {
  input.onchange = () => {
    preset = input.value;
    localStorage.setItem('preset', preset);
  };
});
get('choose').onclick = get('add').onclick = () => addFiles();
get('clear').onclick = get('again').onclick = () => api.clear();
get('run').onclick = () => api.start(preset);
get('stop').onclick = () => api.stop();
get('guide').onclick = () => setup.showModal();
get('download').onclick = () => api.openGhostscriptDownload();
get('detect').onclick = get('retry').onclick = async () => {
  const status = get('setup-status');
  status.textContent = text('checking');
  const found = await api.detect();
  status.dataset.key = found ? 'afterInstall' : 'unavailable';
  status.textContent = text(status.dataset.key);
  if (found) notify('ready');
  else if (!setup.open) setup.showModal();
};
window.addEventListener('keydown', event => {
  if (!setup.open && (mac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === 'o') {
    event.preventDefault();
    addFiles();
  }
});
window.addEventListener('dragover', event => {
  event.preventDefault();
  const allow = !setup.open && state?.phase === 'idle' && event.dataTransfer.types.includes('Files');
  event.dataTransfer.dropEffect = allow ? 'copy' : 'none';
  get('drag').hidden = !allow;
});
window.addEventListener('dragleave', event => {
  if (!event.relatedTarget) get('drag').hidden = true;
});
window.addEventListener('drop', event => {
  event.preventDefault();
  get('drag').hidden = true;
  const files = [...event.dataTransfer.files];
  if (!setup.open && files.length) addFiles(files);
});
window.addEventListener('unhandledrejection', () => notify('unexpected'));

language();
api.subscribe(render);
api.snapshot().then(render);
