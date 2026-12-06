import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code=readFileSync('public/event-management-demo/event-history.js','utf8');
const official=JSON.parse(readFileSync('content/site-updates.json','utf8'));
class El {
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.attributes={};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 focus(){this.focused=true;}
}
const S={date:'2026-11-15',id:'established-record',title:'公開履歴の検証用',venue:'Garraway F',organizer:'テスト組織',internalNote:'非表示チェック',email:'invalid@example.invalid'};
const make=(id,x)=>({...S,id,...x});
async function render(rows,error=false){
 const nodes=new Map(), find=k=>{if(!nodes.has(k))nodes.set(k,new El(k));return nodes.get(k);};
 const req=(u,o)=>{assert.equal(u.href,'https://example.invalid/events/history.json');assert.equal(o.credentials,'omit');return error?Promise.reject(Error('offline')):Promise.resolve({ok:true,json:()=>Promise.resolve({events:rows})});};
 const OriginalDate=Date; class Today extends OriginalDate {constructor(...a){super(...(a.length?a:['2026-12-05T01:00:00Z']));}}
 vm.runInNewContext(code,{document:{getElementById:find,createElement:(t)=>new El(t),createDocumentFragment:()=>new El('fragment')},fetch:req,URL,location:{href:'https://example.invalid/event-management-demo/staff.html'},Date:Today,Intl,AbortController,setTimeout,clearTimeout});
 await new Promise(r=>setImmediate(r));
 return {status:find('history-status'),list:find('history-list'),find};
}
function nodes(tree,tag){return [ ...(tree.tag===tag?[tree]:[]), ...tree.children.flatMap(e=>nodes(e,tag)) ];}
const a=await render([S,S,make('cancelled',{status:'cancelled'}),make('sample-event-1',{}),make('practice',{isExercise:true}),make('tomorrow',{date:'2026-12-06'}),make('today',{date:'2026-12-05'}),make('bad',{date:'2026-11-31'}),make('span',{end_time:'2026-12-05'}),make('older',{date:'2026-10-31',title:'以前の記録',url:'https://www.facebook.com/events/1162467363052471/?tracking=test'})]);
assert.match(a.status.textContent,/2件/);
assert.deepEqual(nodes(a.list,'h4').map(e=>e.textContent||e.children[0].children[0].textContent),['公開履歴の検証用','以前の記録']);
assert.equal(nodes(a.list,'a')[0].href,'https://www.facebook.com/events/1162467363052471/');
assert.doesNotMatch(JSON.stringify(a.list),/非表示チェック|example.invalid/);
a.find('history-search').value='ガラウェイ';a.find('history-search').listeners.input({isComposing:false});
assert.match(a.status.textContent,/条件に合う/);
a.find('history-search').value='てすと組織';a.find('history-search').listeners.input({isComposing:false});
assert.equal(nodes(a.list,'li').length,2);
a.find('history-month').value='2026-10';a.find('history-month').listeners.change();
assert.equal(nodes(a.list,'li').length,1);
a.find('history-clear').listeners.click();
assert.equal(nodes(a.list,'li').length,2);
assert.match((await render([],true)).status.textContent,/再読み込み/);
const unsafe=await render([make('malicious',{url:'https://www.facebook.com.evil.invalid/events/1/'}),make('non-event',{url:'https://www.facebook.com/profile.php?id=1'})]);
assert.equal(nodes(unsafe.list,'a').length,0);
const actual=await render(official.events);
assert.equal(nodes(actual.list,'li').length,18);
const total=Number(actual.status.textContent.match(/全(\d+)件/)[1]);
while(!actual.find('history-more').hidden)actual.find('history-more').listeners.click();
assert.equal(nodes(actual.list,'li').length,total);
console.log('Official past public archive count:',total);
