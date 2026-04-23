
const DEFAULT_SETTINGS = {
  readJp: true,
  readTarget: true,
  jpRepeat: 1,
  thinkingSec: 5,
  speakingSec: 3,
  targetRepeat: 3,
  targetGapSec: 0.3,
  nextDelaySec: 2,
  speechRate: 1.0,
  perQuestionRepeat: 1,
  randomMode: false,
  repeatMode: false,
  hideAnswerInitially: true,
  showExplanation: true,
  preferAudioFiles: true,
  fallbackToSpeech: true,
  resumeFromMemory: true,
  strictAudioMode: true,
  retryFailedAudio: true,
  targetLang: 'en'
};

const TARGET_LANGS = {
  en: { label: '英語', field: 'en', audioField: 'enAudio', voicePrefix: 'en', locale: 'en-US' },
  id: { label: 'インドネシア語', field: 'id', audioField: 'idAudio', voicePrefix: 'id', locale: 'id-ID' },
  de: { label: 'ドイツ語', field: 'de', audioField: 'deAudio', voicePrefix: 'de', locale: 'de-DE' },
  ko: { label: '韓国語', field: 'ko', audioField: 'koAudio', voicePrefix: 'ko', locale: 'ko-KR' }
};

const SAMPLE_DATASET_ID = 'sample_builtin';
const SAMPLE_CSV_URL = 'problems.csv';
const DB_NAME = 'waei_complete_app_db_korean_v1';
const DB_VERSION = 1;
const DATASET_STORE = 'datasets';
const AUDIO_STORE = 'audioFiles';

let db = null;
let settings = loadSettings();
let activeDatasetId = loadActiveDatasetId();
let currentFolderFilter = loadFolderFilter();
let currentDataset = null;
let problems = [];
let displayOrder = [];
let currentOrderIndex = 0;
let revealed = false;
let isPlaying = false;
let isPaused = false;
let playbackToken = 0;
let activeTimeout = null;
let currentAudio = null;

const els = {
  screenPractice: document.getElementById('screenPractice'),
  screenList: document.getElementById('screenList'),
  screenSettings: document.getElementById('screenSettings'),
  tabPractice: document.getElementById('tabPractice'),
  tabList: document.getElementById('tabList'),
  tabSettings: document.getElementById('tabSettings'),
  practiceFolderSelect: document.getElementById('practiceFolderSelect'),
  listFolderSelect: document.getElementById('listFolderSelect'),
  targetLang: document.getElementById('targetLang'),
  datasetButtonsPractice: document.getElementById('datasetButtonsPractice'),
  datasetButtonsList: document.getElementById('datasetButtonsList'),
  datasetManager: document.getElementById('datasetManager'),
  folderPathInput: document.getElementById('folderPathInput'),
  datasetFileInput: document.getElementById('datasetFileInput'),
  loadSampleBtn: document.getElementById('loadSampleBtn'),
  progressText: document.getElementById('progressText'),
  phaseBadge: document.getElementById('phaseBadge'),
  progressBar: document.getElementById('progressBar'),
  problemSlider: document.getElementById('problemSlider'),
  sliderLabel: document.getElementById('sliderLabel'),
  jpText: document.getElementById('jpText'),
  answerLabel: document.getElementById('answerLabel'),
  answerText: document.getElementById('answerText'),
  exText: document.getElementById('exText'),
  jpAudioStatus: document.getElementById('jpAudioStatus'),
  targetAudioStatus: document.getElementById('targetAudioStatus'),
  toggleAnswerBtn: document.getElementById('toggleAnswerBtn'),
  playBtn: document.getElementById('playBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  nextBtn: document.getElementById('nextBtn'),
  prevBtn: document.getElementById('prevBtn'),
  replayJpBtn: document.getElementById('replayJpBtn'),
  retryBtn: document.getElementById('retryBtn'),
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  problemList: document.getElementById('problemList'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  resetSettingsBtn: document.getElementById('resetSettingsBtn'),
  readJp: document.getElementById('readJp'),
  readTarget: document.getElementById('readTarget'),
  jpRepeat: document.getElementById('jpRepeat'),
  thinkingSec: document.getElementById('thinkingSec'),
  speakingSec: document.getElementById('speakingSec'),
  targetRepeat: document.getElementById('targetRepeat'),
  targetGapSec: document.getElementById('targetGapSec'),
  nextDelaySec: document.getElementById('nextDelaySec'),
  speechRate: document.getElementById('speechRate'),
  perQuestionRepeat: document.getElementById('perQuestionRepeat'),
  randomMode: document.getElementById('randomMode'),
  repeatMode: document.getElementById('repeatMode'),
  hideAnswerInitially: document.getElementById('hideAnswerInitially'),
  showExplanation: document.getElementById('showExplanation'),
  preferAudioFiles: document.getElementById('preferAudioFiles'),
  fallbackToSpeech: document.getElementById('fallbackToSpeech'),
  resumeFromMemory: document.getElementById('resumeFromMemory'),
  strictAudioMode: document.getElementById('strictAudioMode'),
  retryFailedAudio: document.getElementById('retryFailedAudio')
};

function escapeHtml(str) {
  return (str || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function clampInt(v, min, max, fallback) {
  let n = parseInt(v, 10);
  if (Number.isNaN(n)) n = fallback;
  return Math.max(min, Math.min(max, n));
}
function clampNumber(v, min, max, fallback) {
  let n = parseFloat(v);
  if (Number.isNaN(n)) n = fallback;
  return Math.max(min, Math.min(max, n));
}
function sleep(ms) {
  return new Promise(resolve => {
    activeTimeout = setTimeout(resolve, ms);
  });
}
function clearTimers() {
  if (activeTimeout) clearTimeout(activeTimeout);
  activeTimeout = null;
}
async function countdown(seconds) {
  const sec = Number(seconds) || 0;
  if (sec <= 0) return;
  await sleep(sec * 1000);
}
function normalizeFolderPath(value) {
  let v = (value || '').trim();
  v = v.replace(/\\/g, '/');
  v = v.replace(/\s*\/\s*/g, '/');
  v = v.replace(/\/+/g, '/');
  v = v.replace(/^\/|\/$/g, '');
  return v || '未分類';
}
function datasetFolder(dataset) {
  return normalizeFolderPath(dataset?.folder || '未分類');
}
function normalizeFileName(name) {
  return (name || '').trim().toLowerCase();
}
function getMemoryKey(id) {
  return `waei_complete_position_korean_${id}`;
}
function saveActiveDatasetId() {
  localStorage.setItem('waei_complete_active_dataset_korean', activeDatasetId);
}
function loadActiveDatasetId() {
  return localStorage.getItem('waei_complete_active_dataset_korean') || SAMPLE_DATASET_ID;
}
function saveFolderFilter() {
  localStorage.setItem('waei_complete_folder_filter_korean', currentFolderFilter);
}
function loadFolderFilter() {
  return localStorage.getItem('waei_complete_folder_filter_korean') || '__all__';
}
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('waei_complete_settings_korean') || '{}');
    const merged = { ...DEFAULT_SETTINGS, ...saved };
    if (!TARGET_LANGS[merged.targetLang]) merged.targetLang = 'en';
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
function saveSettings() {
  localStorage.setItem('waei_complete_settings_korean', JSON.stringify(settings));
}
function saveCurrentPosition() {
  if (activeDatasetId && settings.resumeFromMemory) {
    localStorage.setItem(getMemoryKey(activeDatasetId), String(currentOrderIndex));
  }
}
function loadSavedPosition(datasetId) {
  const v = Number(localStorage.getItem(getMemoryKey(datasetId)));
  return Number.isInteger(v) && v >= 0 ? v : 0;
}
function getLangConfig(code) {
  return TARGET_LANGS[code] || TARGET_LANGS.en;
}
function getTargetText(problem) {
  const conf = getLangConfig(settings.targetLang);
  const text = problem?.[conf.field];
  if (text && text.trim()) return text.trim();
  return (problem?.en || '').trim();
}
function getTargetAudio(problem) {
  const conf = getLangConfig(settings.targetLang);
  const text = problem?.[conf.audioField];
  if (text && text.trim()) return text.trim();
  return (problem?.enAudio || '').trim();
}
function updateLanguageUI() {
  const conf = getLangConfig(settings.targetLang);
  els.answerLabel.textContent = conf.label;
}
function applySettingsToForm() {
  Object.keys(DEFAULT_SETTINGS).forEach(key => {
    if (!els[key]) return;
    if (typeof DEFAULT_SETTINGS[key] === 'boolean') {
      els[key].checked = settings[key];
    } else {
      els[key].value = settings[key];
    }
  });
  updateLanguageUI();
}
function readSettingsFromForm() {
  settings = {
    readJp: els.readJp.checked,
    readTarget: els.readTarget.checked,
    jpRepeat: clampInt(els.jpRepeat.value, 1, 5, 1),
    thinkingSec: clampNumber(els.thinkingSec.value, 0, 60, 5),
    speakingSec: clampNumber(els.speakingSec.value, 0, 60, 3),
    targetRepeat: clampInt(els.targetRepeat.value, 1, 10, 3),
    targetGapSec: clampNumber(els.targetGapSec.value, 0, 10, 0.3),
    nextDelaySec: clampNumber(els.nextDelaySec.value, 0, 30, 2),
    speechRate: clampNumber(els.speechRate.value, 0.5, 1.5, 1.0),
    perQuestionRepeat: clampInt(els.perQuestionRepeat.value, 1, 20, 1),
    randomMode: els.randomMode.checked,
    repeatMode: els.repeatMode.checked,
    hideAnswerInitially: els.hideAnswerInitially.checked,
    showExplanation: els.showExplanation.checked,
    preferAudioFiles: els.preferAudioFiles.checked,
    fallbackToSpeech: els.fallbackToSpeech.checked,
    resumeFromMemory: els.resumeFromMemory.checked,
    strictAudioMode: els.strictAudioMode.checked,
    retryFailedAudio: els.retryFailedAudio.checked,
    targetLang: TARGET_LANGS[els.targetLang.value] ? els.targetLang.value : 'en'
  };
  saveSettings();
  applySettingsToForm();
  buildDisplayOrder();
  renderCurrentProblem();
  renderList(els.searchInput.value || '');
}
function switchTab(name) {
  const mapping = {
    practice: [els.screenPractice, els.tabPractice],
    list: [els.screenList, els.tabList],
    settings: [els.screenSettings, els.tabSettings]
  };
  [els.screenPractice, els.screenList, els.screenSettings].forEach(el => el.classList.remove('active'));
  [els.tabPractice, els.tabList, els.tabSettings].forEach(el => el.classList.remove('active'));
  mapping[name][0].classList.add('active');
  mapping[name][1].classList.add('active');
}
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(DATASET_STORE)) {
        database.createObjectStore(DATASET_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(AUDIO_STORE)) {
        database.createObjectStore(AUDIO_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function tx(store, mode='readonly') {
  return db.transaction(store, mode).objectStore(store);
}
function getAllDatasets() {
  return new Promise((resolve, reject) => {
    const req = tx(DATASET_STORE).getAll();
    req.onsuccess = () => resolve((req.result || []).map(ds => ({ ...ds, folder: datasetFolder(ds) })));
    req.onerror = () => reject(req.error);
  });
}
function getDataset(id) {
  return new Promise((resolve, reject) => {
    const req = tx(DATASET_STORE).get(id);
    req.onsuccess = () => resolve(req.result ? { ...req.result, folder: datasetFolder(req.result) } : null);
    req.onerror = () => reject(req.error);
  });
}
function putDataset(dataset) {
  const normalized = { ...dataset, folder: datasetFolder(dataset) };
  return new Promise((resolve, reject) => {
    const req = tx(DATASET_STORE, 'readwrite').put(normalized);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
function deleteDatasetRecord(id) {
  return new Promise((resolve, reject) => {
    const req = tx(DATASET_STORE, 'readwrite').delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
function putAudioBlob(key, blob) {
  return new Promise((resolve, reject) => {
    const req = tx(AUDIO_STORE, 'readwrite').put({ key, blob });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
function getAudioBlob(key) {
  return new Promise((resolve, reject) => {
    const req = tx(AUDIO_STORE).get(key);
    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
    req.onerror = () => reject(req.error);
  });
}
function deleteAudioBlob(key) {
  return new Promise((resolve, reject) => {
    const req = tx(AUDIO_STORE, 'readwrite').delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
function csvToProblems(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '"' && inQuotes && n === '"') {
      cell += '"';
      i++;
    } else if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !inQuotes) {
      if (c === '\r' && n === '\n') i++;
      row.push(cell);
      if (row.some(v => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some(v => v !== '')) rows.push(row);
  }
  if (!rows.length) return [];

  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).map((r, idx) => {
    const item = {};
    headers.forEach((h, i) => item[h] = (r[i] || '').trim());
    return {
      idNum: idx + 1,
      jp: item.jp || '',
      en: item.en || '',
      id: item.id || '',
      de: item.de || '',
      ko: item.ko || '',
      ex: item.ex || '',
      jpAudio: item.jpAudio || '',
      enAudio: item.enAudio || '',
      idAudio: item.idAudio || '',
      deAudio: item.deAudio || '',
      koAudio: item.koAudio || '',
      status: item.status || '未記録'
    };
  }).filter(p => p.jp || p.en || p.id || p.de || p.ko);
}
function shouldShowDatasetInFolder(dataset) {
  const folder = datasetFolder(dataset);
  if (currentFolderFilter === '__all__') return true;
  if (currentFolderFilter === '__root__') return folder === '未分類';
  return folder === currentFolderFilter || folder.startsWith(currentFolderFilter + '/');
}
function groupDatasetsByFolder(datasets) {
  const map = new Map();
  datasets.forEach(ds => {
    const folder = datasetFolder(ds);
    if (!map.has(folder)) map.set(folder, []);
    map.get(folder).push(ds);
  });
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'ja'));
}
async function renderFolderSelectors() {
  const datasets = await getAllDatasets();
  const folderSet = new Set(['未分類']);
  datasets.forEach(ds => folderSet.add(datasetFolder(ds)));
  const folders = Array.from(folderSet).sort((a, b) => a.localeCompare(b, 'ja'));

  const options = [{ value: '__all__', label: 'すべてのフォルダ' }];
  folders.forEach(folder => {
    options.push({
      value: folder === '未分類' ? '__root__' : folder,
      label: folder
    });
  });

  [els.practiceFolderSelect, els.listFolderSelect].forEach(select => {
    select.innerHTML = '';
    options.forEach(opt => {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.label;
      if (opt.value === currentFolderFilter) option.selected = true;
      select.appendChild(option);
    });
  });
}
async function renderDatasetButtons() {
  const datasets = (await getAllDatasets()).filter(shouldShowDatasetInFolder);
  [els.datasetButtonsPractice, els.datasetButtonsList].forEach(container => {
    container.innerHTML = '';
    if (!datasets.length) {
      const note = document.createElement('div');
      note.className = 'small-note';
      note.textContent = 'このフォルダには問題集がありません。';
      container.appendChild(note);
      return;
    }
    datasets.forEach(ds => {
      const btn = document.createElement('button');
      btn.className = 'dataset-btn' + (ds.id === activeDatasetId ? ' active' : '');
      const prefix = datasetFolder(ds) === '未分類' ? '' : `${datasetFolder(ds)} / `;
      btn.textContent = `${prefix}${ds.name} (${(ds.problems || []).length})`;
      btn.addEventListener('click', () => setActiveDataset(ds.id));
      container.appendChild(btn);
    });
  });
}
async function renderDatasetManager() {
  const datasets = await getAllDatasets();
  const groups = groupDatasetsByFolder(datasets);
  els.datasetManager.innerHTML = '';

  groups.forEach(([folder, items]) => {
    const details = document.createElement('details');
    details.className = 'folder-group';
    details.open = currentFolderFilter === '__all__'
      || currentFolderFilter === folder
      || (currentFolderFilter !== '__root__' && folder.startsWith(currentFolderFilter + '/'));

    const totalProblems = items.reduce((sum, ds) => sum + ((ds.problems || []).length), 0);
    details.innerHTML = `
      <summary>
        <span class="folder-title">${escapeHtml(folder)}</span>
        <span class="folder-meta">${items.length} 問題集 / ${totalProblems} 問</span>
      </summary>
    `;

    const body = document.createElement('div');
    body.className = 'folder-body';

    items.sort((a, b) => a.name.localeCompare(b.name, 'ja')).forEach(ds => {
      const row = document.createElement('div');
      row.className = 'dataset-row';
      const savedPos = loadSavedPosition(ds.id) + 1;
      row.innerHTML = `
        <div class="dataset-meta">
          <div class="dataset-name">${escapeHtml(ds.name)}</div>
          <div class="dataset-sub">問題数: ${(ds.problems || []).length} / 音声数: ${(ds.audioKeys || []).length} / 前回位置: ${savedPos}</div>
        </div>
        <div class="row gap wrap">
          <button data-activate="${ds.id}" class="${ds.id === activeDatasetId ? 'primary' : ''}">この問題集を使う</button>
          ${ds.id === SAMPLE_DATASET_ID ? '' : `<button data-move="${ds.id}">移動</button><button data-delete="${ds.id}" class="danger-btn">削除</button>`}
        </div>
      `;
      body.appendChild(row);
    });

    details.appendChild(body);
    els.datasetManager.appendChild(details);
  });
}
function buildDisplayOrder() {
  displayOrder = problems.map((_, i) => i);
  if (settings.randomMode) {
    for (let i = displayOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [displayOrder[i], displayOrder[j]] = [displayOrder[j], displayOrder[i]];
    }
  }
  currentOrderIndex = Math.max(0, Math.min(currentOrderIndex, Math.max(0, displayOrder.length - 1)));
  updateSlider();
}
function currentProblem() {
  if (!problems.length) return null;
  return problems[displayOrder[currentOrderIndex]];
}
function updateSlider() {
  const max = Math.max(1, displayOrder.length);
  els.problemSlider.min = 1;
  els.problemSlider.max = max;
  els.problemSlider.value = Math.min(max, currentOrderIndex + 1);
  els.sliderLabel.textContent = `問題 ${Math.min(max, currentOrderIndex + 1)} に移動`;
}
function updatePhase(text) {
  els.phaseBadge.textContent = text;
}
async function ensureFolderFilterContainsActiveDataset() {
  const ds = await getDataset(activeDatasetId);
  if (!ds) return;
  if (!shouldShowDatasetInFolder(ds)) {
    currentFolderFilter = datasetFolder(ds) === '未分類' ? '__root__' : datasetFolder(ds);
    saveFolderFilter();
  }
}
async function setActiveDataset(id) {
  const ds = await getDataset(id);
  if (!ds) return;

  stopPlayback(false);
  activeDatasetId = id;
  saveActiveDatasetId();
  currentDataset = ds;
  problems = ds.problems || [];
  currentOrderIndex = settings.resumeFromMemory ? loadSavedPosition(id) : 0;
  buildDisplayOrder();

  await ensureFolderFilterContainsActiveDataset();
  await renderFolderSelectors();
  await renderDatasetButtons();
  await renderDatasetManager();
  renderCurrentProblem();
  renderList(els.searchInput.value || '');
}
async function deleteDataset(id) {
  if (id === SAMPLE_DATASET_ID) {
    alert('内蔵サンプルは削除できません。');
    return;
  }
  const ds = await getDataset(id);
  if (!ds) return;

  if (Array.isArray(ds.audioKeys)) {
    for (const key of ds.audioKeys) {
      await deleteAudioBlob(key);
    }
  }
  await deleteDatasetRecord(id);
  localStorage.removeItem(getMemoryKey(id));

  if (activeDatasetId === id) {
    await setActiveDataset(SAMPLE_DATASET_ID);
  } else {
    await renderFolderSelectors();
    await renderDatasetButtons();
    await renderDatasetManager();
  }
}
async function moveDatasetToFolder(id) {
  const ds = await getDataset(id);
  if (!ds) return;
  const next = prompt('移動先フォルダを入力してください。例: 外来/英作文', datasetFolder(ds));
  if (next === null) return;
  ds.folder = normalizeFolderPath(next);
  await putDataset(ds);
  await renderFolderSelectors();
  await renderDatasetButtons();
  await renderDatasetManager();
}
function renderAnswer() {
  const p = currentProblem();
  if (!p) return;
  const answer = getTargetText(p);
  if (revealed) {
    els.answerText.textContent = answer || '';
    els.toggleAnswerBtn.textContent = '答えを隠す';
  } else {
    els.answerText.textContent = '*****';
    els.toggleAnswerBtn.textContent = '答えを見る';
  }
}
function renderCurrentProblem() {
  const p = currentProblem();
  updateLanguageUI();

  if (!p) {
    els.jpText.textContent = '問題がありません。';
    els.answerText.textContent = '';
    els.exText.textContent = '';
    els.progressText.textContent = '問題 0 / 0';
    els.progressBar.style.width = '0%';
    els.jpAudioStatus.textContent = '日本語音声: -';
    els.targetAudioStatus.textContent = `${getLangConfig(settings.targetLang).label}音声: -`;
    updateSlider();
    updatePhase('待機中');
    return;
  }

  els.progressText.textContent = `問題 ${currentOrderIndex + 1} / ${displayOrder.length}`;
  els.progressBar.style.width = `${((currentOrderIndex + 1) / displayOrder.length) * 100}%`;
  els.jpText.textContent = p.jp || '';
  revealed = !settings.hideAnswerInitially;
  renderAnswer();
  els.exText.textContent = settings.showExplanation ? (p.ex || '') : '非表示';
  els.jpAudioStatus.textContent = `日本語音声: ${p.jpAudio || 'なし'}`;
  els.targetAudioStatus.textContent = `${getLangConfig(settings.targetLang).label}音声: ${getTargetAudio(p) || 'なし'}`;
  updateSlider();
  saveCurrentPosition();
}
function renderList(filter='') {
  const q = filter.trim().toLowerCase();
  const targetLabel = getLangConfig(settings.targetLang).label;
  els.problemList.innerHTML = '';

  const note = document.createElement('div');
  note.className = 'small-note';
  note.textContent = currentDataset
    ? `表示中の問題集: ${datasetFolder(currentDataset)} / ${currentDataset.name}`
    : '表示中の問題集: なし';
  els.problemList.appendChild(note);

  problems.forEach((p, idx) => {
    const answer = getTargetText(p);
    const hit = !q
      || (p.jp || '').toLowerCase().includes(q)
      || (p.en || '').toLowerCase().includes(q)
      || (p.id || '').toLowerCase().includes(q)
      || (p.de || '').toLowerCase().includes(q)
      || (p.ko || '').toLowerCase().includes(q)
      || (p.ex || '').toLowerCase().includes(q);

    if (!hit) return;

    const item = document.createElement('div');
    item.className = 'list-item';
    item.innerHTML = `
      <div class="list-item-header"><strong>問題 ${idx + 1}</strong><span>${escapeHtml(p.status || '未記録')}</span></div>
      <div class="list-item-jp">${escapeHtml(p.jp)}</div>
      <div class="list-item-en">${escapeHtml(answer)}</div>
      <div class="small-note">日本語音声: ${escapeHtml(p.jpAudio || 'なし')}</div>
      <div class="small-note">${escapeHtml(targetLabel)}音声: ${escapeHtml(getTargetAudio(p) || 'なし')}</div>
      <div class="row gap wrap" style="margin-top:8px;">
        <button data-jump="${idx}">この問題へ</button>
        <button data-status="${idx}:できた">できた</button>
        <button data-status="${idx}:少し迷った">少し迷った</button>
        <button data-status="${idx}:できなかった">できなかった</button>
      </div>
    `;
    els.problemList.appendChild(item);
  });
}
function stopCurrentAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); } catch {}
    try { currentAudio.src = ''; } catch {}
    currentAudio = null;
  }
}
function stopPlayback(resetPause=true) {
  isPlaying = false;
  if (resetPause) isPaused = false;
  playbackToken += 1;
  clearTimers();
  speechSynthesis.cancel();
  stopCurrentAudio();
  updatePhase(resetPause ? '停止中' : '切替中');
}
function pausePlayback() {
  isPlaying = false;
  isPaused = true;
  playbackToken += 1;
  clearTimers();
  speechSynthesis.cancel();
  stopCurrentAudio();
  updatePhase('一時停止');
}
function getVoice(prefix) {
  const voices = speechSynthesis.getVoices();
  const p = (prefix || '').toLowerCase();
  return voices.find(v => v.lang && v.lang.toLowerCase().startsWith(p)) || null;
}
async function speakText(text, voicePrefix, locale, token) {
  if (!text || token !== playbackToken) return false;
  return await new Promise(resolve => {
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = settings.speechRate;
    utt.lang = locale;
    const voice = getVoice(voicePrefix);
    if (voice) utt.voice = voice;
    utt.onend = () => resolve(true);
    utt.onerror = () => resolve(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(utt);
  });
}
async function playAudioBlob(blob, token) {
  if (!blob || token !== playbackToken) return false;
  return await new Promise(resolve => {
    stopCurrentAudio();
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    currentAudio = audio;
    audio.preload = 'auto';
    audio.src = url;
    audio.playbackRate = settings.speechRate;

    let finished = false;
    const cleanup = ok => {
      if (finished) return;
      finished = true;
      try { audio.pause(); } catch {}
      URL.revokeObjectURL(url);
      if (currentAudio === audio) currentAudio = null;
      resolve(ok);
    };

    audio.onended = () => cleanup(true);
    audio.onerror = () => cleanup(false);
    audio.play().catch(() => cleanup(false));
  });
}
async function playNamedAudio(fileName, token) {
  if (!currentDataset || !fileName || token !== playbackToken) return false;
  const key = `${currentDataset.id}::${normalizeFileName(fileName)}`;
  const blob = await getAudioBlob(key);
  if (!blob) return false;
  let ok = await playAudioBlob(blob, token);
  if (!ok && settings.retryFailedAudio && token === playbackToken) {
    await countdown(0.2);
    ok = await playAudioBlob(blob, token);
  }
  return ok;
}
async function speakOrPlay(fileName, text, voicePrefix, locale, token) {
  if (token !== playbackToken) return false;
  let triedFile = false;
  let ok = false;

  if (settings.preferAudioFiles && fileName) {
    triedFile = true;
    ok = await playNamedAudio(fileName, token);
  }
  if (settings.strictAudioMode && triedFile) return ok;
  if (!ok && settings.fallbackToSpeech && text) {
    ok = await speakText(text, voicePrefix, locale, token);
  }
  return ok;
}
async function speakOrPlayRepeated(fileName, text, voicePrefix, locale, times, gapSec, token) {
  for (let i = 0; i < times; i++) {
    if (!isPlaying || isPaused || token !== playbackToken) break;
    const ok = await speakOrPlay(fileName, text, voicePrefix, locale, token);
    if (!ok && settings.retryFailedAudio && token === playbackToken) {
      await countdown(0.25);
      await speakOrPlay(fileName, text, voicePrefix, locale, token);
    }
    if (i < times - 1) {
      await countdown(gapSec);
      await countdown(0.1);
    }
  }
}
async function replayJapaneseOnly() {
  const p = currentProblem();
  if (!p || !settings.readJp) return;
  const token = ++playbackToken;
  isPlaying = true;
  isPaused = false;
  updatePhase('日本語再生');
  await speakOrPlayRepeated(p.jpAudio, p.jp, 'ja', 'ja-JP', settings.jpRepeat, 0.15, token);
  isPlaying = false;
  updatePhase('停止中');
}
async function runCurrentProblem(token) {
  const p = currentProblem();
  if (!p) return;
  const conf = getLangConfig(settings.targetLang);
  const answer = getTargetText(p);
  const answerAudio = getTargetAudio(p);
  const repeatCount = Math.max(1, Number(settings.perQuestionRepeat) || 1);

  for (let r = 0; r < repeatCount; r++) {
    if (!isPlaying || isPaused || token !== playbackToken) break;
    renderCurrentProblem();

    if (settings.readJp) {
      updatePhase(`日本語再生 ${r + 1}/${repeatCount}`);
      await speakOrPlayRepeated(p.jpAudio, p.jp, 'ja', 'ja-JP', settings.jpRepeat, 0.15, token);
    }
    if (!isPlaying || isPaused || token !== playbackToken) break;

    updatePhase(`考える時間 ${r + 1}/${repeatCount}`);
    await countdown(settings.thinkingSec);
    if (!isPlaying || isPaused || token !== playbackToken) break;

    updatePhase(`発話時間 ${r + 1}/${repeatCount}`);
    await countdown(settings.speakingSec);
    if (!isPlaying || isPaused || token !== playbackToken) break;

    revealed = true;
    renderAnswer();

    if (settings.readTarget) {
      updatePhase(`${conf.label}再生 ${r + 1}/${repeatCount}`);
      await speakOrPlayRepeated(answerAudio, answer, conf.voicePrefix, conf.locale, settings.targetRepeat, settings.targetGapSec, token);
    }
    if (!isPlaying || isPaused || token !== playbackToken) break;

    if (r < repeatCount - 1) {
      updatePhase(`同じ問題を繰り返し ${r + 1}/${repeatCount}`);
      await countdown(settings.nextDelaySec);
    }
  }
}
function moveNextInternal() {
  if (currentOrderIndex < displayOrder.length - 1) {
    currentOrderIndex++;
    saveCurrentPosition();
    return true;
  }
  return false;
}
function movePrevInternal() {
  if (currentOrderIndex > 0) {
    currentOrderIndex--;
    saveCurrentPosition();
    return true;
  }
  return false;
}
async function playSequence() {
  if (!problems.length || isPlaying) return;
  isPlaying = true;
  isPaused = false;
  const token = ++playbackToken;

  while (isPlaying && !isPaused && token === playbackToken) {
    await runCurrentProblem(token);
    if (!isPlaying || isPaused || token !== playbackToken) break;

    updatePhase('次の問題へ');
    await countdown(settings.nextDelaySec);
    if (!isPlaying || isPaused || token !== playbackToken) break;

    if (!moveNextInternal()) {
      if (settings.repeatMode) {
        currentOrderIndex = 0;
        saveCurrentPosition();
      } else {
        stopPlayback();
        break;
      }
    }
  }
}
async function saveImportedDataset(csvFile, audioFiles, folderPath) {
  const text = await csvFile.text();
  const parsed = csvToProblems(text);
  if (!parsed.length) {
    alert(`「${csvFile.name}」を読み込めませんでした。1行目に jp,en,id,de,ko,ex,jpAudio,enAudio,idAudio,deAudio,koAudio があるか確認してください。`);
    return;
  }

  const datasetId = 'ds_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  const audioKeys = [];

  for (const file of audioFiles) {
    const key = `${datasetId}::${normalizeFileName(file.name)}`;
    await putAudioBlob(key, file);
    audioKeys.push(key);
  }

  await putDataset({
    id: datasetId,
    name: csvFile.name.replace(/\.csv$/i, ''),
    folder: normalizeFolderPath(folderPath),
    problems: parsed,
    audioKeys,
    createdAt: new Date().toISOString()
  });

  localStorage.removeItem(getMemoryKey(datasetId));
  await setActiveDataset(datasetId);
}
async function importFiles(fileList) {
  const files = Array.from(fileList || []);
  const csvFiles = files.filter(f => f.name.toLowerCase().endsWith('.csv'));
  const audioFiles = files.filter(f => !f.name.toLowerCase().endsWith('.csv'));
  if (!csvFiles.length) {
    alert('CSVファイルを含めてください。');
    return;
  }

  const folderPath = normalizeFolderPath(els.folderPathInput.value || '未分類');

  for (const csvFile of csvFiles) {
    await saveImportedDataset(csvFile, audioFiles, folderPath);
  }

  currentFolderFilter = folderPath === '未分類' ? '__root__' : folderPath;
  saveFolderFilter();
  els.folderPathInput.value = '';
  await renderFolderSelectors();
  await renderDatasetButtons();
  await renderDatasetManager();
  renderCurrentProblem();
  renderList();
}
async function loadSampleDataset() {
  const existing = await getDataset(SAMPLE_DATASET_ID);
  if (existing) return;

  const res = await fetch(SAMPLE_CSV_URL);
  const text = await res.text();
  const parsed = csvToProblems(text);

  await putDataset({
    id: SAMPLE_DATASET_ID,
    name: '内蔵サンプル',
    folder: 'サンプル',
    problems: parsed,
    audioKeys: [],
    createdAt: new Date().toISOString()
  });
}
function bindEvents() {
  els.tabPractice.addEventListener('click', () => switchTab('practice'));
  els.tabList.addEventListener('click', () => switchTab('list'));
  els.tabSettings.addEventListener('click', () => switchTab('settings'));

  els.playBtn.addEventListener('click', async () => {
    readSettingsFromForm();
    await playSequence();
  });
  els.pauseBtn.addEventListener('click', () => pausePlayback());

  els.nextBtn.addEventListener('click', async () => {
    const wasPlaying = isPlaying;
    stopPlayback(false);
    isPaused = false;
    moveNextInternal();
    renderCurrentProblem();
    if (wasPlaying) await playSequence();
  });
  els.prevBtn.addEventListener('click', async () => {
    const wasPlaying = isPlaying;
    stopPlayback(false);
    isPaused = false;
    movePrevInternal();
    renderCurrentProblem();
    if (wasPlaying) await playSequence();
  });

  els.retryBtn.addEventListener('click', async () => {
    stopPlayback(false);
    isPaused = false;
    renderCurrentProblem();
    await playSequence();
  });
  els.replayJpBtn.addEventListener('click', async () => {
    await replayJapaneseOnly();
  });
  els.toggleAnswerBtn.addEventListener('click', () => {
    revealed = !revealed;
    renderAnswer();
  });
  els.searchInput.addEventListener('input', e => renderList(e.target.value));
  els.clearSearchBtn.addEventListener('click', () => {
    els.searchInput.value = '';
    renderList('');
  });
  els.problemSlider.addEventListener('input', e => {
    const n = Number(e.target.value) || 1;
    els.sliderLabel.textContent = `問題 ${n} に移動`;
  });
  els.problemSlider.addEventListener('change', async e => {
    const n = Number(e.target.value) || 1;
    const target = Math.max(0, Math.min(displayOrder.length - 1, n - 1));
    const wasPlaying = isPlaying;
    stopPlayback(false);
    isPaused = false;
    currentOrderIndex = target;
    saveCurrentPosition();
    renderCurrentProblem();
    if (wasPlaying) await playSequence();
  });
  els.targetLang.addEventListener('change', () => {
    readSettingsFromForm();
    renderCurrentProblem();
    renderList(els.searchInput.value || '');
  });
  [els.practiceFolderSelect, els.listFolderSelect].forEach(select => {
    select.addEventListener('change', async e => {
      currentFolderFilter = e.target.value;
      saveFolderFilter();
      await renderFolderSelectors();
      await renderDatasetButtons();
      await renderDatasetManager();

      const active = await getDataset(activeDatasetId);
      if (active && !shouldShowDatasetInFolder(active)) {
        const candidates = (await getAllDatasets()).filter(shouldShowDatasetInFolder);
        if (candidates.length) {
          await setActiveDataset(candidates[0].id);
        }
      }
    });
  });
  els.datasetFileInput.addEventListener('change', async e => {
    await importFiles(e.target.files);
    els.datasetFileInput.value = '';
  });
  els.loadSampleBtn.addEventListener('click', async () => {
    currentFolderFilter = 'サンプル';
    saveFolderFilter();
    await renderFolderSelectors();
    await setActiveDataset(SAMPLE_DATASET_ID);
    switchTab('practice');
  });
  els.problemList.addEventListener('click', async e => {
    const jump = e.target.getAttribute('data-jump');
    const status = e.target.getAttribute('data-status');

    if (jump !== null) {
      stopPlayback(false);
      isPaused = false;
      const idx = Number(jump);
      const pos = displayOrder.indexOf(idx);
      currentOrderIndex = pos >= 0 ? pos : 0;
      saveCurrentPosition();
      renderCurrentProblem();
      switchTab('practice');
    }
    if (status && currentDataset) {
      const [idx, value] = status.split(':');
      problems[Number(idx)].status = value;
      currentDataset.problems = problems;
      await putDataset(currentDataset);
      renderList(els.searchInput.value || '');
    }
  });
  els.datasetManager.addEventListener('click', async e => {
    const activate = e.target.getAttribute('data-activate');
    const move = e.target.getAttribute('data-move');
    const del = e.target.getAttribute('data-delete');

    if (activate) {
      await setActiveDataset(activate);
      switchTab('practice');
    }
    if (move) {
      await moveDatasetToFolder(move);
    }
    if (del) {
      await deleteDataset(del);
    }
  });
  els.saveSettingsBtn.addEventListener('click', () => {
    readSettingsFromForm();
    alert('設定を保存しました。');
  });
  els.resetSettingsBtn.addEventListener('click', () => {
    settings = { ...DEFAULT_SETTINGS };
    saveSettings();
    applySettingsToForm();
    buildDisplayOrder();
    renderCurrentProblem();
    renderList(els.searchInput.value || '');
    alert('初期値に戻しました。');
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
}
async function init() {
  db = await openDb();
  applySettingsToForm();
  bindEvents();
  await loadSampleDataset();

  const active = await getDataset(activeDatasetId);
  if (!active) {
    activeDatasetId = SAMPLE_DATASET_ID;
    saveActiveDatasetId();
  }

  await renderFolderSelectors();
  await setActiveDataset(activeDatasetId);
  speechSynthesis.getVoices();
}
init();
