// Run with Node, Playwright and its Chromium (or set CHROMIUM_BIN).
// No network: both origins are fulfilled in memory; all other requests are aborted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright');
const html = readFileSync(new URL('../../public/event-management-demo/concierge.html', import.meta.url), 'utf8');
const origin = 'https://garrawayf.github.io';
const entry = origin + '/event-management-demo/concierge.html';
const api = 'https://garraway-event-review-oct03.delpiero.chatgpt.site/api/github/staff/';
const caseId = 'offline-publication-case';
const event = {
  id: caseId, version: 9, canManage: true, booking: 'confirmed', outcome: 'active',
  tasks: [], history: [], common: {eventTitle: '架空の公開検証会', attendance: '8'},
  schedule: {candidates: [], program: []}, journey: {stage: 3}
};
const row = {id: caseId, title: event.common.eventTitle, version: event.version};
const defaults = {date: '2032-05-19', title: row.title, venue: '架空会場', organizer: '架空団体',
  start_time: '2032-05-19T17:10:00+09:00', end_time: '2032-05-19T18:40:00+09:00'};
const token = 'a'.repeat(64), expiresAt = Date.now() + 600000;
const credentials = 'Bearer ' + token + '.' + expiresAt;
const seen = [], forbidden = [], errors = [];
let fields = {description:'', url:'', image_url:'', fee:'', registration:''};
let published = false;
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_BIN || undefined,
  args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND']});
try {
  const context = await browser.newContext({offline:true, serviceWorkers:'block'});
  await context.route('**/*', async route => {
    const req = route.request(), url = req.url();
    if (url === entry + '?event=' + caseId && req.isNavigationRequest())
      return route.fulfill({contentType:'text/html; charset=utf-8', body:html});
    const headers = {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers':'Authorization, Content-Type',
      'Access-Control-Allow-Methods':'POST', 'Content-Type':'application/json; charset=utf-8'};
    if (url.startsWith(api) && req.method() === 'OPTIONS') return route.fulfill({status:204, headers});
    if (!url.startsWith(api) || req.method() !== 'POST') { forbidden.push(url); return route.abort(); }
    const operation = url.slice(api.length), payload = req.postDataJSON();
    const {authorization, cookie} = await req.allHeaders();
    seen.push({operation, payload, authorization, cookie});
    const respond = data => route.fulfill({headers, json:data});
    if (operation === 'init') return respond({ok:true, data:{ready:true}});
    if (operation === 'login') return respond({ok:true, data:{token, expiresAt}});
    if (authorization !== credentials || cookie) { forbidden.push('credential boundary'); return route.abort(); }
    if (operation === 'rpc') {
      const {action} = payload.request;
      if (action === 'bootstrap') return respond({ok:true, data:{role:'shared-concierge', fields:{}, groups:[],
        members:[], capabilities:{submit:false}, mode:'sheet-trial'}});
      if (action === 'list') return respond({ok:true, data:[row]});
      if (action === 'read' && payload.request.id === caseId) return respond({ok:true, data:event});
    }
    if (operation === 'publication' && payload.id === caseId) {
      if (payload.action === 'status') return respond({ok:true, eligible:true, defaults, publicFields:fields,
        revision:published ? 1 : 0, sourceVersion:9, facebook:{state:'not-recorded'},
        event:published ? {...defaults, ...fields} : null,
        publicLink:published ? 'https://event.example.invalid/test' : ''});
      if (payload.action === 'publish') {
        published = true;
        fields = payload.publicFields;
        return respond({ok:true, state:'published', revision:1});
      }
    }
    forbidden.push(operation + '/' + payload.action);
    return route.abort();
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  p.on('pageerror', error => errors.push(error.message));
  await p.goto(entry + '?event=' + caseId);
  await p.locator('#staff-login-form [name=password]').fill('OFFLINE-FIXTURE-ONLY');
  await p.locator('#staff-login-form button').click();
  const panel = p.locator('.gf-publication');
  await panel.locator('summary').first().waitFor();
  assert.equal(seen.filter(x => x.operation === 'publication').length, 0);
  await panel.locator('summary').first().click();
  const submit = panel.getByRole('button', {name:'HP掲載', exact:true});
  await submit.waitFor();
  await submit.click();
  assert.equal(seen.filter(x => x.payload.action === 'publish').length, 0, 'required notice must precede publication');
  await panel.locator('[name=description]').fill('架空の公開案内です。');
  assert.equal(await panel.locator('input[type=checkbox]').count(), 0);
  await submit.click();
  await panel.getByRole('button', {name:'掲載内容を更新', exact:true}).waitFor();
  assert.deepEqual(seen.filter(x => x.operation === 'publication').map(x => x.payload.action), ['status', 'publish', 'status']);
  assert.deepEqual(seen.find(x => x.payload.action === 'publish').payload, {
    action:'publish', id:caseId, sourceVersion:9, expectedRevision:0, confirmPublic:true,
    publicFields:{description:'架空の公開案内です。', url:'', image_url:'', fee:'', registration:''}
  });
  assert.equal(seen.filter(x => x.operation === 'login').length, 1);
  assert.deepEqual(forbidden, []);
  assert.deepEqual(errors, []);
  console.log('PASS: staff login, case detail, lazy status, required public fields, one publication click and refreshed state.');
} finally { await browser.close(); }
