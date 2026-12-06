'use strict';
(() => {
  const find = id => document.getElementById('history-' + id);
  const status = find('status'), list = find('list'), controls = find('controls'), order = find('order');
  const search = find('search'), month = find('month'), clear = find('clear'), more = find('more'), retry = find('retry');
  const dayFormat = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
  const timeFormat = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const weekdays = ['日','月','火','水','木','金','土'];
  const clean = (v,max) => typeof v==='string' && v.length<=max ? v.trim() : '';
  const textKey = v => v.normalize('NFKC').toLocaleLowerCase('ja').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const clock = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const stamp = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(?::[0-9]{2})?(?:Z|[+-][0-9]{2}:[0-9]{2})?$/;
  const allowedHosts = new Set(['www.facebook.com','kinto-technologies.connpass.com','luma.com','note.com','www.kidzania.jp']);
  const pageSize=18;
  let events=[], visible=pageSize;

  function dateOnly(v){
    if(typeof v!=='string'||!clock.test(v))return '';
    const d=new Date(v+'T00:00:00Z');
    return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v ? v : '';
  }

  function timestamp(v){
    if(typeof v!=='string'||!stamp.test(v)||!dateOnly(v.slice(0,10)))return null;
    const d=new Date(v.replace(' ','T')+(/(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(v)?'':'+09:00'));
    return Number.isFinite(+d) ? d : null;
  }

  function day(v){
    const d=timestamp(v);
    return d ? dayFormat.format(d) : dateOnly(v);
  }

  function publicLink(v){
    try {
      const href=new URL(clean(v,1200));
      if(href.protocol!=='https:'||href.username||href.password||href.port||!allowedHosts.has(href.hostname))return '';
      if(href.hostname==='www.facebook.com'&&!/^\/events\/\d+\/?$/.test(href.pathname))return '';
      href.search='';href.hash='';
      return href.href;
    } catch {return '';}
  }

  function archive(rows, now){
    const today=dayFormat.format(now), unique=new Map();
    for(const row of rows){
      if(!row||typeof row!=='object'||row.isExercise===true||row.isFictional===true||row.status==='cancelled')continue;
      const id=clean(row.id,200), title=clean(row.title,250), date=day(row.start_time)||day(row.date);
      const end=day(row.end_time)||date;
      if(!id||!title||!date||date>=today||end>=today||/^sample-event-/i.test(id)||/^(?:架空|ダミー|サンプル|テスト用)(?:$|[\s：:]|案件|交流会|イベント)/.test(title))continue;
      if(unique.has(id))continue;
      const startTime=timestamp(row.start_time), finishTime=timestamp(row.end_time);
      const hours=startTime ? timeFormat.format(startTime) + (finishTime&&finishTime>startTime&&end===date?'〜'+timeFormat.format(finishTime):'〜') : '';
      const venue=clean(row.venue,200), organizer=clean(row.organizer,200);
      unique.set(id,{date,title,hours,venue,organizer,link:publicLink(row.url),search:textKey([title,venue,organizer,date,date.replaceAll('-','/')].join(' '))});
    }
    return [...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'ja'));
  }

  function add(tag,cls,value,parent){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(value)el.textContent=value;
    if(parent)parent.append(el);
    return el;
  }

  const monthLabel = v => v.slice(0,4)+'年'+Number(v.slice(5,7))+'月';

  function card(e,parent){
    const li=add('li','card','',parent), date=add('time','','',li), body=add('div','card-main','',li);
    date.dateTime=e.date;
    const weekday=weekdays[new Date(e.date+'T00:00:00Z').getUTCDay()];
    date.setAttribute('aria-label',monthLabel(e.date)+Number(e.date.slice(8))+'日 '+weekday+'曜日');
    add('span','date-num',Number(e.date.slice(5,7))+'/'+Number(e.date.slice(8)),date).setAttribute('aria-hidden','true');
    add('span','weekday','（'+weekday+'）',date).setAttribute('aria-hidden','true');
    const heading=add('h4','card-title','',body);
    if(e.link){
      const a=add('a','','',heading);
      a.href=e.link;
      add('span','',e.title,a);
      add('span','arrow','›',a).setAttribute('aria-hidden','true');
    } else heading.textContent=e.title;
    const values=[e.hours,e.organizer?'主催：'+e.organizer:'',e.venue?'会場：'+e.venue:''].filter(Boolean);
    if(values.length){
      const meta=add('p','card-meta','',body);
      for(const label of values)add('span','',label,meta);
    }
    return li;
  }

  function render(focusNew=false){
    const query=textKey(search.value).trim().split(/\s+/).filter(Boolean), selected=month.value;
    const filtered=events.filter(e=>(!selected||e.date.startsWith(selected))&&query.every(word=>e.search.includes(word)));
    const shown=filtered.slice(0,visible);
    const active=!!(query.length||selected);
    const grouping=new Map();
    for(const event of shown){
      const key=event.date.slice(0,7);
      if(!grouping.has(key))grouping.set(key,[]);
      grouping.get(key).push(event);
    }
    const content=document.createDocumentFragment();
    let focus=null, count=0;
    for(const [key,rows] of grouping){
      const section=add('section','month','',content), h=add('h3','month-heading',monthLabel(key),section);
      h.id='month-'+key;section.setAttribute('aria-labelledby',h.id);
      const ol=add('ol','cards','',section);
      for(const row of rows){
        const li=card(row,ol);
        if(focusNew&&count===visible-pageSize)focus=li;
        count++;
      }
    }
    status.textContent=filtered.length ? '全'+filtered.length+'件' +(shown.length<filtered.length?'中 '+shown.length+'件を表示':'') : (active?'条件に合うイベントはありません。':'過去の公開イベントはまだありません。');
    list.replaceChildren(content);
    order.hidden=!filtered.length;clear.hidden=!active;
    more.hidden=shown.length>=filtered.length;
    if(!more.hidden)more.textContent='さらに'+Math.min(pageSize,filtered.length-shown.length)+'件を見る';
    if(focus){focus.tabIndex=-1;focus.focus();}
  }

  search.addEventListener('input',e=>{if(!e.isComposing){visible=pageSize;render();}});
  search.addEventListener('compositionend',()=>{visible=pageSize;render();});
  month.addEventListener('change',()=>{visible=pageSize;render();});
  clear.addEventListener('click',()=>{search.value='';month.value='';visible=pageSize;render();search.focus();});
  more.addEventListener('click',()=>{visible+=pageSize;render(true);});
  retry.addEventListener('click',()=>load(true));

  async function load(fromRetry=false){
    const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),8000);
    retry.hidden=true;
    status.textContent='開催情報を読み込んでいます…';
    try {
      const r=await fetch(new URL('../events/history.json', location.href),{cache:'no-cache',credentials:'omit',redirect:'error',signal:ctl.signal});
      if(!r.ok)throw Error('feed unavailable');
      const data=await r.json();
      if(!Array.isArray(data?.events)||data.events.length>3000)throw Error('invalid feed');
      events=archive(data.events,new Date());
      for(const key of new Set(events.map(e=>e.date.slice(0,7)))){
        const option=add('option','',monthLabel(key),month);
        option.value=key;
      }
      controls.hidden=!events.length;
      render();
      if(fromRetry&&!controls.hidden)search.focus();
    } catch {
      retry.hidden=false;
      status.textContent='開催情報を読み込めませんでした。再読み込みするか、公式のイベント一覧をご覧ください。';
      if(fromRetry)retry.focus();
    } finally {clearTimeout(timer);}
  }
  load();
})();
