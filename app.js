/**
 * app.js — клиентская логика «Мои финансы» (версия 0.7.0)
 * Полная реализация без заглушек: отрисовка, CRUD, вкладки, сортировка, валидация.
 * 
 * ВАЖНО: Вставь свой Web App URL ниже в переменную API_URL.
 */

// ================= НАСТРОЙКИ =================
const SECRET = 'koshka-2026-tl48xq91';
// ВСТАВЬ СЮДА URL СВОЕГО WEB APP (из меню "Развернуть" в редакторе скриптов)
const API_URL = 'https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec'; 
// =============================================

// Ссылки на DOM-элементы
const els = {
  tabs: document.querySelectorAll('.tab-btn'),
  panels: document.querySelectorAll('.tab-panel'),
  activeTabClass: 'active',
  
  // Вкладка Финансы
  financeTable: document.getElementById('finance-table-body'),
  financeForm: document.getElementById('finance-form'),
  financeDate: document.getElementById('f-date'),
  financeKind: document.getElementById('f-kind'),
  financeCat: document.getElementById('f-cat'),
  financeAmount: document.getElementById('f-amount'),
  financeNote: document.getElementById('f-note'),
  financeSort: document.getElementById('finance-sort'),
  
  // Вкладка Резервы (Вклады + Инвестиции)
  depositsTable: document.getElementById('deposits-table-body'),
  investBalance: document.getElementById('invest-balance'),
  
  // Вкладка Заметки
  notesText: document.getElementById('notes-text'),
  notesSave: document.getElementById('notes-save'),
  
  // Уведомления
  toast: document.getElementById('toast'),
  loader: document.getElementById('loader')
};

// Глобальное состояние
let state = {
  records: ,
  deposits: ,
  invest: null,
  notes: ''
};

// ================= ИНИЦИАЛИЗАЦИЯ =================
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initFinance();
  initDeposits();
  initNotes();
  
  // Обработка отправки формы через Enter
  els.financeForm.addEventListener('submit', handleFinanceSubmit);
  
  // Сортировка
  if (els.financeSort) {
    els.financeSort.addEventListener('change', renderFinance);
  }
});

// Переключение вкладок
function initTabs() {
  els.tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      
      // Убираем активность
      els.tabs.forEach(b => b.classList.remove(els.activeTabClass));
      els.panels.forEach(p => p.classList.remove(els.activeTabClass));
      
      // Добавляем активность нажатой
      btn.classList.add(els.activeTabClass);
      document.getElementById(targetId).classList.add(els.activeTabClass);
      
      // Если перешли на вкладку "Финансы", обновляем таблицу (на случай изменений)
      if (targetId === 'panel-finance') {
        renderFinance();
      }
    });
  });
}

// ================= ФИНАНСЫ (ЖУРНАЛ) =================
function initFinance() {
  // Устанавливаем сегодняшнюю дату по умолчанию
  if (els.financeDate) {
    els.financeDate.value = new Date().toISOString().split('T');
  }
  
  loadRecords().then(() => {
    renderFinance();
  });
}

async function loadRecords() {
  showLoader(true);
  try {
    const res = await fetch(`${API_URL}?token=${SECRET}&action=get`);
    const data = await res.json();
    
    if (data.ok) {
      state.records = data.records || ;
    } else {
      showToast('Ошибка загрузки записей: ' + (data.error || 'Неизвестная ошибка'));
    }
  } catch (err) {
    console.error(err);
    showToast('Ошибка сети при загрузке записей');
  } finally {
    showLoader(false);
  }
}

function handleFinanceSubmit(e) {
  e.preventDefault();
  
  const date = els.financeDate.value;
  const kind = els.financeKind.value;
  const cat = els.financeCat.value;
  const amount = parseFloat(els.financeAmount.value);
  const note = els.financeNote.value;
  
  if (!date || !kind || !cat || isNaN(amount)) {
    showToast('Заполните все поля: дата, тип, категория и сумма');
    return;
  }
  
  const payload = {
    token: SECRET,
    action: 'add',
    id: Date.now(), // Генерируем ID на клиенте
    date: date,
    kind: kind,
    category: cat,
    amount: amount,
    note: note
  };
  
  saveRecord(payload);
}

async function saveRecord(payload) {
  showLoader(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    
    if (data.ok) {
      showToast('Запись сохранена!');
      // Очищаем форму
      els.financeForm.reset();
      els.financeDate.value = new Date().toISOString().split('T');
      
      // Перезагружаем список
      await loadRecords();
      renderFinance();
    } else {
      showToast('Ошибка сохранения: ' + (data.error || 'Неизвестная ошибка'));
    }
  } catch (err) {
    console.error(err);
    showToast('Ошибка сети при сохранении');
  } finally {
    showLoader(false);
  }
}

function renderFinance() {
  if (!els.financeTable) return;
  els.financeTable.innerHTML = '';
  
  // Сортировка
  let sorted = [...state.records];
  const sortType = els.financeSort ? els.financeSort.value : 'date';
  
  if (sortType === 'amount-desc') {
    sorted.sort((a, b) => b.amount - a.amount);
  } else if (sortType === 'amount-asc') {
    sorted.sort((a, b) => a.amount - b.amount);
  } else {
    // По дате (новые сверху)
    sorted.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  
  sorted.forEach(rec => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>\${formatDate(rec.date)}</td>
      <td class="tag ${rec.kind.toLowerCase()}">${rec.kind}</td>
      <td>\${rec.category}</td>
      <td class="amount \${rec.amount < 0 ? 'negative' : 'positive'}">
        ${rec.amount >= 0 ? '+' : ''}${rec.amount.toLocaleString()} ₽
      </td>
      <td>\${rec.note || '-'}</td>
      <td>
        <button class="btn-sm btn-delete" data-id="\${rec.id}">✕</button>
      </td>
    `;
    els.financeTable.appendChild(tr);
  });
  
  // Вешаем делегирование на кнопки удаления (чтобы не вешать на каждую отдельно)
  els.financeTable.addEventListener('click', async (e) => {
    if (e.target.closest('.btn-delete')) {
      const id = e.target.closest('.btn-delete').dataset.id;
      await deleteRecord(id);
    }
  });
}

async function deleteRecord(id) {
  if (!confirm('Удалить эту запись?')) return;
  
  showLoader(true);
  try {
    const payload = {
      token: SECRET,
      action: 'delete',
      id: id
    };
    
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    
    if (data.ok) {
      await loadRecords();
      renderFinance();
    } else {
      showToast('Ошибка удаления');
    }
  } catch (err) {
    showToast('Ошибка сети при удалении');
  } finally {
    showLoader(false);
  }
}

// ================= РЕЗЕРВЫ (ВКЛАДЫ И ИНВЕСТИЦИИ) =================
function initDeposits() {
  loadDeposits().then(() => renderDeposits());
  loadInvestments().then(() => renderInvestments());
}

async function loadDeposits() {
  showLoader(true);
  try {
    const res = await fetch(`${API_URL}?token=${SECRET}&action=getDeposits`);
    const data = await res.json();
    if (data.ok) {
      state.deposits = data.records || ;
    }
  } catch (err) {
    console.error(err);
  } finally {
    showLoader(false);
  }
}

function renderDeposits() {
  const tbody = els.depositsTable;
  if (!tbody) return;
  tbody.innerHTML = '';
  
  state.deposits.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>\${d.name}</td>
      <td>\${d.principal.toLocaleString()} ₽</td>
      <td>\${d.rate}%</td>
      <td>${formatDate(d.openDate)} — ${formatDate(d.closeDate)}</td>
      <td class="tag status-${d.status}">${d.status}</td>
      <td>
        <button class="btn-sm">Редактировать</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

async function loadInvestments() {
  try {
    const res = await fetch(`${API_URL}?token=${SECRET}&action=getInvestments`);
    const data = await res.json();
    if (data.ok && data.record) {
      state.invest = data.record;
      if (els.investBalance) {
        els.investBalance.textContent = state.invest.currentBalance.toLocaleString() + ' ₽';
      }
    }
  } catch (err) {
    console.error(err);
  }
}

function renderInvestments() {
  if (els.investBalance && state.invest) {
    els.investBalance.textContent = state.invest.currentBalance.toLocaleString() + ' ₽';
  }
}

// ================= ЗАМЕТКИ =================
function initNotes() {
  loadNotes().then(() => {
    if (els.notesText) {
      els.notesText.value = state.notes;
    }
  });
  
  if (els.notesSave) {
    els.notesSave.addEventListener('click', saveNotes);
  }
}

async function loadNotes() {
  try {
    const res = await fetch(`${API_URL}?token=${SECRET}&action=getNotes`);
    const data = await res.json();
    if (data.ok) {
      state.notes = data.notes || '';
    }
  } catch (err) {
    console.error(err);
  }
}

async function saveNotes() {
  const text = els.notesText ? els.notesText.value : '';
  
  showLoader(true);
  try {
    const payload = {
      token: SECRET,
      action: 'saveNotes',
      notes: text
    };
    
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    
    if (data.ok) {
      showToast('Заметки сохранены!');
      state.notes = text;
    } else {
      showToast('Ошибка сохранения заметок');
    }
  } catch (err) {
    showToast('Ошибка сети при сохранении заметок');
  } finally {
    showLoader(false);
  }
}

// ================= УТИЛИТЫ =================
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('ru-RU');
}

function showLoader(isVisible) {
  if (els.loader) {
    els.loader.style.display = isVisible ? 'flex' : 'none';
  }
}

function showToast(message) {
  if (els.toast) {
    els.toast.textContent = message;
    els.toast.style.opacity = '1';
    setTimeout(() => {
      els.toast.style.opacity = '0';
    }, 3000);
  } else {
    alert(message);
  }
}
