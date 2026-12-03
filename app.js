/**
 * app.js — фронтенд приложения «Мои финансы»
 * Связывает HTML-интерфейс с Google Apps Script (Код.gs)
 * Поддерживает: записи, вклады, инвестиции, заметки, напоминания (колокольчик)
 */

const CONFIG = {
  // !!! ВСТАВЬ СЮДА URL ИЗ РАЗВЕРТЫВАНИЯ (Deploy) !!!
  url: 'https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec', 
  token: 'koshka-2026-tl48xq91'
};

// ИСПРАВЛЕНИЕ: Массивы теперь корректно инициализированы
let records = ;
let deposits = ;
let investments = ;
let notes = ;

document.addEventListener('DOMContentLoaded', () => {
  initHandlers();
  loadAllData();
});

function initHandlers() {
  // Переключение вкладок
  window.switchTab = (tabId) => {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    
    document.getElementById(tabId).classList.remove('hidden');
    
    // Находим кнопку по атрибуту onclick или индексу, проще перебрать
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach((btn, index) => {
      if (btn.getAttribute('onclick').includes(tabId)) {
        btn.classList.add('active');
      }
    });
  };

  // Отправка формы добавления записи
  document.getElementById('add-form').addEventListener('submit', addRecord);
  
  // Отправка формы заметки
  document.getElementById('note-form').addEventListener('submit', addNote);

  // ГЛАВНОЕ ИСПРАВЛЕНИЕ: Делегирование событий
  // Слушаем клики на всем документе. Это сработает для кнопок, созданных после загрузки страницы.
  document.addEventListener('click', handleDynamicClicks);
}

function handleDynamicClicks(e) {
  const btn = e.target.closest('button');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;

  if (action === 'deleteRecord' && id) {
    deleteRecord(id);
  }
  if (action === 'updateDeposit' && id) {
    const status = btn.dataset.status;
    const desc = btn.dataset.desc;
    updateDeposit(id, status, desc);
  }
}

async function loadAllData() {
  showStatus('Загрузка данных...', 'info');
  
  try {
    // Загрузка журнала
    const resJ = await fetch(`${CONFIG.url}?token=${CONFIG.token}&action=get&sheet=Data`);
    const jsonJ = await resJ.json();
    if (jsonJ.ok) records = jsonJ.records;

    // Загрузка вкладов
    const resD = await fetch(`${CONFIG.url}?token=${CONFIG.token}&action=getDeposits`);
    const jsonD = await resD.json();
    if (jsonD.ok) deposits = jsonD.records;

    // Загрузка инвестиций
    const resI = await fetch(`${CONFIG.url}?token=${CONFIG.token}&action=getInvestments`);
    const jsonI = await resI.json();
    if (jsonI.ok) investments = jsonI.records;

    // Загрузка заметок
    const resN = await fetch(`${CONFIG.url}?token=${CONFIG.token}&action=getNotes`);
    const jsonN = await resN.json();
    if (jsonN.ok) notes = jsonN.notes;

    renderAll();
    showStatus('Данные загружены', 'success');
  } catch (err) {
    console.error(err);
    showStatus('Ошибка загрузки: ' + err.message, 'error');
  }
}

function renderAll() {
  renderJournal();
  renderDeposits();
  renderInvestments();
  renderNotes();
  updateSummary();
}

function renderJournal() {
  const container = document.getElementById('entries');
  if (!container) return;

  if (records.length === 0) {
    container.innerHTML = '<p>Записей нет. Добавьте первую!</p>';
    return;
  }

  // Сортировка: новые сверху
  const sorted = records.slice().sort((a, b) => new Date(b.date) - new Date(a.date));

  let html = '';
  let currentDate = null;

  sorted.forEach(r => {
    const d = new Date(r.date);
    const dateStr = d.toLocaleDateString('ru-RU');
    
    if (dateStr !== currentDate) {
      html += `<div style="margin-top:20px; margin-bottom:10px; font-weight:bold; color:#555; border-left:4px solid #ccc; padding-left:10px;">\${dateStr}</div>`;
      currentDate = dateStr;
    }

    const kindClass = r.kind === 'expense' ? 'expense' : (r.kind === 'income' ? 'income' : 'reserve');
    const kindLabel = r.kind === 'expense' ? 'Расход' : (r.kind === 'income' ? 'Доход' : 'Резерв');

    html += `
      <div class="entry">
        <div>
          <strong>\${r.category}</strong>
          ${r.note ? `<div style="font-size:0.8em; color:#666">${r.note}</div>` : ''}
        </div>
        <div class="amount ${kindClass}">${kindLabel} \${r.amount.toLocaleString()} ₽</div>
        <div class="actions">
          <button class="btn-edit" data-action="editRecord" data-id="\${r.id}">Изменить</button>
          <button class="btn-danger" data-action="deleteRecord" data-id="\${r.id}">Удалить</button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function renderDeposits() {
  const container = document.getElementById('deposits-list');
  if (!container) return;
  
  if (deposits.length === 0) {
    container.innerHTML = '<p>Вкладов нет.</p>';
    return;
  }

  let html = '';
  deposits.forEach(d => {
    const endDate = new Date(d.endDate);
    const daysLeft = Math.ceil((endDate - new Date()) / (1000 * 60 * 60 * 24));
    const statusColor = d.status === 'closed' ? 'red' : (daysLeft <= 7 ? 'orange' : 'green');
    const statusText = d.status === 'closed' ? 'Закрыт' : (daysLeft <= 7 ? 'Скоро конец' : 'Активен');

    html += `
      <div class="deposit-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <h3 style="margin:0; color:#333;">\${d.name}</h3>
            <p style="margin:5px 0; color:#666;">${d.amount.toLocaleString()} ₽ под ${d.rate}%</p>
          </div>
          <span style="color:${statusColor}; font-weight:bold;">${statusText}</span>
        </div>
        <div style="margin-top:15px; border-top:1px solid #eee; padding-top:10px;">
          <button class="btn-edit" data-action="updateDeposit" data-id="\${d.id}" data-status="prolonged" data-desc="Продлено">Продлить</button>
          <button class="btn-edit" data-action="updateDeposit" data-id="\${d.id}" data-status="closed" data-desc="Снято">Снять %</button>
        </div>
      </div>
    `;
  });
  container.innerHTML = html;
}

function renderInvestments() {
  const container = document.getElementById('investments-list');
  if (!container) return;
  container.innerHTML = '<p>Функционал в разработке. Здесь будет список инвестиций.</p>';
}

function renderNotes() {
  const container = document.getElementById('notes-list');
  if (!container) return;
  
  if (notes.length === 0) {
    container.innerHTML = '<p>Заметок нет.</p>';
    return;
  }

  let html = '';
  notes.forEach(n => {
    const d = new Date(n.date).toLocaleDateString('ru-RU');
    html += `<div style="padding:10px; border-bottom:1px solid #eee;">${d}: ${n.text}</div>`;
  });
  container.innerHTML = html;
}

function updateSummary() {
  let income = 0, expense = 0, reserve = 0;
  
  records.forEach(r => {
    if (r.kind === 'income') income += r.amount;
    else if (r.kind === 'expense') expense += r.amount;
    else if (r.kind === 'reserve') reserve += r.amount;
  });

  const balance = income - expense;

  document.getElementById('sum-income').textContent = income.toLocaleString() + ' ₽';
  document.getElementById('sum-expense').textContent = expense.toLocaleString() + ' ₽';
  document.getElementById('sum-reserve').textContent = reserve.toLocaleString() + ' ₽';
  document.getElementById('sum-balance').textContent = balance.toLocaleString() + ' ₽';
}

async function addRecord(e) {
  e.preventDefault();
  const form = e.target;
  const data = {
    action: 'add',
    token: CONFIG.token,
    sheet: 'Data',
    id: Date.now(),
    date: form.date.value,
    kind: form.kind.value,
    category: form.category.value,
    amount: parseFloat(form.amount.value),
    note: form.note.value
  };

  try {
    const res = await fetch(CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Не удалось сохранить');
    
    form.reset();
    loadAllData();
  } catch (err) {
    showStatus('Ошибка: ' + err.message, 'error');
  }
}

async function addNote(e) {
  e.preventDefault();
  const form = e.target;
  const text = form.text.value.trim();
  if (!text) return;

  const data = {
    action: 'addNote',
    token: CONFIG.token,
    id: Date.now(),
    date: new Date().toISOString(),
    text: text
  };

  try {
    const res = await fetch(CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Не удалось сохранить');
    
    form.reset();
    loadAllData();
  } catch (err) {
    showStatus('Ошибка: ' + err.message, 'error');
  }
}

async function deleteRecord(id) {
  if(!confirm('Удалить запись?')) return;
  
  try {
    const res = await fetch(CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete',
        token: CONFIG.token,
        sheet: 'Data',
        id: id
      })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Не удалось удалить');
    
    loadAllData();
  } catch (err) {
    showStatus('Ошибка: ' + err.message, 'error');
  }
}

async function updateDeposit(id, status, desc) {
  try {
    const res = await fetch(CONFIG.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'updateDeposit',
        token: CONFIG.token,
        id: id,
        status: status,
        actionDesc: desc
      })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Не удалось обновить');
    
    loadAllData();
  } catch (err) {
    showStatus('Ошибка: ' + err.message, 'error');
  }
}

function showStatus(msg, type) {
  const el = document.getElementById('status');
  el.textContent = msg;
  el.className = 'status';
  if (type === 'success') el.classList.add('success');
  else if (type === 'error') el.classList.add('error');
}
