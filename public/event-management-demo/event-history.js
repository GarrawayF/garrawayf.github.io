'use strict';
(() => {
  const status = document.querySelector('#history-status');
  const list = document.querySelector('#history-list');
  const dayJst = value => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
  const clean = (value, max) => typeof value==='string' && value.length<=max ? value.trim() : '';
  const clock = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const stamp = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(?::[0-9]{2})?(?:Z|[+-][0-9]{2}:[0-9]{2})?$/;
  function day(value) {
    if(typeof value!=='string'||!(clock.test(value)||stamp.test(value)))return '';
    const prefix=value.slice(0,10);
    const test=new Date(prefix+'T00:00:00Z');
    if(!Number.isFinite(+test)||test.toISOString().slice(0,10)!==prefix)return '';
    if(value===prefix)return prefix;
    const timed=new Date(value.replace(' ','T')+(/(?:Z|[+-][0-9]{2}:[0-9]{2})$/.test(value)?'':'+09:00'));
    return Number.isFinite(+timed) ? dayJst(timed) : '';
  }
  function archive(rows, now) {
    const today=dayJst(now), unique=new Map();
    for(const row of rows){
      if(!row || typeof row!=='object' || row.isExercise===true || row.isFictional===true || row.status==='cancelled')continue;
      const id=clean(row.id,200), title=clean(row.title,250), date=day(row.start_time)||day(row.date);
      const end=day(row.end_time)||date;
      if(!id || !title || !date || date>=today || end>=today || /^sample-event-/i.test(id) || /^(?:架空|ダミー|サンプル|テスト用)(?:$|[\s：:]|案件|交流会|イベント)/.test(title))continue;
      if(!unique.has(id))unique.set(id,{date,title,venue:clean(row.venue,200)});
    }
    return [...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'ja'));
  }
  const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),8000);
  fetch(new URL('../events/feed.json', location.href),{cache:'no-cache',credentials:'omit',redirect:'error',signal:ctl.signal})
    .then(r=>{if(!r.ok)throw Error('feed unavailable');return r.json();})
    .then(data=>{
      if(!Array.isArray(data?.events)||data.events.length>3000)throw Error('invalid feed');
      const events=archive(data.events,new Date());
      list.replaceChildren(...events.map(e=>{
        const li=document.createElement('li'), time=document.createElement('time'), title=document.createElement('strong');
        time.dateTime=e.date; time.textContent=e.date.replaceAll('-','/'); title.textContent=e.title; li.append(time,title);
        if(e.venue){const venue=document.createElement('span');venue.textContent=e.venue;li.append(venue);}
        return li;
      }));
      status.textContent=events.length ? '公開履歴 '+events.length+'件｜新しい順' : '掲載できる過去の公開イベントはありません。';
    })
    .catch(()=>{status.textContent='開催情報を読み込めませんでした。「開催アーカイブの詳細」からご覧ください。';})
    .finally(()=>clearTimeout(timer));
})();
