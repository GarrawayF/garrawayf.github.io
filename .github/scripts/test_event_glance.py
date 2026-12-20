import re
import subprocess
import unittest
from pathlib import Path

APP = Path(__file__).resolve().parents[2] / '.github/fixtures/retired-events'
def vm(src, test):
    subprocess.run(['node','-e',"""const assert=require('node:assert/strict');
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const availableWork=e=>e.tasks??[];
""" + src + '\n' + test],check=True)

class Glance(unittest.TestCase):
    def test_applicant_next_action_is_server_derived_and_not_a_booking_claim(self):
        s=(APP/'resume.js').read_text()
        a=s[s.index('function glancePanel('):s.index('const ownOpen=')]
        b=s[s.index('function applicantStatus('):s.index('function ownerName(')]
        vm(a+b,"""
const waiting={booking:'unconfirmed',journey:{stage:1},applicantProgress:{status:'事前確認中',waitingOn:'運営からの確認待ち',nextAction:'連絡をお待ちください'}};
assert.match(applicantStatus(waiting),/予約はまだ確定していません/);
assert.match(applicantStatus(waiting),/Garraway Fの運営/);
assert.match(applicantStatus(waiting),/連絡をお待ちください/);
assert.doesNotMatch(applicantStatus(waiting),/予約が確定しました/);
const edit={...waiting,tasks:[{due:'2026-12-10'}],applicantProgress:{status:'修正のお願い',waitingOn:'あなた',nextAction:'<追加項目を入力>'}};
assert.match(applicantStatus(edit),/あなた/);
assert.match(applicantStatus(edit),/期限：2026-12-10/);
assert.match(applicantStatus(edit),/&lt;追加項目を入力&gt;/);
assert.match(applicantStatus({...waiting,booking:'confirmed'}),/予約が確定しました/);
assert.match(applicantStatus({...waiting,outcome:'cancelled'}),/追加の操作は不要/);
assert.match(applicantStatus({...waiting,booking:'confirmed',changePending:true}),/変更は未確定/);
assert.match(applicantStatus({...edit,changePending:true}),/変更も予約も、まだ確定していません/);
assert.match(applicantStatus({...waiting,applicantProgress:{}}),/次に動く人<\/dt><dd>確認中/);
""")
    def test_staff_next_action_does_not_enable_others_task(self):
        s=(APP/'concierge.html').read_text()
        a=s[s.index('function glancePanel('):s.index('  function detailSummary(')]
        b=s[s.index('    const booked ='):s.index('    const teamText =')]
        vm(a+'\nfunction panel(e,flow){'+b+'return glance}',"""
const flow={stageLabel:'詳細確認',nextTask:{id:'hearing',mine:true,due:'12/9'},nextActor:'コンシェルジュ',nextAction:'確認する'};
assert.match(panel({booking:'unconfirmed'},flow),/予約未確定/);
assert.match(panel({booking:'unconfirmed'},flow),/期限：12\/9/);
assert.match(panel({booking:'confirmed'},flow),/予約確定/);
assert.match(panel({operationalProgress:{booking:'reported-confirmed'}},flow),/共有記録あり/);
assert.doesNotMatch(panel({}, {...flow,nextTask:{...flow.nextTask,mine:false},nextActor:'主催者'}), /次の作業を開く/);
assert.doesNotMatch(panel({outcome:'cancelled'},flow), /次の作業を開く/);
assert.match(panel({outcome:'cancelled'},flow), /追加の作業はありません/);
assert.match(panel({}, {...flow,unknown:true}), /原票と管理票の内容を照合/);
assert.doesNotMatch(panel({}, {...flow,unknown:true}), /次の作業を開く/);
""")
