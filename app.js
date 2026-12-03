(function(){
  var VERSION='0.6.2';
  var ENDPOINT='https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec';
  var SECRET='koshka-2026-tl48xq91';
  var KEY='my-expenses-v1';

  var dateFormatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  function el(id){return document.getElementById(id);}

  function money(n){
    return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n)+' ₽';
  }

  var today=new Date();
  function localDate(d){
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }

  function humanDate(s){
    var p=String(s).split('-');
    if(p.length!==3){return String(s);}
    // new Date(year, monthIndex, day) — месяц с 0
    var d = new Date(Number(p), Number(p)-1, Number(p)); [1](https://sky.pro/wiki/javascript/instrumenty-dlya-otladki-veb-prilozhenij/)[2](https://www.vbr.ru/otvety/lichnye-finansy/pocemy-ne-rabotaet-vase-prilojenie-/)
    if (isNaN(d.getTime())) return String(s);
    return dateFormatter.format(d);
  }

  // Ставим сегодняшнюю дату в поле ввода
  el('date').value=localDate(today);
  el('month').value=localDate(today).slice(0,7);

  var editingId=null;
  var records=;
  try{
    var stored=localStorage.getItem(KEY);
    if(stored){
      var parsed=JSON.parse(stored);
      if(Array.isArray(parsed)){
        records=parsed;
      }
    }
  }catch(e){
    records=;
  }

  function persist(){
    try{localStorage.setItem(KEY,JSON.stringify(records));}
    catch(e){el('message').textContent='Не удалось сохранить локально.';}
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

  function updateCategories(){
    var kind=el('kind').value;
    var sel=el('category');
    if(kind==='saving'){
      sel.innerHTML='<option value="—">—</option>';
      sel.disabled=true;
      return;
    }
    var list=(kind==='income')?CATS_INCOME:CATS_EXPENSE;
    sel.innerHTML=list.map(function(c){return '<option value="'+c+'">'+safe(c)+'</option>';}).join('');
    sel.disabled=false;
  }

  el('kind').addEventListener('change',updateCategories);

  function fillFilterCategories(){
    var sel=el('filterCategory');
    var opts='<option value="all">Все категории</option>';
    CATS_EXPENSE.concat(CATS_INCOME).forEach(function(c){
      opts+='<option value="'+c+'">'+safe(c)+'</option>';
    });
    opts+='<option value="—">— (подушка)</option>';
    sel.innerHTML=opts;
  }

  var MONTHS_EN={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function normDateStr(v){
    var s=String(v);
    if(/^\d{4}-\d{2}-\d{2}/.test(s))return s.slice(0,10);
    var m=s.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
    if(m)return m+'-'+m+'-'+m; [3](https://webapps.stackexchange.com/questions/118688/how-to-format-the-time-in-this-google-apps-script)[2](https://www.vbr.ru/otvety/lichnye-finansy/pocemy-ne-rabotaet-vase-prilojenie-/)[1](https://sky.pro/wiki/javascript/instrumenty-dlya-otladki-veb-prilozhenij/)
    m=s.match(/[A-Za-z]{3}\s+([A-Za-z]{3})\s+(\d{1,2})(?:\s+(\d{4}))?/);
    if(m){
      var mo=MONTHS_EN[m.toLowerCase()]; [1](https://sky.pro/wiki/javascript/instrumenty-dlya-otladki-veb-prilozhenij/)
      if(mo)return (m||String(new Date().getFullYear()))+'-'+String(mo).padStart(2,'0')+'-'+String(Number(m)).padStart(2,'0'); [3](https://webapps.stackexchange.com/questions/118688/how-to-format-the-time-in-this-google-apps-script)[2](https://www.vbr.ru/otvety/lichnye-finansy/pocemy-ne-rabotaet-vase-prilojenie-/)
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
          return /^\d{4}-\d{2}-\d{2}\$/.test(r.date)&&isFinite(r.amount)&&r.amount>0;
        });
        var seen={};
        fresh=fresh.filter(function(r){
          if(seen[r.id]){return false;}
          seen[r.id]=true;
          return true;
        });
        records=fresh;
        persist();
        render();
        el('message').textContent='Загружено из таблицы: '+fresh.length+' записей.';
      })
      .catch(function(){
        el('message').textContent=silent?'':'Не удалось загрузить из таблицы. Проверь интернет и попробуй ещё раз.';
      });
  }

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
      var day=r.date.slice(0,10);
      if(day!==currentDay){
        currentDay=day;
        html+='<div class="day-head"><span class="day-date">'+humanDate(day)+'</span><span class="day-pill '+
          (r.kind==='income'?'p-green':(r.kind==='saving'?'p-yellow':'p-red'))+
          '">'+kindWord(r.kind)+'</span></div>';
      }
      html+='<div class="entry"><div class="entry-title">'+safe(r.category||'Без категории')+(r.note?' <span class="muted">('+safe(r.note)+')</span>':'')+'</div>'+
        '<div class="entry-meta"><span class="amount">'+money(r.amount)+'</span> · '+humanDate(r.date)+'</div>'+
        '<div class="actions"><button class="btn-edit" type="button" data-id="'+r.id+'">Изменить</button> <button class="btn-danger" type="button" data-id="'+r.id+'">Удалить</button></div></div>';
    });
    el('entries').innerHTML=html;

    // Привязываем обработчики к кнопкам (если они уже есть — можно вынести в отдельный init)
    var editBtns=el('entries').querySelectorAll('.btn-edit');
    editBtns.forEach(function(b){b.addEventListener('click',function(){editRecord(this.getAttribute('data-id'));},false);});
    var delBtns=el('entries').querySelectorAll('.btn-danger');
    delBtns.forEach(function(b){b.addEventListener('click',function(){deleteRecord(this.getAttribute('data-id'));},false);});
  }

  function editRecord(id){
    var r=records.find(function(x){return x.id==id;});
    if(!r){return;}
    editingId=r.id;
    el('editId').value=r.id;
    el('editDate').value=r.date;
    el('editKind').value=r.kind;
    updateEditCategory(r.kind,r.category);
    el('editAmount').value=r.amount;
    el('editNote').value=r.note||'';
    el('editPanel').style.display='block';
  }

  function updateEditCategory(kind,selected){
    var sel=el('editCategory');
    if(kind==='saving'){
      sel.innerHTML='<option value="—">—</option>';
      sel.disabled=true;
      return;
    }
    var list=(kind==='income')?CATS_INCOME:CATS_EXPENSE;
    sel.innerHTML=list.map(function(c){
      var selAttr=c===selected?' selected':'';
      return '<option value="'+c+'"'+selAttr+'>'+safe(c)+'</option>';
    }).join('');
    sel.disabled=false;
  }

  function deleteRecord(id){
    if(!confirm('Удалить эту запись?'))return;
    var idx=records.findIndex(function(x){return x.id==id;});
    if(idx===-1){return;}
    var r=records[idx];
    sendDelete(r);
    records.splice(idx,1);
    persist();
    render();
    el('message').textContent='Запись удалена.';
  }

  el('form').addEventListener('submit',function(e){
    e.preventDefault();
    var date=el('date').value;
    var kind=el('kind').value;
    var category=el('category').value;
    var amount=Number(el('amount').value);
    var note=el('note').value.trim();
    if(!date||!kind||!amount||amount<=0){return;}
    var r={
      id:Date.now(),
      date:date,
      kind:kind,
      category:category,
      amount:amount,
      note:note
    };
    records.push(r);
    persist();
    sendToSheet(r);
    render();
    el('message').textContent='Запись добавлена.';
    el('form').reset();
    el('date').value=localDate(today);
  });

  el('editForm').addEventListener('submit',function(e){
    e.preventDefault();
    if(!editingId){return;}
    var r=records.find(function(x){return x.id==editingId;});
    if(!r){return;}
    r.date=el('editDate').value;
    r.kind=el('editKind').value;
    r.category=el('editCategory').value;
    r.amount=Number(el('editAmount').value);
    r.note=el('editNote').value.trim();
    persist();
    sendUpdate(r);
    render();
    el('message').textContent='Запись обновлена.';
    el('editPanel').style.display='none';
  });

  el('editCancel').addEventListener('click',function(){
    el('editPanel').style.display='none';
  });

  el('sync').addEventListener('click',function(){loadFromSheet(false);});
  el('export').addEventListener('click',function(){
    var csv='id,date,kind,category,amount,note\n';
    records.forEach(function(r){
      csv+=r.id+','+r.date+','+r.kind+',"'+r.category.replace(/"/g,'""')+'",'+r.amount+',"'+(r.note||'').replace(/"/g,'""")+'"\n';
    });
    var blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
    var url=URL.createObjectURL(blob);
    var a=document.createElement('a');
    a.href=url;
    a.download='finances-export.csv';
    a.click();
  });

  el('backup').addEventListener('click',function(){
    var blob=new Blob([JSON.stringify(records,null,2)],{type:'application/json'});
    var url=URL.createObjectURL(blob);
    var a=document.createElement('a');
    a.href=url;
    a.download='finances-backup.json';
    a.click();
  });

  el('restore').addEventListener('change',function(e){
    var file=e.target.files;
    if(!file){return;}
    var reader=new FileReader();
    reader.onload=function(ev){
      try{
        var data=JSON.parse(ev.target.result);
        if(Array.isArray(data)){
          records=data;
          persist();
          render();
          el('message').textContent='Резервная копия восстановлена.';
        }else{
          el('message').textContent='Ошибка: файл не содержит массив записей.';
        }
      }catch(ex){
        el('message').textContent='Ошибка при чтении файла: '+ex.message;
      }
    };
    reader.readAsText(file);
  });

  fillFilterCategories();
  render();
})();
