import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync('public/event-management-demo/event-history.js','utf8');
const official=JSON.parse(readFileSync('content/site-updates.json','utf8'));
class El {constructor(){this.children=[];} append(...nodes){this.children.push(...nodes);} replaceChildren(...nodes){this.children=nodes;}}
const S={date:'2026-11-15',id:'established-record',title:'公開履歴の検証用',venue:'Garraway F',internalNote:'非表示チェック',email:'invalid@example.invalid'};
const make=(id,x)=>({...S,id,...x});
async function render(rows,error=false){
 const status=new El(),list=new El();
 const req=(u,o)=>{assert.equal(u.href,'https://example.invalid/events/feed.json');assert.equal(o.credentials,'omit');return error?Promise.reject(Error('offline')):Promise.resolve({ok:true,json:()=>Promise.resolve({events:rows})});};
 const OriginalDate=Date; class Today extends OriginalDate {constructor(...a){super(...(a.length?a:['2026-12-05T01:00:00Z']));}}
 vm.runInNewContext(code,{document:{querySelector:n=>n==='#history-status'?status:list,createElement:()=>new El()},fetch:req,URL,location:{href:'https://example.invalid/event-management-demo/staff.html'},Date:Today,Intl,AbortController,setTimeout,clearTimeout});
 await new Promise(r=>setImmediate(r));return {status,list};
}
const {status,list}=await render([S,S,make('cancelled',{status:'cancelled'}),make('sample-event-1',{}),make('practice',{isExercise:true}),make('tomorrow',{date:'2026-12-06'}),make('today',{date:'2026-12-05'}),make('bad',{date:'2026-11-31'}),make('span',{end_time:'2026-12-05'}),make('older',{date:'2026-10-31',title:'以前の記録'})]);
assert.match(status.textContent,/2件/);
assert.deepEqual(list.children.map(e=>e.children[1].textContent),['公開履歴の検証用','以前の記録']);
assert.doesNotMatch(JSON.stringify(list),/非表示チェック|example.invalid/);
assert.match((await render([],true)).status.textContent,/開催アーカイブの詳細/);
const actual=await render(official.events);
assert(actual.list.children.length>0);console.log('Official past public archive count:',actual.list.children.length);
