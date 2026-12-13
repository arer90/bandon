"""Exercise the full 120 records without waiting for each synthetic audio file in real time."""
import os,re
from playwright.sync_api import sync_playwright, expect

base=os.getenv('BANDON_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('BANDON_CHROMIUM'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 q=browser.new_page(viewport={'width':1410,'height':980})
 q.set_default_timeout(10000)
 errors=[]
 q.on('pageerror',lambda e:errors.append(str(e)))
 q.goto(base,wait_until='domcontentloaded')
 def b(s):return q.get_by_role('button',name=s,exact=True).first
 q.get_by_role('button',name=re.compile(r'TOEFL iBT \(2026 개편\)')).first.click()
 b('개인 보드로 바로 들어가기').click(); b('모의고사').click()
 q.locator('.tb-form-choice').filter(has_text='정규 모의 B').click()
 b('120문항 모의 시작').click()
 track_steps=[('RC',50),('LC',47),('WR',12),('SP',11)]
 for k,n in track_steps:
  b('섹션 시작').click()
  i=1
  while i<=n:
   expect(q.locator('.tb-examhead')).to_contain_text(re.compile(rf'{k} · {i}(?:–\d+)? / {n}'))
   group=q.locator('.tb-gap-text input')
   if group.count()>1:
    c=group.count(); group.first.fill('a'); b('다음 문제 묶음').click();i+=c;continue
   if k in ('LC','SP'):
    q.locator('audio[src*="toefl-fixed"]').first.dispatch_event('ended')
    expect(q.get_by_text('청취 완료',exact=True)).to_be_visible()
   if q.locator('.tb-answers button').count():q.locator('.tb-answers button').first.click()
   if k=='WR' and q.get_by_label('영어 답안').count():q.get_by_label('영어 답안').fill('Could you confirm the workshop time? Thank you.')
   b('시험 제출' if k=='SP' and i==n else '다음 문항').click();i+=1
 expect(q.get_by_role('heading',name='제출 결과',exact=True)).to_be_visible()
 assert q.get_by_label('답안 선택').locator('option').count()==120
 assert not errors,errors
 print('PASS B 4 sections and 120 result records, grouped gaps, keyed and open responses (audio completion simulated for traversal).')
 b('실전 학습').click(); b('LC · Listening').click()
 q.get_by_label('과제 유형').select_option('Listen and Choose a Response')
 q.get_by_label('최대 문항 수').select_option('1')
 q.route('**/audio/toefl-fixed/*.mp3',lambda route:route.abort())
 b('연습 시작').click()
 expect(q.get_by_text('음원에 문제가 있습니다.',exact=False)).to_be_visible()
 b('음원 문제로 건너뛰기').click()
 expect(q.get_by_text('1개 음원 미재생 문항은 채점에서 제외했습니다.',exact=True)).to_be_visible()
 print('PASS failed audio appears and is not marked wrong.')
