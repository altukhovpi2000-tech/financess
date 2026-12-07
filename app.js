(function(){
  var VERSION='0.10.00';
  var ENDPOINT='https://script.google.com/macros/s/AKfycbyPS6WBIB-y7VlY_MQYNRMFkTU2IOQpPYtxNJ3nhrApTXlqcmtFOKhWNfhw2AkSUkfDfw/exec';
  var SECRET='koshka-2026-tl48xq91';
  var KEY='my-expenses-v1';
  var NOTE_KEY='my-notes-v1';
  var DEP_KEY='my-deposits-v1';
  var INV_KEY='my-inv-v1';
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

  function parseYMD(s){
    var p=String(s).split('-');
    return new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));
  }
  function addMonths(d,n){
    var y=d.getFullYear()+Math.floor((d.getMonth()+n)/12);
    var m=(d.getMonth()+n)%12;
    var dim=new Date(y,m+1,0).getDate();
    return new Date(y,m,Math.min(d.getDate(),dim));
  }
  function daysBetween(a,b){return Math.round((b-a)/86400000);}
  function isDateOk(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s||''));}

  // Подписи даты закрытия по сроку в месяцах (формы открытия вклада)
  function syncDepClose(){
    var od=el('depOpen').value;
    var n=Math.floor(Number(el('depMonths').value));
    if(isDateOk(od)&&isFinite(n)&&n>=1){
      el('depCloseHuman').textContent='Вклад закроется: '+humanDate(localDate(addMonths(parseYMD(od),n)));
    }else{el('depCloseHuman').textContent='';}
  }
  function syncDepQClose(){
    var od=el('date').value;
    var n=Math.floor(Number(el('depQMonths').value));
    if(isDateOk(od)&&isFinite(n)&&n>=1){
      el('depQCloseHuman').textContent='Вклад закроется: '+humanDate(localDate(addMonths(parseYMD(od),n)));
    }else{el('depQCloseHuman').textContent='';}
  }
    function syncReopenClose(){
    var od=el('actNewOpen').value;
    var n=Math.floor(Number(el('actNewMonths').value));
    if(isDateOk(od)&&isFinite(n)&&n>=1){
      el('actNewCloseHuman').textContent='Вклад закроется: '+humanDate(localDate(addMonths(parseYMD(od),n)));
    }else{el('actNewCloseHuman').textContent='';}
  }
  

  el('date').value=localDate(today);
  el('month').value=localDate(today).slice(0,7);
  el('opsMonth').value=el('month').value;


  function syncDateHuman(){
    el('dateHuman').textContent=el('date').value?humanDate(el('date').value):'';
  }
  syncDateHuman();

  // ---------- Записи ----------
  var editingId=null;
  var records=[];
  try{
    var stored=localStorage.getItem(KEY);
    if(stored){records=JSON.parse(stored);}
    if(!Array.isArray(records)){records=[];}
  }catch(e){records=[];}

    function normalizeRecords(){
    records.forEach(function(r){
      if(r.kind==='saving'){r.kind='reserve';r.category=SAVING_CAT;}
      if(r.kind==='reserve'&&r.category==='Вклад'){r.kind='expense';}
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

  function newId(){return Date.now()+Math.floor(Math.random()*100000);}

  function kindWord(kind){
    if(kind==='income')return 'доход';
    if(kind==='reserve')return 'резерв';
    if(kind==='saving')return 'подушка';
    return 'расход';
  }

  function kindCode(kind){
    var k=String(kind).trim().toLowerCase();
    if(k==='доход')return 'income';
    if(k==='резерв')return 'reserve';
    if(k==='подушка')return 'saving';
    return 'expense';
  }

  var CATS_EXPENSE=['Еда и вода','Регулярные траты','Бытовые траты','Транспорт','Здоровье','Развлечения','Подписки','Прочее'];
  var CATS_INCOME=['Зарплата','Другое поступление'];
  var CATS_RESERVE=[SAVING_CAT,'Вклад','Инвестиции'];

    // Список категорий фильтра зависит от выбранного типа записи
  function fillFilterCategories(){
    var fk=el('filterKind').value;
    var sel=el('filterCategory');
    var seen={};
    var cats=[];
    function push(c){if(c&&!seen[c]){seen[c]=1;cats.push(c);}}
    if(fk==='income'){CATS_INCOME.forEach(push);}
    else if(fk==='reserve'){CATS_RESERVE.forEach(push);}
    else if(fk==='expense'){CATS_EXPENSE.forEach(push);}
    else{CATS_EXPENSE.forEach(push);CATS_INCOME.forEach(push);CATS_RESERVE.forEach(push);}
    records.forEach(function(r){
      if(r.category&&r.kind===fk){push(r.category);}
    });
    var opts='<option value="all">Все категории</option>';
    cats.forEach(function(c){opts+='<option value="'+c+'">'+safe(c)+'</option>';});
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

  var PEND_KEY='my-pending-v1';
  var pending=[];
  var flushing=false;
  var flushTimer=null;
  var flushFails=0;
  try{pending=JSON.parse(localStorage.getItem(PEND_KEY)||'[]');}catch(e){pending=[];}
  if(!Array.isArray(pending)){pending=[];}
  function persistPending(){try{localStorage.setItem(PEND_KEY,JSON.stringify(pending));}catch(e){}}
  function queuePending(payload){pending.push(payload);persistPending();}
  function buildQuery(payload){
    var parts=[];
    for(var k in payload){
      if(payload[k]===undefined||payload[k]===null)continue;
      parts.push(encodeURIComponent(k)+'='+encodeURIComponent(payload[k]));
    }
    return parts.join('&');
  }
  var jsonpSeq=0;
  function requestSheet(payload,onOk,onReject,onNetFail){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    var cbName='__cb'+(++jsonpSeq)+'_'+Date.now();
    var s=document.createElement('script');
    var done=false;
    function cleanup(){
      if(s.parentNode)s.parentNode.removeChild(s);
      try{delete window[cbName];}catch(e){window[cbName]=undefined;}
    }
    var timer=setTimeout(function(){
      if(done)return;done=true;
      cleanup();
      if(onNetFail)onNetFail('нет связи с таблицей (интернет или сервер не отвечает)');
    },15000);
    window[cbName]=function(data){
      if(done)return;done=true;
      clearTimeout(timer);
      cleanup();
      if(data&&data.ok){if(onOk)onOk();}
      else if(onReject)onReject('сервер отклонил: '+((data&&data.error)||'причина неизвестна'));
    };
    s.onerror=function(){
      if(done)return;done=true;
      clearTimeout(timer);
      cleanup();
      if(onNetFail)onNetFail('нет связи с таблицей (интернет или сервер не отвечает)');
    };
    s.src=ENDPOINT+'?'+buildQuery(payload)+'&callback='+cbName;
    (document.head||document.documentElement).appendChild(s);
  }
  function flushPending(){
    if(flushing||!pending.length){return;}
    flushing=true;
    var payload=pending[0];
    requestSheet(payload,
      function(){
        flushing=false;flushFails=0;
        pending.shift();persistPending();
        el('message').textContent='Из очереди отправлено, осталось: '+pending.length+'.';
        if(pending.length){setTimeout(flushPending,800);}
      },
      function(t){
        flushing=false;
        pending.shift();persistPending();
        el('message').textContent='Из очереди: '+t+' — запись удалена из очереди.';
      },
      function(t){
        flushing=false;flushFails++;
        if(flushFails<5){
          el('message').textContent='В очереди записей: '+pending.length+'. Связи пока нет — повторю через 10 секунд.';
          if(flushTimer)clearTimeout(flushTimer);
          flushTimer=setTimeout(flushPending,10000);
        }else{
          el('message').textContent='В очереди записей: '+pending.length+'. Не смог дозвониться — попробую при появлении сети или после следующего действия.';
        }
      });
  }
  window.addEventListener('online',function(){flushFails=0;flushPending();});
  flushPending();

  function postToSheet(payload,onOk,onFail){
    requestSheet(payload,
      function(){ if(onOk)onOk(); if(pending.length){setTimeout(flushPending,800);} },
      function(t){ if(onFail)onFail(t); },
      function(t){ queuePending(payload); if(onFail)onFail('нет связи с таблицей — запись в очереди, уйдёт автоматически'); });
  }
  
  function sendToSheet(r){
    postToSheet({token:SECRET,action:'add',id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount,note:r.note||''},
      function(){el('message').textContent='Запись сохранена и отправлена в Google Таблицу.';},
      function(t){el('message').textContent='Сохранено на устройстве, но в таблицу не ушло: '+t;});
  }


  function sendDelete(r){
    postToSheet({token:SECRET,action:'delete',id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount},
      null,
      function(t){el('message').textContent='Удалено на устройстве, но из таблицы не удалилось: '+t;});
  }

  function sendUpdate(r){
    postToSheet({token:SECRET,action:'update',id:r.id,date:r.date,kind:kindWord(r.kind),category:r.category,amount:r.amount,note:r.note||''},
      null,
      function(t){el('message').textContent='Изменения сохранены локально, но в таблицу не ушли: '+t;});
  }

  function addJournalRecord(kind,category,amount,date,note){
    var rec={id:newId(),date:date,kind:kind,category:category,amount:amount,note:note||''};
    records.push(rec);
    persist();
    el('month').value=rec.date.slice(0,7);
    el('opsMonth').value=rec.date.slice(0,7);
    render();
    sendToSheet(rec);
    return rec;
  }

  // ---------- Заметки ----------
  var noteSaveTimer=null;

  function noteText(){return el('notesField').value;}

  function noteLocalSave(t){
    try{localStorage.setItem(NOTE_KEY,t);}catch(e){}
  }

  function noteSend(t){
    postToSheet({token:SECRET,action:'saveNote',note:t},
      function(){el('noteStatus').textContent='Заметка сохранена в таблицу.';},
      function(t2){el('noteStatus').textContent='Заметка сохранена на устройстве, но в таблицу не ушла — '+t2;});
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

  // ---------- Вклады: состояние ----------
  var deposits=[];
  try{
    var sd=localStorage.getItem(DEP_KEY);
    if(sd){deposits=JSON.parse(sd);}
    if(!Array.isArray(deposits)){deposits=[];}
  }catch(e){deposits=[];}

  function persistDep(){
    try{localStorage.setItem(DEP_KEY,JSON.stringify(deposits));}catch(e){}
  }

  function sendDeposit(dep,action){
    postToSheet({token:SECRET,action:action||'depUpdate',id:dep.id,name:dep.name,openDate:dep.openDate,
      closeDate:dep.closeDate,principal:dep.principal,rate:dep.rate,withdrawnInterest:dep.withdrawnInterest||0,
      carriedInterest:dep.carriedInterest||0,
      status:dep.status,history:dep.history||[],lastUpdated:dep.lastUpdated||new Date().toISOString()},
      null,
      function(t){el('message').textContent='Вклад не сохранился в таблицу: '+t;});
  }


  function findDep(id){
    for(var i=0;i<deposits.length;i++){if(Number(deposits[i].id)===Number(id))return deposits[i];}
    return null;
  }

  // ---------- Вклады: математика ----------
  // Внутри срока тело фиксировано, проценты капают простыми по дням и копятся —
  // снимать можно в любой момент. При пролонгации неснятые проценты
  // капитализируются: врастают в тело, и новый срок считается от новой базы.
  function depAccruedTo(dep,dateStr){
    if(!isDateOk(dateStr))return 0;
    var open=parseYMD(dep.openDate);
    var t=parseYMD(dateStr);
    if(t<=open)return 0;
    return (Number(dep.principal)||0)*(Number(dep.rate)||0)/100*daysBetween(open,t)/365;
  }

  function depTotalNow(dep){
    var d=dep.status==='closed'?dep.closeDate:localDate(today);
    return Math.max(0,(Number(dep.principal)||0)+depAccruedTo(dep,d)
      +(Number(dep.carriedInterest)||0)-(Number(dep.withdrawnInterest)||0));
  }
  // Лежит на вкладе: тело + проценты текущего срока + зачисленные при прошлой
  // пролонгации, минус снятое
  function depCurrent(dep){return depTotalNow(dep);}
  // Доступно к снятию: проценты, зачисленные при последней пролонгации, минус снятое.
  // Проценты текущего срока станут доступны после пролонгации.
  function depAvailable(dep){
    if(dep.status==='closed')return 0;
    return Math.max(0,(Number(dep.carriedInterest)||0)-(Number(dep.withdrawnInterest)||0));
  }
  function depEarnedTotal(dep){
    var inc=0,exp=0;
    (dep.history||[]).forEach(function(h){
      if(h.type==='withdraw'||h.type==='close')inc+=Number(h.amount)||0;
      if(h.type==='open'||h.type==='reopen')exp+=Number(h.principal)||0;
    });
    return inc-exp;
  }

  // ---------- Вклады: карточки ----------
  var expDepId=null;
  var editingDepId=null;
  function toggleDepCard(id){
    expDepId=(expDepId===id)?null:id;
    renderReserves();
  }

  function renderReserves(){
    var active=deposits.filter(function(d){return d.status==='active';});
    var closed=deposits.filter(function(d){return d.status==='closed';});
    active.sort(function(a,b){return String(a.closeDate).localeCompare(String(b.closeDate));});
    closed.sort(function(a,b){return String(b.closeDate).localeCompare(String(a.closeDate));});

    var depSum=active.reduce(function(a,d){return a+depCurrent(d);},0);
    el('resDeposits').textContent=money(depSum);
    el('resInvestments').textContent=money(invBalance());
    el('resSavings').textContent=money(savingsTotalAllTime());
    var toClose=active.reduce(function(a,d){return a+(Number(d.principal)||0)+depAccruedTo(d,d.closeDate)+(Number(d.carriedInterest)||0)-(Number(d.withdrawnInterest)||0);},0);

    // Календарь закрытий
    var cal='';
    active.slice(0,5).forEach(function(d){
      var gain=depAccruedTo(d,d.closeDate)+(Number(d.carriedInterest)||0)-(Number(d.withdrawnInterest)||0);
      var overdue=String(d.closeDate)<=localDate(today);
      cal+='<div class="cal-row'+(overdue?' cal-overdue':'')+'"><span>'+safe(humanDate(d.closeDate))+' — '+safe(d.name)+'</span><b>+'+money(Math.max(0,gain))+'</b></div>';
    });
    el('closeCalendar').innerHTML=cal||'<div class="muted">Активных вкладов нет — закрывать нечего.</div>';

    var html='';
    var groupSeen='';
    active.concat(closed).forEach(function(dep){
      var closedCard=dep.status==='closed';
      var grp=closedCard?'closed':'active';
      if(grp!==groupSeen){
        groupSeen=grp;
        if(grp==='active'){
          html+='<div class="dep-group-title">Активные — '+active.length+' · К закрытию: '+money(toClose)+' (без НДФЛ)</div>';
        }else{
          html+='<div class="dep-group-title">Закрытые — '+closed.length+'</div>';
        }
      }
      var cls='dep-card'+(closedCard?' dep-closed':'');
      var inner='';
      inner+='<div class="row"><div style="min-width:0"><div class="entry-title">'+safe(dep.name)+'</div>';
      if(closedCard){
        inner+='<div class="entry-meta">Открыт: '+safe(humanDate(dep.history.length?dep.history[0].date:dep.openDate))+' · Закрыт: '+safe(humanDate(dep.closeDate))+'</div>';
      }else{
        var total=daysBetween(parseYMD(dep.openDate),parseYMD(dep.closeDate));
        var passed=Math.max(0,Math.min(total,daysBetween(parseYMD(dep.openDate),today)));
        var pct=total>0?Math.round(passed/total*100):0;
        var left=daysBetween(today,parseYMD(dep.closeDate));
        inner+='<div class="entry-meta">Открыт: '+safe(humanDate(dep.openDate))+' · Ставка: '+safe(dep.rate)+'% · Осталось дней: '+(left>=0?left:'0')+'</div>';
        inner+='<div class="dep-progress"><div class="dep-progress-fill" style="width:'+pct+'%"></div></div>';
      }
      inner+='</div>';
      if(!closedCard){
        inner+='<div style="text-align:right;flex-shrink:0"><span class="amount">'+money(depCurrent(dep))+'</span>'
            +'<div class="entry-meta">К закрытию: '+money((Number(dep.principal)||0)+depAccruedTo(dep,dep.closeDate)+(Number(dep.carriedInterest)||0)-(Number(dep.withdrawnInterest)||0))+'</div></div>';
      }else{
        inner+='<div style="text-align:right;flex-shrink:0"><span class="amount">Заработано: '+money(depEarnedTotal(dep))+'</span></div>';
      }
      inner+='</div>';
      inner+='<div class="dep-actions">'
        +'<button class="btn-mini" type="button" data-dephist="'+dep.id+'">История</button>';
      if(!closedCard){
        inner+='<button class="btn-mini" type="button" data-depedit="'+dep.id+'">Изменить</button>'
          +'<button class="btn-mini" type="button" data-depprolong="'+dep.id+'">Продлено</button>'
          +'<button class="btn-mini" type="button" data-depwithdraw="'+dep.id+'">Вывести проценты</button>'
          +'<button class="btn-mini" type="button" data-depreopen="'+dep.id+'">Переобувка</button>'
          +'<button class="btn-mini" type="button" data-depclose="'+dep.id+'">Закрыть</button>';
      }else{
        inner+='<button class="btn-mini" type="button" data-depdel="'+dep.id+'">Удалить</button>';
      }
      inner+='</div>';
      if(expDepId===dep.id){
        var h=(dep.history||[]);
        var hl=h.length?h.map(function(ev){
          var line={open:'Открыт',edit:'Изменён',prolong:'Продлён',withdraw:'Сняты проценты',reopen:'Переоформлен',close:'Закрыт'}[ev.type]||ev.type;
          var extra='';
          if(ev.type==='withdraw')extra=' — '+money(ev.amount||0);
          if(ev.type==='close')extra=' — возврат '+money(ev.amount||0);
          if(ev.type==='reopen')extra=' — новый вклад '+money(ev.principal||0);
          if(ev.type==='prolong'&&ev.principal)extra=' — база '+money(ev.principal);
          return '<div class="dep-hist-row">'+safe(humanDate(ev.date))+' · '+line+extra+'</div>';
        }).join(''):'<div class="dep-hist-row">Событий пока нет.</div>';
        inner+='<div class="dep-hist">'+hl+'</div>';
      }
      html+='<div class="'+cls+'">'+inner+'</div>';
    });
    el('depList').innerHTML=html||'<div class="empty">Вкладов пока нет. Нажми «Открыть вклад».</div>';

    renderInvCard();
    renderBell();
    el('resTotal').textContent=money(depSum+savingsTotalAllTime()+invBalance());
    renderShiftBanner();
  }

  // ---------- Вклады: модалка действий ----------
  var depModalMode=null;
  var depModalId=null;

  function showField(id,on){el(id).style.display=on?'block':'none';}

  function openDepModal(mode,depId){
    var dep=findDep(depId);
    if(!dep)return;
    depModalMode=mode;
    depModalId=depId;
    var titles={prolong:'Продление вклада',withdraw:'Вывести проценты',reopen:'Переоформить вклад',close:'Закрыть вклад'};
    el('depModalTitle').textContent=titles[mode]||'';
    var info='';
    if(mode==='prolong'){
      var aNow=depAccruedTo(dep,dep.closeDate);
      var poolRem=Math.max(0,(Number(dep.carriedInterest)||0)-(Number(dep.withdrawnInterest)||0));
      info='Сейчас на вкладе: '+money(depCurrent(dep))+'. К снятию на дату пролонгации: '+money(Math.max(0,aNow))+'. Неснятые проценты прошлых сроков ('+money(poolRem)+') капитализируются в тело.';
      el('actDate').value=dep.closeDate;
      el('actRate').value=dep.rate;
      var term=daysBetween(parseYMD(dep.openDate),parseYMD(dep.closeDate));
      el('actNewClose').value=localDate(addMonths(parseYMD(dep.closeDate),Math.max(1,Math.round(term/30))));
      el('actWithdraw').value='';
    }else if(mode==='withdraw'){
      info='Доступно к снятию: '+money(depAvailable(dep))+'. Тело вклада не уменьшается.';
      el('actDate').value=localDate(today);
      el('actWithdraw').value='';
    }else if(mode==='reopen'){
      info='Возврат на счёт: '+money(depCurrent(dep))+'. Старые условия закроются, новые откроются с той же историей.';
      el('actNewName').value=dep.name;
      el('actNewAmount').value='';
      el('actNewRate').value=dep.rate;
      el('actNewOpen').value=localDate(today);
      el('actNewMonths').value='';
      el('actNewCloseHuman').textContent='';
    }else{
        var byTerm=depTotalNow(dep);
      info='По сроку вернётся: '+money(byTerm)+'. Досрочно: тело '+money(dep.principal)+' (проценты сгорают).';
      el('actDate').value=localDate(today);
      el('actEarly').checked=false;
      el('actReturn').value=byTerm.toFixed(2);
    }
    el('depModalInfo').textContent=info;
    showField('actDateWrap',mode==='prolong'||mode==='withdraw'||mode==='close');
    showField('actRateWrap',mode==='prolong');
    showField('actNewCloseWrap',mode==='prolong');
    showField('actWithdrawWrap',mode==='prolong'||mode==='withdraw');
    showField('actReopenWrap',mode==='reopen');
    showField('actReturnWrap',mode==='close');
    showField('actEarlyWrap',mode==='close');
    el('actErr').textContent='';
    el('depModal').style.display='block';
    el('depModal').scrollIntoView({behavior:'smooth',block:'start'});
  }

  function closeDepModal(){
    depModalMode=null;
    depModalId=null;
    el('depModal').style.display='none';
  }

  el('depModalCancel').addEventListener('click',closeDepModal);

  el('actEarly').addEventListener('change',function(){
    var dep=findDep(depModalId);
    if(!dep)return;
        el('actReturn').value=(el('actEarly').checked?Number(dep.principal):depTotalNow(dep)).toFixed(2);
  });

  el('depModalSubmit').addEventListener('submit',function(e){e.preventDefault();});

  el('depModal').addEventListener('submit',function(e){
    e.preventDefault();
    var dep=findDep(depModalId);
    if(!dep){closeDepModal();return;}
    var err=el('actErr');
    function bad(t){err.textContent=t;return false;}
    if(depModalMode==='prolong'){
      var d=el('actDate').value;
      if(!isDateOk(d))return bad('Укажи дату пролонгации.');
      var nr=Number(el('actRate').value);
      if(!isFinite(nr)||nr<=0||nr>100)return bad('Укажи ставку от 0 до 100.');
      var nc=el('actNewClose').value;
      if(!isDateOk(nc)||nc<=d)return bad('Новая дата закрытия должна быть позже даты пролонгации.');
      var w=Number(el('actWithdraw').value)||0;
      if(w<0)return bad('Сумма снятия не может быть отрицательной.');
      var a=depAccruedTo(dep,d);
      if(w>a+0.01)return bad('К снятию на дату пролонгации: '+money(Math.max(0,a))+'.');
      if(w>a)w=a;
      var poolRem=Math.max(0,(Number(dep.carriedInterest)||0)-(Number(dep.withdrawnInterest)||0));
      var newCarried=Math.round((a-w)*100)/100;
      var np=Math.round((Number(dep.principal)+poolRem)*100)/100;
      if(w>0)addJournalRecord('income','Проценты по вкладу',w,d,'Проценты по вкладу «'+dep.name+'»');
      dep.principal=np;dep.carriedInterest=newCarried;dep.withdrawnInterest=0;
      dep.openDate=d;dep.closeDate=nc;dep.rate=nr;
      dep.history.push({type:'prolong',date:d,withdraw:w,carried:newCarried,principal:np,rate:nr,closeDate:nc});
      dep.lastUpdated=new Date().toISOString();
      persistDep();sendDeposit(dep,'depUpdate');
      el('message').textContent='Вклад продлён.'+(w>0?' Проценты сняты в журнал доходов.':'');
    }else if(depModalMode==='withdraw'){
      var d2=el('actDate').value;
      if(!isDateOk(d2))return bad('Укажи дату.');
      var w2=Number(el('actWithdraw').value)||0;
      if(w2<=0)return bad('Введи сумму больше нуля.');
      var av=depAvailable(dep);
      if(w2>av+0.01)return bad('Доступно к снятию: '+money(av)+'.');
      if(w2>av)w2=av;
      dep.withdrawnInterest=(Number(dep.withdrawnInterest)||0)+w2;
      dep.history.push({type:'withdraw',date:d2,amount:w2});
      dep.lastUpdated=new Date().toISOString();
      persistDep();sendDeposit(dep,'depUpdate');
      addJournalRecord('income','Проценты по вкладу',w2,d2,'Проценты по вкладу «'+dep.name+'»');
      el('message').textContent='Проценты выведены в журнал доходов.';
    }else if(depModalMode==='reopen'){
      var nn=el('actNewName').value.trim();
      if(!nn)return bad('Укажи название вклада.');
      var na=Number(el('actNewAmount').value);
      if(!isFinite(na)||na<=0)return bad('Укажи сумму нового вклада.');
      var no=el('actNewOpen').value;
      if(!isDateOk(no))return bad('Укажи дату открытия.');
      var nr2=Number(el('actNewRate').value);
      if(!isFinite(nr2)||nr2<=0||nr2>100)return bad('Укажи ставку от 0 до 100.');
      var nm=Math.floor(Number(el('actNewMonths').value));
      if(!isFinite(nm)||nm<1)return bad('Укажи срок в месяцах.');
      var nc2=localDate(addMonths(parseYMD(no),nm));
      var ret=depTotalNow(dep);
      if(ret>0)addJournalRecord('income','Возврат вклада',ret,no,'Вклад «'+dep.name+'» закрыт (переоформление)');
      addJournalRecord('expense','Вклад',na,no,'Вклад «'+nn+'» открыт');
      dep.name=nn;dep.openDate=no;dep.closeDate=nc2;dep.principal=na;dep.rate=nr2;dep.withdrawnInterest=0;dep.carriedInterest=0;
      dep.history.push({type:'reopen',date:no,returned:ret,principal:na,rate:nr2,closeDate:nc2});
      dep.lastUpdated=new Date().toISOString();
      persistDep();sendDeposit(dep,'depUpdate');
      el('message').textContent='Вклад переоформлен. В журнал добавлены возврат и новый вклад.';
    }else{
      var d3=el('actDate').value;
      if(!isDateOk(d3))return bad('Укажи дату закрытия.');
      var amt=Number(el('actReturn').value);
      if(!isFinite(amt)||amt<=0)return bad('Сумма возврата должна быть больше нуля.');
      addJournalRecord('income','Возврат вклада',amt,d3,'Вклад «'+dep.name+'» закрыт'+(el('actEarly').checked?' досрочно':''));
      dep.status='closed';
      dep.history.push({type:'close',date:d3,amount:amt,early:el('actEarly').checked});
      dep.lastUpdated=new Date().toISOString();
      persistDep();sendDeposit(dep,'depUpdate');
      el('message').textContent='Вклад закрыт. В журнал добавлен возврат '+money(amt)+'.';
    }
    renderReserves();
    closeDepModal();
    return true;
  });

  // ---------- Вклады: открытие ----------
  el('depForm').addEventListener('submit',function(e){
    e.preventDefault();
    var name=el('depName').value.trim();
    var amount=Number(el('depAmount').value);
    var od=el('depOpen').value;
    var rate=Number(el('depRate').value);
    var months=Math.floor(Number(el('depMonths').value));
    if(!name){el('message').textContent='Укажи название (банк).';return;}
    if(!isFinite(amount)||amount<=0){el('message').textContent='Введи сумму больше нуля.';return;}
    if(!isDateOk(od)){el('message').textContent='Укажи дату открытия.';return;}
    if(!isFinite(rate)||rate<=0||rate>100){el('message').textContent='Укажи ставку от 0 до 100.';return;}
    if(!isFinite(months)||months<1){el('message').textContent='Укажи срок в месяцах.';return;}
    var cd=localDate(addMonths(parseYMD(od),months));
    if(editingDepId!==null){
      var old=findDep(editingDepId);
      if(old){
        var jr=null;
        for(var i=0;i<records.length;i++){
          if(records[i].kind==='expense'&&records[i].category==='Вклад'&&records[i].date===old.openDate&&records[i].note==='Вклад «'+old.name+'» открыт'){jr=records[i];break;}
        }
        old.name=name;old.openDate=od;old.closeDate=cd;old.principal=amount;old.rate=rate;
        old.lastUpdated=new Date().toISOString();
        old.history.push({type:'edit',date:localDate(today),principal:amount,rate:rate,closeDate:cd});
        if(jr){
          jr.date=od;jr.amount=amount;jr.note='Вклад «'+name+'» открыт';
          persist();
          sendUpdate(jr);
        }
        persistDep();sendDeposit(old,'depUpdate');
        el('message').textContent='Вклад обновлён.';
      }
      editingDepId=null;
      el('depFormSubmit').textContent='Открыть вклад';
      el('depFormPanel').style.display='none';
      el('depName').value='';el('depAmount').value='';el('depRate').value='';el('depMonths').value='';el('depCloseHuman').textContent='';
      renderReserves();
      return;
    }
    var dep={id:newId(),name:name,openDate:od,closeDate:cd,principal:amount,rate:rate,
      withdrawnInterest:0,status:'active',
      history:[{type:'open',date:od,principal:amount,rate:rate,closeDate:cd}],
      lastUpdated:new Date().toISOString()};
    deposits.push(dep);
    persistDep();
    sendDeposit(dep,'depAdd');
    addJournalRecord('expense','Вклад',amount,od,'Вклад «'+name+'» открыт');
    el('depName').value='';el('depAmount').value='';el('depRate').value='';el('depMonths').value='';el('depCloseHuman').textContent='';
    renderReserves();
    el('depFormPanel').style.display='none';
    el('message').textContent='Вклад открыт. В журнал добавлен расход.';
  });
      el('depFormCancel').addEventListener('click',function(){
    editingDepId=null;
    el('depFormSubmit').textContent='Открыть вклад';
    el('depFormPanel').style.display='none';
  });

  function openDepEdit(depId){
    var dep=findDep(depId);
    if(!dep)return;
    editingDepId=depId;
    el('depFormPanel').style.display='block';
    el('depName').value=dep.name;
    el('depAmount').value=dep.principal;
    el('depOpen').value=dep.openDate;
    el('depRate').value=dep.rate;
    var months=1;
    for(var m=1;m<=1200;m++){
      var c=localDate(addMonths(parseYMD(dep.openDate),m));
      if(c>=dep.closeDate){months=m;break;}
    }
    el('depMonths').value=months;
    syncDepClose();
    el('depFormSubmit').textContent='Сохранить изменения';
    el('depFormPanel').scrollIntoView({behavior:'smooth',block:'start'});
  }

  el('openDepBtn').addEventListener('click',function(){
    var p=el('depFormPanel');
    var opening=p.style.display==='none';
    p.style.display=opening?'block':'none';
    if(opening){
      editingDepId=null;
      el('depFormSubmit').textContent='Открыть вклад';
      el('depOpen').value=localDate(today);
      el('depMonths').value='';
      el('depCloseHuman').textContent='';
    }
  });

  el('depOpen').addEventListener('change',syncDepClose);
  el('depMonths').addEventListener('input',syncDepClose);
  el('depQMonths').addEventListener('input',syncDepQClose);
  el('actNewOpen').addEventListener('change',syncReopenClose);
  el('actNewMonths').addEventListener('input',syncReopenClose);


  // ---------- Инвестиции ----------
  var investments=[];
  try{
    var si=localStorage.getItem(INV_KEY);
    if(si){investments=JSON.parse(si);}
    if(!Array.isArray(investments)){investments=[];}
  }catch(e){investments=[];}

  function persistInv(){
    try{localStorage.setItem(INV_KEY,JSON.stringify(investments));}catch(e){}
  }

  function invBalance(){
    if(!investments.length)return 0;
    var s=investments.slice().sort(function(a,b){return String(a.at).localeCompare(String(b.at));});
    return Number(s[s.length-1].balance)||0;
  }

  function renderInvCard(){
    var bal=invBalance();
    el('invBalance').textContent=money(bal);
    var s=investments.slice().sort(function(a,b){return String(b.at).localeCompare(String(a.at));}).slice(0,5);
    var html='';
    s.forEach(function(snap,i){
      var prev=i+1<s.length?Number(s[i+1].balance):null;
      var delta=prev==null?'':(Number(snap.balance)-prev);
      var d=String(snap.at).slice(0,10);
      html+='<div class="dep-hist-row">'+safe(humanDate(d))+' · '+money(snap.balance)+(delta!==''?(' ('+(delta>=0?'+':'−')+money(Math.abs(delta))+')'):'')+'</div>';
    });
    el('invHistory').innerHTML=html||'<div class="dep-hist-row">Обновлений пока нет. Введи текущий баланс.</div>';
  }

  el('invUpdateBtn').addEventListener('click',function(){
    el('invNewBal').value=invBalance()>0?invBalance():'';
    el('invTopUp').value='';el('invOut').value='';el('invDate').value=localDate(today);
    el('invErr').textContent='';
    el('invPanel').style.display='block';
    el('invPanel').scrollIntoView({behavior:'smooth',block:'start'});
  });

  el('invCancel').addEventListener('click',function(){el('invPanel').style.display='none';});

  el('invForm').addEventListener('submit',function(e){
    e.preventDefault();
    var bal=Number(el('invNewBal').value);
    if(!isFinite(bal)||bal<0){el('invErr').textContent='Введи баланс (число, 0 и больше).';return;}
    var topUp=Number(el('invTopUp').value)||0;
    var out=Number(el('invOut').value)||0;
    if(topUp<0||out<0){el('invErr').textContent='Суммы не могут быть отрицательными.';return;}
    if(topUp>0&&out>0){el('invErr').textContent='Укажи либо пополнение, либо вывод — не оба сразу.';return;}
    var d=el('invDate').value;
    if(!isDateOk(d)){el('invErr').textContent='Укажи дату.';return;}
    var at=d+'T'+new Date().toTimeString().slice(0,8);
    investments.push({id:newId(),balance:bal,at:at});
    persistInv();
    postToSheet({token:SECRET,action:'invAdd',id:investments[investments.length-1].id,currentBalance:bal,lastUpdated:at},
      null,
      function(t){el('message').textContent='Баланс обновлён локально, но в таблицу не ушёл: '+t;});
    if(topUp>0)addJournalRecord('reserve','Инвестиции',topUp,d,'Пополнение инвестиционного счёта');
    if(out>0)addJournalRecord('income','Инвестиции',out,d,'Вывод с инвестиционного счёта');
    el('invPanel').style.display='none';
    renderReserves();
    el('message').textContent='Баланс инвестиций обновлён.'+(topUp>0?' Пополнение записано в журнал.':'')+(out>0?' Вывод записан в журнал.':'');
  });

  // ---------- Подушка за всё время ----------
  function savingsTotalAllTime(){
    return records.filter(function(r){return r.kind==='reserve'&&r.category===SAVING_CAT;})
      .reduce(function(a,r){return a+r.amount;},0);
  }

  // ---------- Регулярные траты ----------
  var REG_KEY='my-regular-v1';
  var regulars=[];
  try{regulars=JSON.parse(localStorage.getItem(REG_KEY)||'[]');}catch(e){regulars=[];}
  if(!Array.isArray(regulars)){regulars=[];}

  function persistRegulars(){
    try{localStorage.setItem(REG_KEY,JSON.stringify(regulars));}catch(e){}
  }

  function nextDebitDate(day){
    var y=today.getFullYear(),m=today.getMonth();
    var d=Math.min(day,new Date(y,m+1,0).getDate());
    var cand=new Date(y,m,d);
    if(cand<new Date(y,m,today.getDate())){
      m+=1;if(m>11){m=0;y++;}
      d=Math.min(day,new Date(y,m+1,0).getDate());
      cand=new Date(y,m,d);
    }
    return localDate(cand);
  }

  function renderRegulars(){
    var html='';
    regulars.forEach(function(r){
      html+='<div class="reg-row"><div style="min-width:0"><div class="entry-title">'+safe(r.name)+'</div>'
        +'<div class="entry-meta">'+money(r.amount)+' · '+r.day+'-е число</div></div>'
        +'<button class="btn-danger" type="button" data-regdel="'+r.id+'" title="Удалить">✕</button></div>';
    });
    el('regList').innerHTML=html||'<div class="empty">Список пуст — добавь первую регулярную трату.</div>';
  }

  el('regForm').addEventListener('submit',function(e){
  e.preventDefault();
  var name=el('regName').value.trim();
  var amount=Number(el('regAmount').value);
  var day=Math.floor(Number(el('regDay').value));
  if(!name){el('message').textContent='Укажи название.';return;}
  if(!isFinite(amount)||amount<=0){el('message').textContent='Введи сумму больше нуля.';return;}
  if(!isFinite(day)||day<1||day>31){el('message').textContent='День списания — от 1 до 31.';return;}
  var rec={id:newId(),name:name,amount:amount,day:day};
  regulars.push(rec);
  persistRegulars();
  postToSheet({token:SECRET,action:'regAdd',id:rec.id,name:rec.name,amount:rec.amount,day:rec.day});
  renderRegulars();
  renderBell();
  el('regName').value='';el('regAmount').value='';el('regDay').value='';
  el('message').textContent='Добавлено в регулярные траты.';
});

  el('regList').addEventListener('click',function(e){
    var b=e.target.closest('[data-regdel]');
    if(!b)return;
    var id=Number(b.getAttribute('data-regdel'));
    var r=null;
    for(var i=0;i<regulars.length;i++){if(Number(regulars[i].id)===id){r=regulars[i];break;}}
    if(!r)return;
    if(!confirm('Удалить «'+r.name+'» из регулярных трат?'))return;
    regulars=regulars.filter(function(z){return Number(z.id)!==id;});
    persistRegulars();
    postToSheet({token:SECRET,action:'regDelete',id:id});
    renderRegulars();
    renderBell();
  });

// ---------- График работы 2/2 и календарь ----------
var SCHED_KEY='my-sched-v1';
var sched={start:'',ex:{}};
try{sched=JSON.parse(localStorage.getItem(SCHED_KEY)||'{}')||{};}catch(e){sched={};}
if(!sched||typeof sched!=='object'){sched={start:'',ex:{}};}
if(typeof sched.start!=='string'){sched.start='';}
if(!sched.ex||typeof sched.ex!=='object'){sched.ex={};}

var LOCK_KEY='my-sched-lock-v1';
var schedLock=true; // замок всегда включён при открытии приложения
function persistLock(){try{localStorage.setItem(LOCK_KEY,schedLock?'1':'0');}catch(e){}}
function applyLockUI(){
  var b=el('schedLockBtn');
  if(b)b.textContent=schedLock?'🔓 Разблокировать':'🔒 Заблокировать';
  el('schedStart').disabled=schedLock;
}
  
function persistSched(){
  try{localStorage.setItem(SCHED_KEY,JSON.stringify(sched));}catch(e){}
}

function isWorkDay(dateStr){
  if(!isDateOk(sched.start))return false;
  var diff=daysBetween(parseYMD(sched.start),parseYMD(dateStr));
  if(diff<0)return false;
  return (diff%4)<2;
}

function dayHours(dateStr){
  if(!isWorkDay(dateStr))return null;
  var ex=sched.ex[String(dateStr)];
  return (ex===10||ex===9.5)?ex:11;
}

function hoursLabel(h){return h===11?'до 21:00':(h===10?'до 20:00':'до 19:30');}

function renderShiftBanner(){
  var b=el('shiftBanner');
  if(!b)return;
  if(!isDateOk(sched.start)){b.style.display='none';return;}
  var th=dayHours(localDate(today));
  var dot=b.querySelector('.sb-dot');
  if(th===null){
    dot.className='sb-dot sb-off';
    el('shiftBannerText').textContent='Сегодня выходной';
  }else{
    dot.className='sb-dot '+(th===11?'sb-full':(th===10?'sb-10':'sb-95'));
    el('shiftBannerText').textContent='Сегодня смена — '+(th===11?'До 21:00':(th===10?'До 20:00':'До 19:30'));
  }
  b.style.display='block';
}


var calY=null,calM=null;

function renderCalPanel(){
  if(calY===null){calY=today.getFullYear();calM=today.getMonth();}
  var todayStr=localDate(today);
  var th=dayHours(todayStr);
  var head='<div style="font-weight:700;margin-bottom:6px">'+(th===null?'Сегодня — выходной':'Сегодня смена '+hoursLabel(th))+'</div>';
  var offset=(new Date(calY,calM,1).getDay()+6)%7;
  var dim=new Date(calY,calM+1,0).getDate();
  var html='<div class="cal-nav"><button class="btn-mini" type="button" id="calPrev">‹</button>'
    +'<b>'+MONTHS[calM].charAt(0).toUpperCase()+MONTHS[calM].slice(1)+' '+calY+'</b>'
    +'<button class="btn-mini" type="button" id="calNext">›</button></div><div class="cal-grid">';
  ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].forEach(function(w){html+='<div class="cal-wd">'+w+'</div>';});
  for(var i=0;i<offset;i++){html+='<div class="cal-cell cal-empty"></div>';}
  for(var d=1;d<=dim;d++){
    var ds=calY+'-'+String(calM+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
    var h=dayHours(ds);
    var cls='cal-cell '+(h===null?'cal-off':(h===11?'cal-full':(h===10?'cal-sh10':'cal-sh95')));
    if(ds===todayStr){cls+=' cal-today';}
    var label=h===null?'выходной':String(h).replace('.',',')+' ч, '+hoursLabel(h);
    html+='<div class="'+cls+'" data-calday="'+ds+'" title="'+label+'">'+d+'</div>';
  }
  html+='</div><div class="cal-legend">'
    +'<span><i class="lg lg-full"></i>полный — 11 ч</span>'
    +'<span><i class="lg lg-sh10"></i>10 ч</span>'
    +'<span><i class="lg lg-sh95"></i>9,5 ч</span>'
    +'<span><i class="lg lg-off"></i>выходной</span></div>';
  el('calBody').innerHTML=head+html;
}

el('calBody').addEventListener('click',function(e){
  e.stopPropagation();
  var p=e.target.closest('#calPrev');
  if(p){calM--;if(calM<0){calM=11;calY--;}renderCalPanel();return;}
  var n=e.target.closest('#calNext');
  if(n){calM++;if(calM>11){calM=0;calY++;}renderCalPanel();return;}
  var c=e.target.closest('[data-calday]');
  if(!c)return;
  var ds=c.getAttribute('data-calday');
  if(schedLock)return;
  if(!isWorkDay(ds))return;
  var cur=dayHours(ds);
  var next=cur===11?10:(cur===10?9.5:11);
  if(next===11){delete sched.ex[ds];}else{sched.ex[ds]=next;}
  persistSched();
  postToSheet({token:SECRET,action:'schedDay',date:ds,hours:next});
  renderCalPanel();
  renderSchedSettings();
  renderShiftBanner();
});

el('calBtn').addEventListener('click',function(){
  var p=el('calPanel');
  var willOpen=p.style.display!=='block';
  p.style.display=willOpen?'block':'none';
  if(willOpen){calY=null;renderCalPanel();}
});

function renderSchedSettings(){
  el('schedStart').value=sched.start||'';
  var keys=Object.keys(sched.ex).sort();
  var html='';
  keys.forEach(function(k){
    html+='<div class="reg-row"><div class="entry-meta">'+safe(humanDate(k))+' — '+String(sched.ex[k]).replace('.',',')+' ч ('+hoursLabel(sched.ex[k])+')</div>'
      +'<button class="btn-danger" type="button" data-schedel="'+k+'" title="Убрать отметку">✕</button></div>';
  });
  el('schedExList').innerHTML=keys.length?html:'<div class="empty">Сокращённых дней пока не отмечено.</div>';
}

el('schedForm').addEventListener('submit',function(e){
  e.preventDefault();
  if(schedLock){el('message').textContent='График заблокирован — сначала разблокируй.';return;}
  var v=el('schedStart').value;
  if(!isDateOk(v)){el('message').textContent='Укажи дату первой смены.';return;}
  sched.start=v;
  persistSched();
  postToSheet({token:SECRET,action:'schedSet',start:v});
  renderShiftBanner();
  el('message').textContent='График сохранён. Сокращённые дни отметь в календаре.';
});

el('schedExList').addEventListener('click',function(e){
  var b=e.target.closest('[data-schedel]');
  if(!b)return;
  var ds=b.getAttribute('data-schedel');
  if(schedLock)return;
  delete sched.ex[ds];
  persistSched();
  postToSheet({token:SECRET,action:'schedDay',date:ds,hours:0});
  renderSchedSettings();
  renderShiftBanner();
  if(el('calPanel').style.display==='block'){renderCalPanel();}
});

el('schedLockBtn').addEventListener('click',function(){
  schedLock=!schedLock;
  persistLock();
  applyLockUI();
  if(el('calPanel').style.display==='block'){renderCalPanel();}
  el('message').textContent=schedLock?'Календарь заблокирован: тапы по дням и правки графика отключены.':'Календарь разблокирован.';
});
  
  // ---------- Колокольчик ----------
  function overdueDeposits(){
    var t=localDate(today);
    return deposits.filter(function(d){return d.status==='active'&&String(d.closeDate)<=t;});
  }

  function renderBell(){
    var od=overdueDeposits();
    var soon=regulars.filter(function(r){return daysBetween(today,parseYMD(nextDebitDate(r.day)))<=1;});
    el('bellDot').style.display=(od.length||soon.length)?'block':'none';
    var t=localDate(today);
    var alertLine='';
    od.forEach(function(d){
      var late=daysBetween(parseYMD(d.closeDate),today);
      alertLine+='Вклад «'+d.name+'» ждёт пролонгации — срок истёк '+(late>0?late+' дн. назад':'сегодня')+'. ';
    });
    el('depositAlert').textContent=alertLine;
    var html='';
    if(od.length){
      html+='<div class="dep-group-title" style="margin-top:0">Вклады</div>';
      od.forEach(function(d){
        html+='<div class="bell-item" data-bell="'+d.id+'">Вклад «'+safe(d.name)+'» — срок истёк '+safe(humanDate(d.closeDate))+'</div>';
      });
    }
    if(regulars.length){
      var regs=regulars.slice().sort(function(a,b){return nextDebitDate(a.day).localeCompare(nextDebitDate(b.day));}).slice(0,6);
      html+='<div class="dep-group-title"'+(od.length?' style="margin-top:12px"':'')+'>Регулярные траты — ближайшие</div>';
      regs.forEach(function(r){
        var nd=nextDebitDate(r.day);
        var left=daysBetween(today,parseYMD(nd));
        var when=left<=0?'сегодня':(left===1?'завтра':'через '+left+' дн.');
        html+='<div class="bell-item" style="cursor:default">'+safe(r.name)+' · '+money(r.amount)+' — '+when+' ('+safe(humanDate(nd))+')</div>';
      });
    }
    el('bellList').innerHTML=html||'<div class="muted">Все вклады в порядке, списаний скоро нет.</div>';
  }

  el('bell').addEventListener('click',function(){
    var p=el('bellPanel');
    p.style.display=p.style.display==='none'?'block':'none';
  });

  el('bellList').addEventListener('click',function(e){
    if(e.target.closest('[data-bell]')){
      el('bellPanel').style.display='none';
      showTab('reserves');
    }
  });

    document.addEventListener('click',function(e){
  var p=el('bellPanel');
  if(p.style.display==='block'&&!e.target.closest('#bellPanel')&&!e.target.closest('#bell')){
    p.style.display='none';
  }
  var c=el('calPanel');
  if(c.style.display==='block'&&!e.target.closest('#calPanel')&&!e.target.closest('#calBtn')){
    c.style.display='none';
  }
});

  // ---------- Вклады: клики по кнопкам карточек ----------
  el('depList').addEventListener('click',function(e){
    var h=e.target.closest('[data-dephist]');
    if(h){toggleDepCard(Number(h.getAttribute('data-dephist')));return;}
    var ed=e.target.closest('[data-depedit]');
    if(ed){openDepEdit(Number(ed.getAttribute('data-depedit')));return;}
    var p=e.target.closest('[data-depprolong]');
    if(p){openDepModal('prolong',Number(p.getAttribute('data-depprolong')));return;}
    var w=e.target.closest('[data-depwithdraw]');
    if(w){openDepModal('withdraw',Number(w.getAttribute('data-depwithdraw')));return;}
    var r=e.target.closest('[data-depreopen]');
    if(r){openDepModal('reopen',Number(r.getAttribute('data-depreopen')));return;}
    var c=e.target.closest('[data-depclose]');
    if(c){openDepModal('close',Number(c.getAttribute('data-depclose')));return;}
    var x=e.target.closest('[data-depdel]');
    if(x){
      var delId=Number(x.getAttribute('data-depdel'));
      var dEl=findDep(delId);
      if(!dEl)return;
      if(!confirm('Удалить закрытый вклад «'+dEl.name+'» из истории? Карточка исчезнет, записи журнала останутся.')){return;}
      deposits=deposits.filter(function(z){return Number(z.id)!==delId;});
      persistDep();
      postToSheet({token:SECRET,action:'depDelete',id:delId},
        null,
        function(t){el('message').textContent='Вклад удалён локально, но из таблицы не удалился: '+t;});
      renderReserves();
      el('message').textContent='Вклад удалён из истории.';
      return;
    }
  });

  // ---------- Вклады: загрузка из таблицы ----------
  function applyDepositsFromServer(list){
    deposits=(list||[]).map(function(d){
      var h=[];
      try{h=Array.isArray(d.history)?d.history:JSON.parse(String(d.history||'[]'));}catch(e){h=[];}
      if(!Array.isArray(h))h=[];
      return {id:Number(d.id)||newId(),name:String(d.name||''),openDate:normDateStr(d.openDate),
        closeDate:normDateStr(d.closeDate),principal:Number(d.principal)||0,rate:Number(d.rate)||0,
        withdrawnInterest:Number(d.withdrawn)||0,carriedInterest:Number(d.carriedInterest)||0,
        status:String(d.status||'active'),
        history:h,lastUpdated:String(d.lastUpdated||'')};
    }).filter(function(d){return isDateOk(d.openDate)&&isDateOk(d.closeDate)&&d.principal>0;});
    persistDep();
  }

  function applyInvestmentsFromServer(list){
    investments=(list||[]).map(function(s){
      return {id:Number(s.id)||newId(),balance:Number(s.balance)||0,at:String(s.at||'')};
    });
    persistInv();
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
    if(!pickedKind){
      lbl.style.display='none';
      box.style.display='none';
      el('depQuick').style.display='none';
      return;
    }
    if(pickedKind==='reserve'){
      lbl.style.display='block';
      box.style.display='flex';
      CATS_RESERVE.forEach(function(c){
        var b=document.createElement('button');
        b.type='button';
        b.className='cat-btn'+(pickedCategory===c?' active':'');
        b.textContent=c;
        b.addEventListener('click',function(){pickedCategory=c;renderAddCats();});
        box.appendChild(b);
      });
      el('depQuick').style.display=pickedCategory==='Вклад'?'block':'none';
      return;
    }
    el('depQuick').style.display='none';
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
    if(pickedKind===k){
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
    if(!editPickedKind){
      lbl.style.display='none';
      box.style.display='none';
      return;
    }
    var list=(editPickedKind==='income')?CATS_INCOME.slice():(editPickedKind==='reserve'?CATS_RESERVE.slice():CATS_EXPENSE.slice());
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

  function renderRecent(){
    var box=el('recentList');
    if(!box)return;
    var last=records.slice().sort(function(a,b){return b.date.localeCompare(a.date)||b.id-a.id;}).slice(0,2);//----Количество выводимых операций на ГЭ
    if(!last.length){box.innerHTML='<div class="empty">Записей пока нет — жми плюс внизу.</div>';return;}
    var html='';
    last.forEach(function(r){
      var label=r.kind==='income'?'Доход':(r.kind==='reserve'?'Резерв':'Расход');
      var sign=r.kind==='expense'?'−':'+';
      html+='<div class="entry"><div class="row">'
        +'<div style="min-width:0"><div class="entry-title">'+safe(r.category)+(r.note?' — '+safe(r.note):'')+'</div>'
        +'<div class="entry-meta">'+safe(humanDate(r.date))+' · '+label+'</div></div>'
        +'<span class="amount">'+sign+money(r.amount)+'</span></div></div>';
    });
    box.innerHTML=html;
  }
  
    // ---------- Список записей ----------
  function render(){
    renderRecent();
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

    function sum(type){return monthList.filter(function(r){return r.kind===type;}).reduce(function(a,r){return a+r.amount;},0);}
    var income=sum('income'),spent=sum('expense');
    var reserveSum=sum('reserve');
    var savingPart=monthList.filter(function(r){return r.kind==='reserve'&&r.category===SAVING_CAT;})
      .reduce(function(a,r){return a+r.amount;},0);

    el('income').textContent=money(income);
    el('spent').textContent=money(spent);
    el('savings').textContent=money(savingPart);
    var balance=income-spent-reserveSum;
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
      var label=r.kind==='income'?'Доход':(r.kind==='reserve'?'Резерв':'Расход');
      var sign=r.kind==='expense'?'−':'+';
      html+='<div class="entry"><div class="row">'
        +'<div style="min-width:0"><div class="entry-title">'+safe(r.category)+(r.note?' — '+safe(r.note):'')+'</div>'
        +'<div class="entry-meta">'+safe(humanDate(r.date))+' · '+label+'</div></div>'
        +'<span class="amount">'+sign+money(r.amount)+'</span>'
        +'</div>'
        +'<div class="entry-actions">'
        +'<button class="btn-edit" type="button" data-edit="'+r.id+'" title="Редактировать">✎</button>'
        +'<button class="btn-danger" type="button" data-del="'+r.id+'" title="Удалить">✕</button>'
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
    if(!pickedCategory){
      el('message').textContent='Выбери категорию.';
      return;
    }
    var amount=Number(el('amount').value);
    if(!Number.isFinite(amount)||amount<=0){
      el('message').textContent='Введи сумму больше нуля.';
      return;
    }
    var date=el('date').value;
    var note=el('note').value.trim();

    if(pickedKind==='reserve'&&pickedCategory==='Вклад'){
      var qName=el('depQName').value.trim()||'Вклад';
      var qRate=Number(el('depQRate').value);
      var qMonths=Math.floor(Number(el('depQMonths').value));
      if(!isFinite(qRate)||qRate<=0||qRate>100){el('message').textContent='Укажи ставку вклада от 0 до 100.';return;}
      if(!isFinite(qMonths)||qMonths<1){el('message').textContent='Укажи срок вклада в месяцах.';return;}
      var qClose=localDate(addMonths(parseYMD(date),qMonths));
      var dep={id:newId(),name:qName,openDate:date,closeDate:qClose,principal:amount,rate:qRate,
        withdrawnInterest:0,status:'active',
        history:[{type:'open',date:date,principal:amount,rate:qRate,closeDate:qClose}],
        lastUpdated:new Date().toISOString()};
      deposits.push(dep);
      persistDep();
      sendDeposit(dep,'depAdd');
      addJournalRecord('expense','Вклад',amount,date,'Вклад «'+qName+'» открыт');
      el('depQName').value='';el('depQRate').value='';el('depQMonths').value='';el('depQCloseHuman').textContent='';
      el('depQuick').style.display='none';
      renderReserves();
      el('message').textContent='Вклад открыт: карточка на странице «Резервы», расход в журнале.';
    }else{
      addJournalRecord(pickedKind,pickedCategory,amount,date,note);
      if(pickedKind==='reserve'&&pickedCategory==='Инвестиции'){
        el('message').textContent='Пополнение записано. Актуальный баланс обнови на странице «Резервы».';
      }
    }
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
      var rr=records[idx];
      if(!confirm('Удалить запись «'+rr.category+' — '+money(rr.amount)+'» от '+humanDate(rr.date)+'? Из таблицы тоже удалится.')){return;}
      sendDelete(rr);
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
    if(!editPickedCategory){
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
    records[idx].category=editPickedCategory;
    records[idx].amount=amount;
    records[idx].note=el('editNote').value.trim();
    persist();
    el('month').value=records[idx].date.slice(0,7);
    el('opsMonth').value=records[idx].date.slice(0,7);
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
  el('filterKind').addEventListener('change',function(){
    fillFilterCategories();
    el('filterCategory').value='all';
    render();
  });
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
var payload=JSON.stringify({version:VERSION,saved:new Date().toISOString(),records:records,
  note:el('notesField').value,deposits:deposits,investments:investments,regulars:regulars,sched:sched},null,2);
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
          return r&&isDateOk(r.date)&&isFinite(Number(r.amount))&&Number(r.amount)>0;
        }).map(function(r){
          return {id:Number(r.id)||newId(),date:String(r.date),kind:kindCode(kindWord(r.kind)),category:String(r.category),amount:Number(r.amount),note:r.note||''};
        });
        normalizeRecords();
        persist();
        fillFilterCategories();
        if(Array.isArray(data.deposits)){
          deposits=data.deposits.filter(function(d){return d&&isDateOk(d.openDate)&&isDateOk(d.closeDate)&&Number(d.principal)>0;})
                .map(function(d){d.id=Number(d.id)||newId();d.history=Array.isArray(d.history)?d.history:[];d.withdrawnInterest=Number(d.withdrawnInterest)||0;d.carriedInterest=Number(d.carriedInterest)||0;d.status=d.status||'active';return d;});
          persistDep();
          deposits.forEach(function(d){sendDeposit(d,'depAdd');});
        }
        if(Array.isArray(data.investments)&&data.investments.length){
          investments=data.investments;
          persistInv();
          var last=investments.slice().sort(function(a,b){return String(a.at).localeCompare(String(b.at));}).pop();
            postToSheet({token:SECRET,action:'invAdd',id:Number(last.id)||newId(),currentBalance:Number(last.balance)||0,lastUpdated:last.at});
        }
        if(Array.isArray(data.regulars)){
  regulars=data.regulars.map(function(r){
    return {id:Number(r.id)||newId(),name:String(r.name||''),amount:Number(r.amount)||0,day:Math.min(31,Math.max(1,Number(r.day)||1))};
  }).filter(function(r){return r.name&&r.amount>0;});
  persistRegulars();
  regulars.forEach(function(r){
    postToSheet({token:SECRET,action:'regAdd',id:r.id,name:r.name,amount:r.amount,day:r.day});
  });
  renderRegulars();
  renderBell();
}
        if(data.sched&&typeof data.sched==='object'){
          var stR=isDateOk(data.sched.start)?data.sched.start:'';
          var exR={};
          Object.keys(data.sched.ex||{}).forEach(function(k){
            if(isDateOk(k)){
              var hR=Number(data.sched.ex[k]);
              if(hR===10||hR===9.5)exR[k]=hR;
            }
          });
          sched={start:stR,ex:exR};
          persistSched();
          if(stR)postToSheet({token:SECRET,action:'schedSet',start:stR});
          Object.keys(exR).forEach(function(k){
            postToSheet({token:SECRET,action:'schedDay',date:k,hours:exR[k]});
          });
          renderSchedSettings();
        }
          
        render();
        renderReserves();
        if(typeof data.note==='string'){
          el('notesField').value=data.note;
          noteLocalSave(data.note);
          noteSend(data.note);
        }
        el('message').textContent='Восстановлено записей: '+records.length+', вкладов: '+deposits.length+', регулярных трат: '+regulars.length+'.';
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

  // ---------- Страницы ----------
function showTab(t){
  var map={finance:'Home',reserves:'Reserves',home:'Home',ops:'Ops',settings:'Settings'};
  var name=map[t]||t;
  ['Home','Ops','Reserves','Settings'].forEach(function(p){
    el('page'+p).style.display=(p===name)?'block':'none';
  });
  document.querySelectorAll('.bottom-nav button').forEach(function(b){
    b.classList.toggle('active',b.dataset.page===name);
  });
  if(name==='Reserves')renderReserves();
}
document.querySelectorAll('.bottom-nav button').forEach(function(b){
  if(!b.dataset.page)return;
  b.addEventListener('click',function(){ showTab(b.dataset.page); });
});
el('navAdd').addEventListener('click',function(){
  showTab('Ops');
  setTimeout(function(){var f=el('form');if(f)f.scrollIntoView({behavior:'smooth',block:'start'});},60);
});
el('allOpsLink').addEventListener('click',function(){showTab('Ops');});
});

    // ---------- Свайпы между страницами ----------
  var PAGE_ORDER=['Home','Ops','Reserves','Settings'];
  var touchX=null,touchY=null,touchOk=false;
  document.addEventListener('touchstart',function(e){
    var t=e.target;
    // не мешаем вводу в полях и выделению текста
    touchOk=!(t.closest&&(t.closest('input,textarea,select')||t.closest('.entry,.dep-card,.cal-row,.bell-item,.cal-cell')));
    touchX=e.touches[0].clientX;
    touchY=e.touches[0].clientY;
  },{passive:true});
  document.addEventListener('touchend',function(e){
    if(touchX===null||!touchOk){touchX=null;return;}
    var dx=e.changedTouches[0].clientX-touchX;
    var dy=e.changedTouches[0].clientY-touchY;
    touchX=null;
    if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*2){return;}
    var i=PAGE_ORDER.indexOf(currentPage());
    if(i<0){return;}
    var next=PAGE_ORDER[(i+(dx<0?1:-1)+PAGE_ORDER.length)%PAGE_ORDER.length];
    showTab(next);
  },{passive:true});
  function currentPage(){
    var found='Home';
    PAGE_ORDER.forEach(function(p){if(el('page'+p).style.display==='block'){found=p;}});
    return found;
  }

  // ---------- Синхронизация месяца (Главная ↔ Операции) ----------
  el('month').addEventListener('change',function(){ el('opsMonth').value=this.value; });
  el('opsMonth').addEventListener('change',function(){
    el('month').value=this.value;
    el('month').dispatchEvent(new Event('change'));
  });
  
  // ---------- Синхронизация ----------
  function loadFromSheet(silent){
    if(!ENDPOINT||ENDPOINT.indexOf('http')!==0){return;}
    if(!silent){el('message').textContent='Загружаю из таблицы…';}
    fetch(ENDPOINT+'?token='+encodeURIComponent(SECRET),{method:'GET',mode:'cors'})
      .then(function(r){return r.json();})
      .then(function(data){
        if(!data.ok){throw new Error(data.error||'bad');}
        var fresh=data.records.map(function(r){
          return {id:Number(r.id)||newId(),date:normDateStr(r.date),kind:kindCode(String(r.kind).trim().toLowerCase()),category:String(r.category),amount:Number(r.amount),note:r.note||''};
        }).filter(function(r){
          return isDateOk(r.date)&&isFinite(r.amount)&&r.amount>0;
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
        fillFilterCategories();
        render();
        applyDepositsFromServer(data.deposits);
        applyInvestmentsFromServer(data.investments);
        if(Array.isArray(data.regulars)){
          regulars=data.regulars.map(function(r){
            return {id:Number(r.id),name:String(r.name),amount:Number(r.amount),day:Number(r.day)};
          });
          persistRegulars();
          renderRegulars();
          renderBell();
        }
                if(data.sched&&typeof data.sched==='object'){
          var stSched=isDateOk(data.sched.start)?data.sched.start:'';
          var exSched={};
          if(data.sched.ex&&typeof data.sched.ex==='object'){
            Object.keys(data.sched.ex).forEach(function(k){
              if(isDateOk(k)){
                var hh=Number(data.sched.ex[k]);
                if(hh===10||hh===9.5)exSched[k]=hh;
              }
            });
          }
          sched={start:stSched,ex:exSched};
          persistSched();
          renderSchedSettings();
          if(el('calPanel').style.display==='block'){renderCalPanel();}
        }
        renderReserves();
        el('message').textContent='Загружено из таблицы: '+fresh.length+' записей, вкладов: '+deposits.length+'.';
        if(typeof data.note==='string'){
          el('notesField').value=data.note;
          noteLocalSave(data.note);
        }
      })
      .catch(function(){
        el('message').textContent=silent?'':'Не удалось загрузить из таблицы. Проверь интернет и попробуй ещё раз.';
      });
  }

  el('sync').addEventListener('click',function(){loadFromSheet(false);});

  el('notesField').addEventListener('input',onNoteInput);

  // ---------- Тема ----------
  var THEME_KEY='my-theme-v1';
  function applyTheme(t){
    document.documentElement.setAttribute('data-theme',t);
    var btn=el('themeBtn');
    if(btn){btn.textContent=(t==='dark')?'☾':'☀';}
    var meta=document.querySelector('meta[name="theme-color"]');
    if(meta){meta.setAttribute('content',(t==='dark')?'#14171a':'#f5f5f2');}
    try{localStorage.setItem(THEME_KEY,t);}catch(e){}
  }
  var savedTheme='light';
  try{savedTheme=localStorage.getItem(THEME_KEY)||'light';}catch(e){}
  applyTheme(savedTheme);
  el('themeBtn').addEventListener('click',function(){
    applyTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark');
  });

    el('titleH1').addEventListener('click',function(){location.reload();});
  
    // ---------- Старт ----------
  fillFilterCategories();
  render();
  renderReserves();
  renderBell();
  renderSchedSettings();
  applyLockUI();
  loadFromSheet(true);
})();
