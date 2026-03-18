const STORAGE_KEY = 'saLottoQuickPickHistory';
const MAX_HISTORY = 12;

const form = document.getElementById('generator-form');
const drawTypeInput = document.getElementById('draw-type');
const setCountInput = document.getElementById('set-count');
const resultsList = document.getElementById('results-list');
const resultsEmpty = document.getElementById('results-empty');
const historyList = document.getElementById('history-list');
const historyEmpty = document.getElementById('history-empty');
const clearResultsBtn = document.getElementById('clear-results');
const clearHistoryBtn = document.getElementById('clear-history-btn');
const copyAllBtn = document.getElementById('copy-all-btn');
const toast = document.getElementById('toast');
const setTemplate = document.getElementById('set-template');
const historyTemplate = document.getElementById('history-template');
const installBtn = document.getElementById('install-btn');
const installPanel = document.getElementById('install-panel');

let latestResults = [];
let deferredPrompt = null;

function generateUniqueNumbers(count = 6, min = 1, max = 52) {
  const pool = Array.from({ length: max - min + 1 }, (_, index) => min + index);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).sort((a, b) => a - b);
}

function formatNumbers(numbers) {
  return numbers.map((num) => String(num).padStart(2, '0')).join(' • ');
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard');
  } catch (error) {
    console.error(error);
    showToast('Copy failed');
  }
}

function getHistory() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function renderResults() {
  resultsList.innerHTML = '';
  resultsEmpty.hidden = latestResults.length > 0;
  copyAllBtn.disabled = latestResults.length === 0;

  latestResults.forEach((item, index) => {
    const node = setTemplate.content.cloneNode(true);
    node.querySelector('.set-label').textContent = `${item.drawType} • Set ${index + 1}`;
    const balls = node.querySelector('.balls');
    item.numbers.forEach((number) => {
      const span = document.createElement('span');
      span.className = 'ball';
      span.textContent = String(number).padStart(2, '0');
      balls.appendChild(span);
    });

    node.querySelector('.copy-set-btn').addEventListener('click', () => {
      copyText(`${item.drawType} - Set ${index + 1}: ${formatNumbers(item.numbers)}`);
    });

    resultsList.appendChild(node);
  });
}

function renderHistory() {
  const history = getHistory();
  historyList.innerHTML = '';
  historyEmpty.hidden = history.length > 0;
  clearHistoryBtn.disabled = history.length === 0;

  history.forEach((entry) => {
    const node = historyTemplate.content.cloneNode(true);
    node.querySelector('.history-meta').textContent = `${entry.drawType} • ${formatTimestamp(entry.createdAt)}`;
    node.querySelector('.history-numbers').textContent = entry.sets
      .map((set, index) => `Set ${index + 1}: ${formatNumbers(set)}`)
      .join(' | ');
    node.querySelector('.history-copy-btn').addEventListener('click', () => {
      const text = `${entry.drawType} - ${formatTimestamp(entry.createdAt)}\n${entry.sets
        .map((set, index) => `Set ${index + 1}: ${formatNumbers(set)}`)
        .join('\n')}`;
      copyText(text);
    });
    historyList.appendChild(node);
  });
}

function addToHistory(drawType, sets) {
  const history = getHistory();
  history.unshift({ drawType, sets, createdAt: Date.now() });
  saveHistory(history.slice(0, MAX_HISTORY));
  renderHistory();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const drawType = drawTypeInput.value;
  const setCount = Math.min(10, Math.max(1, Number(setCountInput.value) || 1));
  setCountInput.value = String(setCount);

  latestResults = Array.from({ length: setCount }, () => ({
    drawType,
    numbers: generateUniqueNumbers()
  }));

  renderResults();
  addToHistory(drawType, latestResults.map((result) => result.numbers));
  showToast('Quick picks generated');
});

clearResultsBtn.addEventListener('click', () => {
  latestResults = [];
  renderResults();
});

clearHistoryBtn.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
  showToast('History cleared');
});

copyAllBtn.addEventListener('click', () => {
  const payload = latestResults
    .map((item, index) => `${item.drawType} - Set ${index + 1}: ${formatNumbers(item.numbers)}`)
    .join('\n');
  copyText(payload);
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installPanel.hidden = false;
});

installBtn?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installPanel.hidden = true;
});

window.addEventListener('appinstalled', () => {
  installPanel.hidden = true;
  showToast('App installed');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch((error) => {
      console.error('Service worker registration failed', error);
    });
  });
}

renderResults();
renderHistory();
