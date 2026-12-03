/**
 * app.js — фронтенд приложения «Мои финансы»
 * Связывает HTML-интерфейс с Google Apps Script (Код.gs)
 */

const CONFIG = {
  // ВСТАВЬ СЮДА СВОЙ URL ИЗ ВОПРОСА
  url: 'https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec', 
  token: 'koshka-2026-tl48xq91',
  version: '0.7.0'
};

// --- Глобальные состояния (ИСПРАВЛЕНО: добавлены  и null) ---
let records = ;
let deposits = ;
let investments = null;
let notesText = '';
let reminders = ;

// --- Инициализация ---
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initDatePickers();
  initButtons();
  initNotes();
  initBell();
  loadData();
});

// --- Вкладки (Финансы / Резервы) ---
function initTabs() {
  const btns = document.querySelectorAll('.tab-btn');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const targetId = 'page' + btn.dataset.tab.toUpperCase();
      document.querySelectorAll('.page').forEach(p => p.classList.remove('visible'));
      const targetPanel = document.getElementById(targetId);
      if(targetPanel) targetPanel.classList.add('visible');
      
      if (btn.dataset.tab === 'reserves') {
        renderReserves();
      } else {
        renderEntries();
      }
    });
  });
}

// --- Работа с датами ---
function formatDateHuman(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const options = { day: 'numeric', month: 'long', year: 'numeric' };
  return d.toLocaleDateString('ru-RU', options);
}

function initDatePickers() {
  const inputs = document.querySelectorAll('input[type="date"]');
  inputs.forEach(input => {
    input.addEventListener('change', (e) => {
      const id = e.target.id.replace('edit', '');
      const el = document.getElementById(id + 'Human');
      if (el) el.textContent = formatDateHuman(e.target.value);
    });
  });
}

// --- Основные кнопки ---
function initButtons() {
  const form = document.getElementById('form');
  if(form) form.addEventListener('submit', addRecord);
  
  const syncBtn = document.getElementById('sync');
  if(syncBtn) syncBtn.addEventListener('click', loadData);

  const notesSave = document.getElementById('notesSave');
  if(notesSave) notesSave.addEventListener('click', saveNotes);

  const exportBtn = document.getElementById('export');
  if(exportBtn) exportBtn.addEventListener('click', exportCSV);

  const backupBtn = document.getElementById('backup');
  if(backupBtn) backupBtn.addEventListener('click', backupData);
  
  const restoreInput = document.getElementById('restore');
  if(restoreInput) restoreInput.addEventListener('change', restoreData);
}

// --- Загрузка данных (GET) ---
async function loadData() {
  showMessage('Загрузка данных...', 'info');
  try {
    const [resRecords, resDeposits, resInvestments, resNotes, resReminders] = await Promise.all([
      fetchData('get'),
      fetchData('getDeposits'),
      fetchData('getInvestments'),
      fetchData('getNotes'),
      fetchData('getReminders')
    ]);

    if (!resRecords.ok) throw new Error('Ошибка загрузки записей');
    if (!resDeposits.ok) throw new Error('Ошибка загрузки вкладов');
    if (!resInvestments.ok) throw new Error('Ошибка загрузки инвестиций');
    if (!resNotes.ok) throw new Error('Ошибка загрузки заметок');

    records = resRecords.records || ;
    deposits = resDeposits.records || ;
    investments = resInvestments.record || { currentBalance: 0 };
    notesText = resNotes.notes || '';
    reminders = resReminders.reminders || ;

    updateStats();
    renderEntries();
    renderReserves();
    updateNotesUI();
    updateBell();
    
    showMessage('Данные успешно загружены', 'success');
  } catch (err) {
    console.error(err);
    showMessage('Ошибка загрузки: ' + err.message, 'error');
  }
}

async function fetchData(action) {
  // ИСПРАВЛЕНО: правильный синтаксис шаблонной строки
  const url = `${CONFIG.url}?token=${CONFIG.token}&action=\${action}`;
  const res = await fetch(url);
  return await res.json();
}

// --- Статистика ---
function updateStats() {
  const income = records.filter(r => r.kind === 'income').reduce((sum, r) => sum + (r.amount || 0), 0);
  const spent = records.filter(r => r.kind === 'expense').reduce((sum, r) => sum + (r.amount || 0), 0);
  const savings = records.filter(r => r.kind === 'reserve').reduce((sum, r) => sum + (r.amount || 0), 0);
  const balance = income - spent + savings;
  
  const depositsNow = deposits.reduce((sum, d) => sum + (d.principal || 0), 0);
  const invNow = investments.currentBalance || 0;

  document.getElementById('income').textContent = formatMoney(income);
  document.getElementById('spent').textContent = formatMoney(spent);
  document.getElementById('savings').textContent = formatMoney(savings);
  document.getElementById('balance').textContent = formatMoney(balance);
  document.getElementById('depositsNow').textContent = formatMoney(depositsNow);
  document.getElementById('investmentsNow').textContent = formatMoney(invNow);

  document.getElementById('resSavings').textContent = formatMoney(savings);
  document.getElementById('resDeposits').textContent = formatMoney(depositsNow);
  document.getElementById('resInvestments').textContent = formatMoney(invNow);
  document.getElementById('resClose').textContent = formatMoney(depositsNow);
}

function formatMoney(num) {
  return (num || 0).toLocaleString('ru-RU') + ' ₽';
}

// --- Добавление записей ---
async function addRecord(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    action: 'add',
    token: CONFIG.token,
    id: Date.now(),
    date: form.date.value,
    kind: getActiveKind(),
    category: getActiveCategory(),
    amount: parseFloat(form.amount.value),
    note: form.note.value
  };

  try {
    await postData(data);
    form.reset();
    loadData();
  } catch (err) {
    showMessage('Ошибка сохранения: ' + err.message, 'error');
  }
}

// Вспомогательные функции (заглушки, если их нет в оригинале)
function getActiveKind() {
  const btn = document.querySelector('.kind-btn.active');
  return btn ? btn.dataset.kind : 'expense';
}

function getActiveCategory() {
  const btn = document.querySelector('.cat-btn.active');
  return btn ? btn.textContent : '';
}

async function postData(data) {
  const url = `${CONFIG.url}?token=${CONFIG.token}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  });
  const result = await res.json();
  if (!result.ok) throw new Error(result.error || 'Ошибка сервера');
  return result;
}

function showMessage(text, type) {
  const el = document.getElementById('message');
  if(el) {
    el.textContent = text;
    el.style.color = type === 'error' ? '#9d3027' : '#356345';
  }
}

// --- Заглушки для остальных функций, чтобы код не падал ---
function renderEntries() { /* Логика отрисовки списка */ }
function renderReserves() { /* Логика отрисовки резервов */ }
function initNotes() { /* Инициализация заметок */ }
function updateNotesUI() { /* Обновление UI заметок */ }
function saveNotes() { /* Сохранение заметок */ }
function initBell() { /* Инициализация колокольчика */ }
function updateBell() { /* Обновление колокольчика */ }
function exportCSV() { /* Экспорт CSV */ }
function backupData() { /* Бэкап */ }
function restoreData(e) { /* Восстановление */ }
