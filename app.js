/**
 * app.js — фронтенд приложения «Мои финансы»
 * Связывает HTML-интерфейс с Google Apps Script (Код.gs)
 * Поддерживает: записи, вклады, инвестиции, заметки, напоминания (колокольчик)
 */

const CONFIG = {
  url: 'https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec', // <-- ВСТАВЬ СЮДА URL ТВОЕГО WEB-APP
  token: 'koshka-2026-tl48xq91',
  version: '0.7.0'
};

// --- Глобальные состояния ---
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
      document.getElementById(targetId).classList.add('visible');
      
      if (btn.dataset.tab === 'reserves') {
        renderReserves();
      } else {
        renderEntries();
      }
    });
  });
}

// --- Работа с датами (человекочитаемый формат) ---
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

// --- Основные кнопки (Добавить, Сохранить, Синхронизация) ---
function initButtons() {
  // Форма добавления
  document.getElementById('form').addEventListener('submit', addRecord);
  
  // Кнопка синхронизации (круговая стрелка)
  document.getElementById('sync').addEventListener('click', loadData);

  // Кнопка сохранения заметки
  document.getElementById('notesSave').addEventListener('click', saveNotes);

  // Кнопка экспорта CSV
  document.getElementById('export').addEventListener('click', exportCSV);

  // Кнопка резервной копии (JSON)
  document.getElementById('backup').addEventListener('click', backupData);
  
  // Восстановление из JSON
  document.getElementById('restore').addEventListener('change', restoreData);
}

// --- Загрузка данных (GET) ---
async function loadData() {
  showMessage('Загрузка данных...', 'info');
  try {
    // Параллельная загрузка всех сущностей
    const [resRecords, resDeposits, resInvestments, resNotes, resReminders] = await Promise.all([
      fetchData('get'),
      fetchData('getDeposits'),
      fetchData('getInvestments'),
      fetchData('getNotes'),
      fetchData('getReminders') // Предполагаем, что в Код.gs есть логика генерации напоминаний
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

    // Обновляем UI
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
  const url = `${CONFIG.url}?token=${CONFIG.token}&action=\${action}`;
  const res = await fetch(url);
  return await res.json();
}

// --- Статистика (Сводки) ---
function updateStats() {
  const income = records.filter(r => r.kind === 'income').reduce((sum, r) => sum + r.amount, 0);
  const spent = records.filter(r => r.kind === 'expense').reduce((sum, r) => sum + r.amount, 0);
  const savings = records.filter(r => r.kind === 'reserve').reduce((sum, r) => sum + r.amount, 0);
  const balance = income - spent + savings;
  
  const depositsNow = deposits.reduce((sum, d) => sum + d.principal, 0);
  const invNow = investments.currentBalance || 0;

  document.getElementById('income').textContent = formatMoney(income);
  document.getElementById('spent').textContent = formatMoney(spent);
  document.getElementById('savings').textContent = formatMoney(savings);
  document.getElementById('balance').textContent = formatMoney(balance);
  document.getElementById('depositsNow').textContent = formatMoney(depositsNow);
  document.getElementById('investmentsNow').textContent = formatMoney(invNow);

  // Сводка по резервам (для второй вкладки)
  document.getElementById('resSavings').textContent = formatMoney(savings);
  document.getElementById('resDeposits').textContent = formatMoney(depositsNow);
  document.getElementById('resInvestments').textContent = formatMoney(invNow);
  
  // Прогноз закрытия (упрощенно: сумма тел вкладов)
  document.getElementById('resClose').textContent = formatMoney(depositsNow);
}

function formatMoney(num) {
  return (num || 0).toLocaleString('ru-RU') + ' ₽';
}

// --- Добавление/Редактирование записей ---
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
    loadData(); // Перезагружаем, чтобы пересчитать статистику
  } catch (err) {
    showMessage('Ошибка сохранения: ' + err.message, 'error');
  }
}

function getActiveKind() {
  const btn = document.querySelector('#kindButtons .kind-btn.active');
  return btn ? btn.dataset.kind : 'expense';
}

function getActiveCategory() {
  const btn = document.querySelector('#catButtons .cat-btn.active');
  return btn ? btn.textContent : '';
}

async function postData(payload) {
  const url = CONFIG.url;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Неизвестная ошибка');
  return json;
}

// --- Рендеринг списка записей ---
function renderEntries() {
  const container = document.getElementById('entries');
  const monthFilter = document.getElementById('month').value;
  const kindFilter = document.getElementById('filterKind').value;
  const catFilter = document.getElementById('filterCategory').value;

  // Фильтрация
  let filtered = records.slice().reverse(); // Новые сверху
  
  if (monthFilter) {
    const [y, m] = monthFilter.split('-');
    filtered = filtered.filter(r => {
      const d = new Date(r.date);
      return d.getFullYear() == y && d.getMonth() == (m - 1);
    });
  }

  if (kindFilter !== 'all') {
    filtered = filtered.filter(r => r.kind === kindFilter);
  }

  if (catFilter) {
    filtered = filtered.filter(r => r.category === catFilter);
  }

  document.getElementById('count').textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = '<div class="empty">Нет записей по выбранным фильтрам.</div>';
    return;
  }

  let html = '';
  let currentDate = null;

  filtered.forEach(r => {
    const d = new Date(r.date);
    const dateStr = d.toLocaleDateString('ru-RU');
    
    if (dateStr !== currentDate) {
      html += `<div class="day-head"><span class="day-date">\${dateStr}</span></div>`;
      currentDate = dateStr;
    }

    const kindClass = r.kind === 'expense' ? 'p-red' : (r.kind === 'reserve' ? 'p-yellow' : 'p-green');
    const kindLabel = r.kind === 'expense' ? 'Расход' : (r.kind === 'reserve' ? 'Резерв' : 'Доход');

    html += `
      <div class="entry">
        <div class="row">
          <div>
            <strong class="entry-title">\${r.category || 'Без категории'}</strong>
            <div class="entry-meta">\${r.note || ''}</div>
          </div>
          <div class="amount ${kindClass}">${kindLabel} \${formatMoney(r.amount)}</div>
        </div>
        <div class="actions" style="margin-top:8px">
          <button class="btn-edit" onclick="editRecord(\${JSON.stringify(r).replace(/"/g, '&quot;')})">Изменить</button>
          <button class="btn-danger" onclick="deleteRecord('\${r.id}')">Удалить</button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

// --- Редактирование и удаление ---
window.editRecord = async function(record) {
  const panel = document.getElementById('editPanel');
  const form = document.getElementById('editForm');
  
  panel.style.display = 'block';
  document.body.style.overflow = 'hidden'; // Блокируем скролл фона

  form.editDate.value = record.date;
  document.getElementById('editDateHuman').textContent = formatDateHuman(record.date);
  
  // Сброс кнопок категорий
  document.querySelectorAll('#editKindButtons button').forEach(b => b.classList.remove('active'));
  document.querySelector(`#editKindButtons button[data-kind="\${record.kind}"]`).classList.add('active');
  
  // Логика категорий (упрощенная, требует доработки под твой список категорий)
  // Для демо просто ставим текст
  document.getElementById('editCatLabel').style.display = 'block';
  const catBtn = document.querySelector('#editCatButtons button');
  if(catBtn) catBtn.textContent = record.category;

  form.editAmount.value = record.amount;
  form.editNote.value = record.note;

  document.getElementById('editCancel').onclick = () => {
    panel.style.display = 'none';
    document.body.style.overflow = '';
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const payload = {
      action: 'update',
      token: CONFIG.token,
      id: record.id,
      date: form.editDate.value,
      kind: getActiveKind('edit'), // Нужно адаптировать getActiveKind для edit формы
      category: getActiveCategory('edit'),
      amount: parseFloat(form.editAmount.value),
      note: form.editNote.value
    };
    await postData(payload);
    panel.style.display = 'none';
    document.body.style.overflow = '';
    loadData();
  };
};

// Хелпер для получения активного элемента из другой формы (упрощенно)
function getActiveKind(prefix) {
  const id = prefix ? prefix + 'KindButtons' : 'kindButtons';
  const btn = document.querySelector(`#\${id} .kind-btn.active`);
  return btn ? btn.dataset.kind : 'expense';
}

function getActiveCategory(prefix) {
  const id = prefix ? prefix + 'CatButtons' : 'catButtons';
  const btn = document.querySelector(`#\${id} .cat-btn.active`);
  return btn ? btn.textContent : '';
}

window.deleteRecord = async function(id) {
  if(!confirm('Удалить эту запись?')) return;
  await postData({ action: 'delete', token: CONFIG.token, id });
  loadData();
};

// --- Страница Резервы (Вклады, Инвестиции, Календарь) ---
function renderReserves() {
  renderDepositsCards();
  renderCalendar();
}

function renderDepositsCards() {
  const container = document.querySelector('#pageReserves .panel:nth-child(3)'); // Третий панель - вклады
  if (!container) return;
  
  if (deposits.length === 0) {
    container.innerHTML = '<div class="empty">Вкладов пока нет. Добавьте первый!</div>';
    return;
  }

  let html = '';
  deposits.forEach(d => {
    const isClosed = d.status === 'closed';
    const isToday = d.closeDate && new Date(d.closeDate).toISOString().split('T') === new Date().toISOString().split('T');
    const daysLeft = d.closeDate ? Math.ceil((new Date(d.closeDate) - new Date()) / (1000 * 3600 * 24)) : 0;
    
    const progress = d.principal ? Math.min(100, (d.principal / d.principal) * 100) : 0; // Тут можно усложнить логику прогресса

    html += `
      <div class="deposit-card \${isClosed ? 'closed' : ''}">
        <div class="dep-top">
          <div>
            <div class="dep-title">\${d.name || 'Вклад без названия'}</div>
            <div class="dep-meta">
              \${d.openDate ? 'Открыт: ' + formatDateHuman(d.openDate) : ''}
              \${d.closeDate ? ', Закрыт: ' + formatDateHuman(d.closeDate) : ''}
            </div>
          </div>
          <div class="dep-sums">
            <div class="big">\${formatMoney(d.principal)}</div>
            <div class="forecast">\${d.rate}% годовых</div>
          </div>
        </div>
        <div class="progress"><i style="width:\${progress}%"></i></div>
        <div class="dep-actions">
          ${!isClosed ? `<button class="btn-primary" style="padding:8px 12px;font-size:13px" onclick="editDeposit('${d.id}')">Изменить</button>` : ''}
          <button class="btn-danger" style="padding:8px 12px;font-size:13px" onclick="deleteDeposit('${d.id}')">${isClosed ? 'Удалить' : 'Закрыть'}</button>
        </div>
        <details class="dep-history" \${isClosed ? 'class="dep-history open"' : ''}>
          <summary class="muted" style="cursor:pointer;padding:0;border:none;background:none;text-align:left">История операций</summary>
          <div style="font-size:12px;color:#5a5f58;margin-top:4px">
            ${d.history.map(h => `<div>${h.date} — \${h.desc}</div>`).join('')}
          </div>
        </details>
      </div>
    `;
  });
  container.innerHTML = html;
}

function renderCalendar() {
  const container = document.getElementById('calendarList');
  if (!container) return;

  const upcoming = deposits
    .filter(d => d.status !== 'closed' && d.closeDate)
    .sort((a, b) => new Date(a.closeDate) - new Date(b.closeDate));

  if (upcoming.length === 0) {
    container.innerHTML = '<div class="empty">Нет ближайших закрытий.</div>';
    return;
  }

  let html = '';
  upcoming.forEach(d => {
    const dateObj = new Date(d.closeDate);
    const isToday = dateObj.toISOString().split('T') === new Date().toISOString().split('T');
    const daysLeft = Math.ceil((dateObj - new Date()) / (1000 * 3600 * 24));
    
    html += `
      <div class="cal-item \${isToday ? 'today' : ''}">
        <div>
          <strong>\${d.name}</strong>
          <div class="muted">\${formatDateHuman(d.closeDate)}</div>
        </div>
        <div class="cal-sum">\${formatMoney(d.principal)}</div>
      </div>
    `;
  });
  container.innerHTML = html;
}

window.editDeposit = function(id) {
  const d = deposits.find(x => x.id == id);
  if (!d) return;
  alert('Функционал модалки для редактирования вклада требует доработки HTML шаблона.\nСейчас можно только удалить или закрыть.');
  // Здесь должна быть логика открытия модалки с формой редактирования вклада
};

window.deleteDeposit = async function(id) {
  if(!confirm('Удалить этот вклад?')) return;
  await postData({ action: 'deleteDeposit', token: CONFIG.token, id });
  loadData();
};

// --- Заметки и идеи ---
function initNotes() {
  const area = document.getElementById('notesArea');
  if (!area) return;
  
  // Автосохранение при потере фокуса или каждые 30 сек
  area.addEventListener('blur', saveNotes);
  
  let saveTimer;
  area.addEventListener('input', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNotes, 2000);
  });
}

function updateNotesUI() {
  const area = document.getElementById('notesArea');
  const status = document.getElementById('notesStatus');
  if (area && status) {
    area.value = notesText;
    status.textContent = 'Заметка сохранена в облако';
    status.style.color = '#2c6e3f';
  }
}

async function saveNotes() {
  const text = document.getElementById('notesArea').value;
  if (text === notesText) return; // Ничего не изменилось
  
  try {
    await postData({ action: 'saveNotes', token: CONFIG.token, notes: text });
    notesText = text;
    updateNotesUI();
    showMessage('Заметка обновлена', 'success');
  } catch (err) {
    showMessage('Ошибка сохранения заметки', 'error');
  }
}

// --- Колокольчик (Напоминания) ---
function initBell() {
  const btn = document.getElementById('bellBtn');
  const panel = document.getElementById('bellPanel');
  const dot = document.getElementById('bellDot');
  
  if (!btn || !panel || !dot) return;

  btn.addEventListener('click', () => {
    const isOpen = panel.classList.contains('open');
    panel.classList.toggle('open', !isOpen);
    dot.classList.toggle('show', !isOpen && reminders.length > 0);
  });
}

function updateBell() {
  const dot = document.getElementById('bellDot');
  const itemsContainer = document.getElementById('bellItems');
  if (!dot || !itemsContainer) return;

  if (reminders.length === 0) {
    dot.classList.remove('show');
    itemsContainer.innerHTML = '<div class="empty">Нет активных напоминаний</div>';
    return;
  }

  dot.classList.add('show');
  let html = '';
  reminders.forEach(r => {
    const cls = r.hot ? 'hot' : '';
    html += `<div class="bell-item ${cls}">${r.text}</div>`;
  });
  itemsContainer.innerHTML = html;
}

// --- Утилиты (Экспорт, Бэкап) ---
function exportCSV() {
  const headers = ['Дата', 'Тип', 'Категория', 'Сумма', 'Комментарий'];
  const rows = records.map(r => [
    r.date,
    r.kind,
    r.category,
    r.amount,
    r.note
  ]);
  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  downloadFile(csvContent, 'finances_export.csv', 'text/csv');
}

function backupData() {
  const backup = {
    version: CONFIG.version,
    timestamp: new Date().toISOString(),
    records: records,
    deposits: deposits,
    investments: investments,
    notes: notesText
  };
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
  downloadFile(dataStr, 'finances_backup.json', 'application/json');
}

function restoreData(e) {
  const file = e.target.files;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (evt) => {
    try {
      const data = JSON.parse(evt.target.result);
      if (data.records) records = data.records;
      if (data.deposits) deposits = data.deposits;
      if (data.investments) investments = data.investments;
      if (data.notes) notesText = data.notes;
      
      // Отправляем все данные обратно на сервер (перезаписываем)
      // Для простоты здесь мы просто сохраняем заметки и записи, остальное требует сложной логики
      // В идеале нужно отправить один большой POST с флагом restore
      
      updateStats();
      renderEntries();
      renderReserves();
      updateNotesUI();
      showMessage('Данные восстановлены из локальной копии', 'success');
    } catch (err) {
      showMessage('Ошибка восстановления: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
}

function downloadFile(content, filename, mimeType) {
  const a = document.createElement('a');
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

function showMessage(text, type) {
  const el = document.getElementById('message');
  if (!el) return;
  el.textContent = text;
  el.style.color = type === 'error' ? '#9d3027' : (type === 'success' ? '#2c6e3f' : '#263c31');
}
