(function(){
  var VERSION='0.6.7';
  var ENDPOINT='https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec';
  var SECRET='koshka-2026-tl48xq91';
  var KEY='my-expenses-v1';
  var NOTE_KEY='my-notes-v1';
  var SAVING_CAT='Финансовая подушка';

  var MONTHS=['января','февраля','марта','апреля','мая','июня',
              'июля','августа','сентября','октября','ноября','декабря'];

  function el(id){return document.getElementById(id);}

  function money(n){
    return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)+' ₽';
  }

  var today=new Date();
  function localDate(d){
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }

  // «2026-11-21» -> «21 ноября 2026»
  function humanDate(s){
    var p=String(s).split('-');
    if(p.length!==3){return String(s);}
    return Number(p[2])+' '+MONTHS[Number(p[1])-1]+' '+p[0];
  }

  el('date').value=localDate(today);
  el('month').value=localDate(today).slice(0,7);

  function syncDateHuman(){
    el('dateHuman').textContent=el('date').value?humanDate(el('date').value):'';
  }
  syncDateHuman();

  var editingId=null;
  var records=[];
  try{
    var stored=localStorage.getItem(KEY);
    if(stored){records=JSON.parse(stored);}
    if(!Array.isArray(records)){records=[];}
  }catch(e){records=[];}

  // Старые записи подушки с категорией «—» приводим к нормальному названию
  function normalizeRecords(){
    records.forEach(function(r){
      if(r.kind==='saving'){r.category=SAVING_CAT;}
    });
  }
  normalizeRecords();

  function persist(){
    try{localStorage.setItem(KEY,JSON.stringify(records));}
    catch(e){el('message').textContent='Не удалось сохранить локально. Скачай резервную копию.';}
  }

  function safe(s){
    return String(s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }

  function kindWord(kind){
    if(kind==='income')return 'доход';
    if(kind==='saving')return 'подушка';
    return 'расход';
  }

  function kindCode(kind){
    if(kind==='доход')return 'income';
    if(kind==='подушка')return 'saving';
    return 'expense';
  }

  var CATS_EXPENSE=['Еда и вода','Регулярные траты','Бытовые траты','Транспорт','Здоровье','Развлечения','Подписки','Прочее'];
  var CATS_INCOME=['Зарплата','Другое поступление'];

  function fillFilterCategories(){
    var sel=el('filterCategory');
    var opts='<option value="all">Все категории</option>';
    CATS_EXPENSE.concat(CATS_INCOME).concat([SAVING_CAT]).forEach(function(c){
      opts+='<option value="'+c+'">'+safe(c)+'</option>';
    });
    sel.innerHTML=opts;
  }

  var MONTHS_EN={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function normDateStr(v){
    var s=String(v);
    if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
    var m=s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
    if(m)return m[3]+'-'+m[2]+'-'+m[1];
    m=s.match(/[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})(?:\s+(\d{4}))?/);
    if(m){
      var mo=MONTHS_EN[m[1].toLowerCase()];
      if(mo)return (m[3]||String(new Date().getFullYear()))+'-'+String(mo).padStart(2,'0')+'-'+String(Number(m[2])).padStart(2,'0');
    }
    return s.slice(0,10);
  }

  function sendToSheet(r){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    var payload={token:SECRET,id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount,note:r.note||''};
    fetch(ENDPOINT,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)})
      .then(function(){el('message').textContent='Запись сохранена и отправлена в Google Таблицу.';})
      .catch(function(){el('message').textContent='Сохранено на устройстве, но в таблицу не ушло — проверь интернет.';});
  }

  function sendDelete(r){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    var payload={token:SECRET,action:'delete',id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount};
    fetch(ENDPOINT,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)}).catch(function(){});
  }

  function sendUpdate(r){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    var payload={token:SECRET,action:'update',id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount,note:r.note||''};
    fetch(ENDPOINT,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)}).catch(function(){});
  }

  // ---------- Заметки: автосохранение и подгрузка ----------
  var noteSaveTimer=null;

  function noteText(){return el('notesField').value;}

  function noteLocalSave(t){
    try{localStorage.setItem(NOTE_KEY,t);}catch(e){}
  }

  function noteSend(t){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    var payload={token:SECRET,action:'saveNote',note:t};
    fetch(ENDPOINT,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain'},body:JSON.stringify(payload)})
      .then(function(){el('noteStatus').textContent='Заметка сохранена в таблицу.';})
      .catch(function(){el('noteStatus').textContent='Заметка сохранена на устройстве, но в таблицу не ушла — проверь интернет.';});
  }

  function onNoteInput(){
    var t=noteText();
    noteLocalSave(t);
    el('noteStatus').textContent='Сохраняю…';
    if(noteSaveTimer){clearTimeout(noteSaveTimer);}
    noteSaveTimer=setTimeout(function(){
      noteSaveTimer=null;
      noteSend(noteText());
    },1500);
  }

  try{
    var savedNote=localStorage.getItem(NOTE_KEY);
    if(savedNote){el('notesField').value=savedNote;}
  }catch(e){}

  function loadFromSheet(silent){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    if(!silent){el('message').textContent='Загружаю из таблицы…';}
    fetch(ENDPOINT+'?token='+encodeURIComponent(SECRET),{method:'GET',mode:'cors'})
      .then(function(r){return r.json();})
      .then(function(data){
        if(!data.ok){throw new Error(data.error||'bad');}
        var fresh=data.records.map(function(r){
          return {id:Number(r.id)||Date.now(),date:normDateStr(r.date),kind:kindCode(String(r.kind).trim().toLowerCase()),category:String(r.category),amount:Number(r.amount),note:r.note||''};
        }).filter(function(r){
          return /^\d{4}-\d{2}-\d{2}$/.test(r.date)&&isFinite(r.amount)&&r.amount>0;
        });
        var seen={};
        fresh=fresh.filter(function(r){
          if(seen[r.id]){return false;}
          seen[r.id]=true;
          return true;
        });
        records=fresh;
        normalizeRecords();
        persist();
        render();
        el('message').textContent='Загружено из таблицы: '+fresh.length+' записей.';
        if(typeof data.note==='string'){
          el('notesField').value=data.note;
          noteLocalSave(data.note);
        }
      })
      .catch(function(){
        el('message').textContent=silent?'':'Не удалось загрузить из таблицы. Проверь интернет и попробуй ещё раз.';
      });
  }

  // ---------- Кнопки «Тип записи» и «Категория» (форма добавления) ----------
  var pickedKind=null;
  var pickedCategory=null;

  function markKind(kindBox,activeKind){
    Array.prototype.forEach.call(kindBox.querySelectorAll('.kind-btn'),function(b){
      b.classList.toggle('active',b.getAttribute('data-kind')===activeKind);
    });
  }

  function renderAddKind(){
    markKind(el('kindButtons'),pickedKind);
  }

  function renderAddCats(){
    var box=el('catButtons');
    var lbl=el('catLabel');
    box.innerHTML='';
    if(!pickedKind||pickedKind==='saving'){
      if(pickedKind==='saving'){pickedCategory=SAVING_CAT;}
      lbl.style.display='none';
      box.style.display='none';
      return;
    }
    var list=(pickedKind==='income')?CATS_INCOME:CATS_EXPENSE;
    lbl.style.display='block';
    box.style.display='flex';
    list.forEach(function(c){
      var b=document.createElement('button');
      b.type='button';
      b.className='cat-btn'+(pickedCategory===c?' active':'');
      b.textContent=c;
      b.addEventListener('click',function(){pickedCategory=c;renderAddCats();});
      box.appendChild(b);
    });
  }

  el('kindButtons').addEventListener('click',function(e){
    var b=e.target.closest('.kind-btn');
    if(!b){return;}
    var k=b.getAttribute('data-kind');
    if(pickedKind===k){ // повторное нажатие — свернуть
      pickedKind=null;
      pickedCategory=null;
    }else{
      pickedKind=k;
      pickedCategory=null;
    }
    renderAddKind();
    renderAddCats();
  });

  // ---------- Кнопки «Тип записи» и «Категория» (форма редактирования) ----------
  var editPickedKind=null;
  var editPickedCategory=null;

  function renderEditKind(){
    markKind(el('editKindButtons'),editPickedKind);
  }

  function renderEditCats(){
    var box=el('editCatButtons');
    var lbl=el('editCatLabel');
    box.innerHTML='';
    if(!editPickedKind||editPickedKind==='saving'){
      if(editPickedKind==='saving'){editPickedCategory=SAVING_CAT;}
      lbl.style.display='none';
      box.style.display='none';
      return;
    }
    var list=(editPickedKind==='income')?CATS_INCOME.slice():CATS_EXPENSE.slice();
    if(editPickedCategory&&editPickedCategory!==SAVING_CAT&&list.indexOf(editPickedCategory)<0){
      list.unshift(editPickedCategory);
    }
    lbl.style.display='block';
    box.style.display='flex';
    list.forEach(function(c){
      var b=document.createElement('button');
      b.type='button';
      b.className='cat-btn'+(editPickedCategory===c?' active':'');
      b.textContent=c;
      b.addEventListener('click',function(){editPickedCategory=c;renderEditCats();});
      box.appendChild(b);
    });
  }

  el('editKindButtons').addEventListener('click',function(e){
    var b=e.target.closest('.kind-btn');
    if(!b){return;}
    var k=b.getAttribute('data-kind');
    if(editPickedKind===k){
      editPickedKind=null;
      editPickedCategory=null;
    }else{
      editPickedKind=k;
      editPickedCategory=null;
    }
    renderEditKind();
    renderEditCats();
  });

  // ---------- Список ----------
  function render(){
    var m=el('month').value;
    var fk=el('filterKind').value;
    var fc=el('filterCategory').value;

    var monthList=records.filter(function(r){return r.date.slice(0,7)===m;});
    monthList.sort(function(a,b){return b.date.localeCompare(a.date)||b.id-a.id;});

    var list=monthList.filter(function(r){
      if(fk!=='all'&&r.kind!==fk){return false;}
      if(fc!=='all'&&r.category!==fc){return false;}
      return true;
    });

    function sum(type){
      return monthList.filter(function(r){return r.kind===type;}).reduce(function(a,r){return a+r.amount;},0);
    }
    var income=sum('income'),spent=sum('expense'),saving=sum('saving');

    el('income').textContent=money(income);
    el('spent').textContent=money(spent);
    el('savings').textContent=money(saving);
    var balance=income-spent-saving;
    el('balance').textContent=money(balance);

    var card=el('balance').closest('.stat-card');
    card.classList.remove('bal-red','bal-yellow','bal-green','bal-gold','bal-crimson');
    if(balance<-5000){card.classList.add('bal-crimson');}
    else if(balance<=0){card.classList.add('bal-red');}
    else if(balance<=5000){card.classList.add('bal-yellow');}
    else{card.classList.add('bal-green');}

    var cats={};
    monthList.filter(function(r){return r.kind==='expense';}).forEach(function(r){
      if(!cats[r.category]){cats[r.category]=0;}
      cats[r.category]+=r.amount;
    });
    var parts=Object.keys(cats).sort(function(a,b){return cats[b]-cats[a];}).map(function(k){
      return safe(k)+': <b>'+money(cats[k])+'</b>';
    });
    el('categoryTotals').innerHTML=parts.length?parts.join(' · '):'Расходов по категориям пока нет.';

    el('count').textContent=list.length+' записей'+(list.length!==monthList.length?' (из '+monthList.length+')':'');

    if(!list.length){
      el('entries').innerHTML='<div class="empty">'+(monthList.length?'Под фильтр ничего не попало.':'За этот месяц записей пока нет.')+'</div>';
      return;
    }

    var daySums={};
    monthList.forEach(function(r){
      if(r.kind!=='expense'){return;}
      if(!daySums[r.date]){daySums[r.date]=0;}
      daySums[r.date]+=r.amount;
    });

    var html='';
    var currentDay=null;
    list.forEach(function(r){
      if(r.date!==currentDay){
        currentDay=r.date;
        var ds=daySums[r.date]||0;
        var pillCls=ds>5000?'p-red':(ds>1000?'p-yellow':'p-green');
        html+='<div class="day-head"><span class="day-date">'+safe(humanDate(r.date))+'</span>'
          +'<span class="day-pill '+pillCls+'">Расходы: '+money(ds)+'</span></div>';
      }
      var label=r.kind==='income'?'Доход':(r.kind==='saving'?'Подушка безопасности':'Расход');
      var sign=r.kind==='expense'?'−':'+';
      html+='<div class="entry"><div class="row">'
        +'<div style="min-width:0"><div class="entry-title">'+safe(r.category)+(r.note?' — '+safe(r.note):'')+'</div>'
        +'<div class="entry-meta">'+safe(humanDate(r.date))+' · '+label+'</div></div>'
        +'<div class="row"><span class="amount">'+sign+money(r.amount)+'</span>'
        +'<button class="btn-edit" type="button" data-edit="'+r.id+'">✎</button>'
        +'<button class="btn-danger" type="button" data-del="'+r.id+'">Удалить</button></div>'
        +'</div></div>';
    });
    el('entries').innerHTML=html;
  }

  // ---------- Форма добавления ----------
  el('form').addEventListener('submit',function(e){
    e.preventDefault();
    if(!pickedKind){
      el('message').textContent='Выбери тип записи.';
      return;
    }
    if(pickedKind!=='saving'&&!pickedCategory){
      el('message').textContent='Выбери категорию.';
      return;
    }
    var amount=Number(el('amount').value);
    if(!Number.isFinite(amount)||amount<=0){
      el('message').textContent='Введи сумму больше нуля.';
      return;
    }
    var rec={
      id:Date.now()+Math.floor(Math.random()*1000),
      date:el('date').value,
      kind:pickedKind,
      category:pickedKind==='saving'?SAVING_CAT:pickedCategory,
      amount:amount,
      note:el('note').value.trim()
    };
    records.push(rec);
    persist();
    el('month').value=rec.date.slice(0,7);
    render();
    sendToSheet(rec);
    el('amount').value='';
    el('note').value='';
    pickedKind=null;
    pickedCategory=null;
    renderAddKind();
    renderAddCats();
  });

  el('date').addEventListener('change',syncDateHuman);
  el('editDate').addEventListener('change',function(){
    el('editDateHuman').textContent=el('editDate').value?humanDate(el('editDate').value):'';
  });

  // ---------- Кнопки в списке ----------
  el('entries').addEventListener('click',function(e){
    var d=e.target.closest('[data-del]');
    if(d){
      var id=Number(d.getAttribute('data-del'));
      var idx=-1;
      for(var i=0;i<records.length;i++){if(Number(records[i].id)===id){idx=i;break;}}
      if(idx<0){return;}
      sendDelete(records[idx]);
      records.splice(idx,1);
      persist();
      render();
      el('message').textContent='Запись удалена на устройстве и в таблице.';
      return;
    }
    var b=e.target.closest('[data-edit]');
    if(!b){return;}
    var rec=null;
    for(var j=0;j<records.length;j++){if(Number(records[j].id)===Number(b.getAttribute('data-edit'))){rec=records[j];break;}}
    if(!rec){return;}
    editingId=rec.id;
    el('editId').value=rec.id;
    el('editDate').value=rec.date;
    el('editDateHuman').textContent=humanDate(rec.date);
    el('editAmount').value=rec.amount;
    el('editNote').value=rec.note||'';
    editPickedKind=rec.kind;
    editPickedCategory=rec.category;
    renderEditKind();
    renderEditCats();
    el('editPanel').style.display='block';
    el('editPanel').scrollIntoView({behavior:'smooth',block:'start'});
  });

  // ---------- Форма редактирования ----------
  el('editForm').addEventListener('submit',function(e){
    e.preventDefault();
    if(!editPickedKind){
      el('message').textContent='Выбери тип записи.';
      return;
    }
    if(editPickedKind!=='saving'&&!editPickedCategory){
      el('message').textContent='Выбери категорию.';
      return;
    }
    var amount=Number(el('editAmount').value);
    if(!Number.isFinite(amount)||amount<=0){
      el('message').textContent='Введи сумму больше нуля.';
      return;
    }
    var idx=-1;
    for(var i=0;i<records.length;i++){if(Number(records[i].id)===editingId){idx=i;break;}}
    if(idx<0){closeEdit();return;}
    records[idx].date=el('editDate').value;
    records[idx].kind=editPickedKind;
    records[idx].category=editPickedKind==='saving'?SAVING_CAT:editPickedCategory;
    records[idx].amount=amount;
    records[idx].note=el('editNote').value.trim();
    persist();
    el('month').value=records[idx].date.slice(0,7);
    render();
    sendUpdate(records[idx]);
    closeEdit();
    el('message').textContent='Изменения сохранены на устройстве и отправлены в таблицу.';
  });

  function closeEdit(){
    editingId=null;
    el('editPanel').style.display='none';
    el('editForm').reset();
    editPickedKind=null;
    editPickedCategory=null;
    renderEditKind();
    renderEditCats();
  }

  el('editCancel').addEventListener('click',closeEdit);

  el('month').addEventListener('change',render);
  el('filterKind').addEventListener('change',render);
  el('filterCategory').addEventListener('change',render);

  // ---------- Экспорт CSV ----------
  el('export').addEventListener('click',function(){
    var m=el('month').value;
    var rows=records.filter(function(r){return r.date.slice(0,7)===m;})
      .sort(function(a,b){return a.date.localeCompare(b.date);});
    var csv='Дата;Тип;Категория;Сумма;Комментарий;ID\n';
    rows.forEach(function(r){
      csv+=[r.date,kindWord(r.kind),r.category,String(r.amount).replace('.',','),(r.note||'').replace(/;/g,','),r.id].join(';')+'\n';
    });
    download('\uFEFF'+csv,'finance-'+m+'.csv','text/csv;charset=utf-8');
  });

  // ---------- Резервная копия ----------
  el('backup').addEventListener('click',function(){
    var payload=JSON.stringify({version:VERSION,saved:new Date().toISOString(),records:records,note:el('notesField').value},null,2);
    download(payload,'finance-backup-'+localDate(new Date())+'.json','application/json');
  });

  el('restore').addEventListener('change',function(e){
    var file=e.target.files&&e.target.files[0];
    if(!file){return;}
    var reader=new FileReader();
    reader.onload=function(){
      try{
        var data=JSON.parse(String(reader.result));
        if(!Array.isArray(data.records)){throw new Error('bad');}
        records=data.records.filter(function(r){
          return r&&/^\d{4}-\d{2}-\d{2}$/.test(String(r.date))&&isFinite(Number(r.amount))&&Number(r.amount)>0;
        }).map(function(r){
          return {id:Number(r.id)||Date.now(),date:String(r.date),kind:kindCode(kindWord(r.kind)),category:String(r.category),amount:Number(r.amount),note:r.note||''};
        });
        normalizeRecords();
        persist();
        render();
        if(typeof data.note==='string'){
          el('notesField').value=data.note;
          noteLocalSave(data.note);
          noteSend(data.note);
        }
        el('message').textContent='Восстановлено записей: '+records.length+'.';
      }catch(err){
        el('message').textContent='Не удалось прочитать файл копии.';
      }
      e.target.value='';
    };
    reader.readAsText(file);
  });

  function download(content,filename,mime){
    var blob=new Blob([content],{type:mime});
    var url=URL.createObjectURL(blob);
    var a=document.createElement('a');
    a.href=url;
    a.download=filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){URL.revokeObjectURL(url);},1000);
  }

  // ---------- Синхронизация ----------
  el('sync').addEventListener('click',function(){loadFromSheet(false);});

  el('notesField').addEventListener('input',onNoteInput);

  // ---------- Старт ----------
  fillFilterCategories();
  render();
  loadFromSheet(true);
})();
