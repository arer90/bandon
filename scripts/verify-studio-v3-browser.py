"""Local browser regression for proof screens, authored forms, and evidence-first assessment."""
import os, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path(os.environ.get('BANDON_SCREENSHOTS','/tmp/bandon-v3-qa'))
out.mkdir(parents=True,exist_ok=True)
base=os.environ.get('BANDON_TEST_URL','http://127.0.0.1:5173/')
preview=os.environ.get('BANDON_PORTABLE')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('BANDON_CHROMIUM'),headless=True,
   args=['--no-sandbox','--disable-dev-shm-usage','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
 ctx=browser.new_context(viewport={'width':1410,'height':1030})
 q=ctx.new_page()
 q.set_default_timeout(12000)
 errors=[]
 q.on('pageerror',lambda e:errors.append(str(e)))
 q.on('dialog',lambda x:x.accept())
 def b(name):return q.get_by_role('button',name=name,exact=True).first
 def h(name):return q.get_by_role('heading',name=name,exact=True).first
 def body_text():return q.locator('body').inner_text()
 def goto(url):
  q.goto(url,wait_until='domcontentloaded')
  option=q.get_by_role('button',name=re.compile(r'TOEFL iBT \(2026 개편\)')).first
  if option.count(): option.click();b('개인 보드로 바로 들어가기').click()
  expect(h('어디서 부족한지부터')).to_be_visible()
 def snap(n):
  q.evaluate('window.scrollTo(0,0)');q.screenshot(path=str(out/n),full_page=True,animations='disabled')
 def train(track,task):
  b('실전 학습').click();b(track).click()
  q.get_by_label('과제 유형').select_option(task)
  q.get_by_label('최대 문항 수').select_option('1')
  b('연습 시작').click()
 goto(base)
 expect(q.locator('.tb-part').get_by_text('미평가',exact=True)).to_have_count(4)
 expect(q.get_by_text('비교 데이터 수집 중',exact=True)).to_be_visible()
 snap('BandOn_v3_01_대시보드.png')
 # Example is labeled and unsaveable. Its plus and minus come from its visible sample text.
 b('답안 평가 예시 보기').click();expect(h('답안 평가 예시')).to_be_visible()
 expect(q.get_by_text('학습용 예시 · 저장되지 않음',exact=True)).to_be_visible()
 assert q.locator('.tr-border-plus').count() >= 1
 assert q.locator('.tr-border-minus').count() >= 1
 expect(q.locator('.tr-border-minus').get_by_text('need extension',exact=False).first).to_be_visible()
 expect(b('내 템플릿에 저장')).to_have_count(0)
 q.locator('.tr-anchors summary').click()
 expect(q.locator('.tr-anchors dt').filter(has_text=re.compile('^5$'))).to_be_visible()
 expect(q.locator('.tr-anchors dt').filter(has_text=re.compile('^0$'))).to_be_visible()
 # Capture a focused slice with the rating guide and multiple real sample observations above the fold.
 snap('BandOn_v3_02_평가근거.png')
 b('목록으로').click()
 # Explicit rubric switches across every section and every active task.
 for section in ('RC · Reading','LC · Listening','WR · Writing','SP · Speaking'):
  q.locator('.tb-part').filter(has_text=section).click()
  for task in q.locator('.tr-tabs button').all():
   task.click();expect(q.locator('.tr-guide h3')).to_have_text(task.inner_text())
 # B selection and actual grouped letter completion.
 b('모의고사').click()
 expect(h('2026 정규 모의 A')).to_be_visible()
 q.locator('.tb-form-choice').filter(has_text='정규 모의 B').click()
 expect(h('2026 정규 모의 B')).to_be_visible()
 snap('BandOn_v3_03_모의고사선택.png')
 b('120문항 모의 시작').click();b('섹션 시작').click()
 expect(q.get_by_text('RC · 1–10 / 50',exact=True)).to_be_visible()
 expect(q.locator('.tb-gap-text input')).to_have_count(10)
 expect(q.get_by_role('button',name='내 템플릿',exact=True)).to_have_count(0)
 q.get_by_label('빈칸 1',exact=True).fill('men')
 snap('BandOn_v3_04_실전시험실.png')
 b('다음 문제 묶음').click()
 expect(q.get_by_text('RC · 11–20 / 50',exact=True)).to_be_visible()
 b('이전 문항').click();expect(q.get_by_label('빈칸 1',exact=True)).to_have_value('men')
 b('나가기').click()
 train('LC · Listening','Listen and Choose a Response')
 expect(b('답안 확인')).to_be_disabled()
 b('음원 재생').click()
 expect(q.get_by_text('청취 완료',exact=True)).to_be_visible(timeout=25000)
 assert q.locator('audio').evaluate('(a)=>a.duration>0&&a.ended&&!a.error')
 q.get_by_role('button',name=re.compile('message you as soon as I finish')).click()
 b('답안 확인').click()
 expect(q.get_by_text('정답',exact=True)).to_be_visible()
 b('결과 보기').click()
 expect(q.locator('.tr-border-plus').first).to_be_visible()
 # Deliberate grammar error with visible positive evidence for polite request.
 train('WR · Writing','Write an Email')
 q.get_by_label('영어 답안').fill('Dear Supervisor, could you open the meeting room after four? I need extension because my assignment is due tonight. Thank you for your help.')
 b('답안 확인').click();b('결과 보기').click()
 expect(q.locator('.tr-border-plus').first).to_be_visible()
 expect(q.locator('.tr-border-minus').first).to_be_visible()
 expect(q.locator('.tr-border-minus').get_by_text('need an extension',exact=False).first).to_be_visible()
 # AI transport must be user-initiated; mock provider returns deterministic proof for UI only.
 calls=[]
 def deep(route):
  calls.append(route.request.post_data_json)
  route.fulfill(json={'model':'QA fixture','findings':[{'id':'register','criterion':'어조','status':'plus','quote':'could you open the meeting room after four?','analysis':'A polite request was included.','revision':'','nextStep':'Keep the polite form.'}]})
 q.route('**/api/v1/toefl/deep-review',deep)
 b('심층 AI 코칭').click()
 assert not calls
 b('텍스트 전송에 동의하고 분석').click()
 expect(q.get_by_text('A polite request was included.',exact=True)).to_be_visible()
 assert len(calls)==1 and calls[0]['consent'] and 'audioBase64' not in calls[0]
 b('평가 기준 · 근거').click()
 b('내 템플릿에 저장').click()
 b('내 템플릿').click();expect(q.get_by_text('아직 재시험 없음',exact=False)).to_be_visible()
 b('새 주제로 무힌트 재시험').click();b('섹션 시작').click()
 expect(q.get_by_text('need an extension',exact=True)).to_have_count(0)
 q.get_by_label('영어 답안').fill('Could I move our meeting to Tuesday? I need an appointment next week because my schedule has changed.')
 b('시험 제출').click()
 expect(q.get_by_text('새 문제 재시험 · 새 답안에서 확인됨',exact=True)).to_be_visible()
 b('홈').click()
 expect(h('최근 답안 다시 보기')).to_be_visible()
 snap('BandOn_v3_05_내기록.png')
 # Pro must be viewable without granting rights; login should not pretend activated.
 b('요금제').click()
 expect(q.get_by_text('Free',exact=False).first).to_be_visible()
 expect(q.get_by_text('Pro',exact=False).first).to_be_visible()
 snap('BandOn_v3_06_Free_Pro.png')
 passes=q.get_by_role('region',name='기간별 집중 패스')
 expect(passes.locator('.bdp-pass-price')).to_have_text(['₩19,000','₩27,000','₩42,000','₩69,000','₩139,000'])
 expect(passes.get_by_text('요금안 · 구매 불가',exact=True)).to_be_visible()
 expect(passes.get_by_role('button')).to_have_count(0)
 b('7일 일정 미리보기').click();expect(q.locator('.bdp-calendar li')).to_have_count(7)
 expect(b('1일 일정 .ics')).to_be_visible();expect(b('계정에 저장')).to_have_count(0)
 b('로그인 / 계정').click()
 assert 'Google' in body_text() and '이메일' in body_text()
 b('무료 · Pro 플랜').click()
 expect(q.locator('.bdp-compact .bdp-pass-price')).to_have_text(['₩19,000','₩27,000','₩42,000','₩69,000','₩139,000'])
 q.keyboard.press('Escape')
 q.reload(wait_until='domcontentloaded');expect(h('어디서 부족한지부터')).to_be_visible()
 b('내 템플릿').click()
 expect(q.get_by_text('새 답안에서 확인됨',exact=False)).to_be_visible()
 # Both legacy exam criteria screens are reachable from the unified exam selector.
 selector=q.locator('header select').first
 selector.select_option('ielts')
 expect(h('시험별 채점 기준과 내 답안 근거')).to_be_visible()
 expect(q.get_by_text('IELTS Academic',exact=True).first).to_be_visible()
 selector.select_option('gre')
 expect(q.get_by_text('GRE General Test',exact=True).first).to_be_visible()
 assert not errors,errors
 print('PASS rubric example/anchors, 12-task switching, fixed form selection and grouped gaps, real LC playback, paper review, consented AI, fresh transfer, plans, auth entry, IELTS/GRE.')
 # Isolated mobile viewport for typography and absence of nested card overflow.
 mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,device_scale_factor=1,has_touch=True)
 mobile.goto(base,wait_until='domcontentloaded')
 mobile.get_by_role('button',name=re.compile(r'TOEFL iBT \(2026 개편\)')).first.click()
 mobile.get_by_role('button',name='개인 보드로 바로 들어가기',exact=True).click()
 expect(mobile.get_by_role('heading',name='어디서 부족한지부터',exact=True)).to_be_visible()
 mobile.get_by_role('button',name='답안 평가 예시 보기',exact=True).click()
 expect(mobile.locator('.tr-border-minus').first).to_be_visible()
 assert mobile.evaluate('document.documentElement.scrollWidth')<=395
 mobile.screenshot(path=str(out/'BandOn_v3_07_모바일평가.png'),full_page=True)
 print('PASS 390px mobile rubric without horizontal overflow.')
 if preview:
  fresh=browser.new_context(viewport={'width':1410,'height':1030})
  q=fresh.new_page()
  goto(Path(preview).resolve().as_uri())
  train('LC · Listening','Listen and Choose a Response')
  b('음원 재생').click()
  expect(q.get_by_text('청취 완료',exact=True)).to_be_visible(timeout=25000)
  assert q.locator('audio').evaluate('(a)=>a.src.startsWith("data:audio/")&&a.ended')
  print('PASS portable file:// app plus embedded audio.')
