"""Browser check for speaking evidence isolation (Playwright; uses fake server, no external upload)."""
import base64
import functools
import http.server
import json
import os
import subprocess
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[1]
source = root / 'src/components/ToeflSpeechEvidence.tsx'
with tempfile.TemporaryDirectory(prefix='bandon-speech-fixture-') as scratch:
    fixture = Path(scratch)
    (fixture / 'node_modules').symlink_to(root / 'node_modules', target_is_directory=True)
    entry = fixture / 'fixture.tsx'
    legacy = root / 'src/components/SpeakingLabView.tsx'
    defaults = root / 'src/data/bandonData.ts'
    (fixture / 'audio').symlink_to(root / 'public/audio', target_is_directory=True)
    entry.write_text('''
import * as React from 'react';
import {createRoot} from 'react-dom/client';
import {ToeflSpeechEvidence} from ''' + json.dumps(str(source)) + ''';
import {SpeakingLabView} from ''' + json.dumps(str(legacy)) + ''';
import {DEFAULT_POLICY,DEFAULT_GATEWAY_CONFIG} from ''' + json.dumps(str(defaults)) + ''';
const sampleRate=16000, count=3*sampleRate;
const buf=new ArrayBuffer(44+2*count);
const d=new DataView(buf);
function text(o,s){for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i));}
text(0,'RIFF'); d.setUint32(4,36+count*2,true); text(8,'WAVE'); text(12,'fmt ');
d.setUint32(16,16,true); d.setUint16(20,1,true); d.setUint16(22,1,true); d.setUint32(24,sampleRate,true);
d.setUint32(28,2*sampleRate,true); d.setUint16(32,2,true); d.setUint16(34,16,true);
text(36,'data');d.setUint32(40,2*count,true);
for(let i=0;i<count;i++){
 const t=i/sampleRate;
 const level=(t>.15&&t<.95||t>1.8&&t<2.77)?.2:.001;
 d.setInt16(44+2*i,Math.round(level*32767*Math.sin(t*Math.PI*2*163)),true);
}
const url=URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));
function App(){
 const [confirmed, setConfirmed]=React.useState('');
 return <main className="tb">
   <ToeflSpeechEvidence lang="en" recordingUrl={url} allowTranscription
      transcript={confirmed} onConfirmTranscript={setConfirmed}/>
   <output aria-label="Confirmed value">{confirmed}</output>
 </main>
}
const noop=()=>{};
createRoot(document.getElementById('root')).render(location.search.includes('legacy')?
  <SpeakingLabView lang="en" policy={{...DEFAULT_POLICY,exam:'ielts'}} gatewayConfig={DEFAULT_GATEWAY_CONFIG}
    accent="uk_male" personalTemplates={[]} onChangeAccent={noop} onSaveTemplate={noop} onDeleteTemplate={noop}
    onSaveSpokenLog={noop} onAddTraces={noop}/>:<App/>);
''', encoding='utf-8')
    (fixture / 'index.html').write_text(
        '<!DOCTYPE html><meta charset="utf-8"><title>Speaking evidence browser fixture</title>'
        '<link rel="stylesheet" href="web.css"><div id="root"></div><script src="web.js"></script>',
        encoding='utf-8',
    )
    subprocess.run([
        str(root / 'node_modules/.bin/esbuild'), str(entry),
        '--bundle', '--jsx=automatic', f'--outfile={fixture / "web.js"}',
    ], check=True, capture_output=True)
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(QuietHandler, directory=scratch),
    )
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as browser:
            args = {'headless': True, 'args': ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']}
            if os.environ.get('BANDON_CHROMIUM'):
                args['executable_path'] = os.environ['BANDON_CHROMIUM']
            chrome = browser.chromium.launch(**args)
            page = chrome.new_page()
            posts = []

            def mock_transcription(route):
                data = route.request.post_data_json
                posts.append(data)
                assert data['mimeType'] == 'audio/wav'
                assert base64.b64decode(data['audioBase64'])[:4] == b'RIFF'
                route.fulfill(json={
                    'ok': True,
                    'transcript': 'I took the buss to campus.',
                    'metrics': {'clarityPct': 99},
                })

            page.route('**/api/v1/speaking/transcribe', mock_transcription)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            expect(page.locator('.tb-se-metrics').get_by_text('3.0s')).to_be_visible()
            expect(page.locator('.tb-se-metrics>div').nth(2).get_by_text('1', exact=True)).to_be_visible()
            clip = page.get_by_label('Your recording')
            clip.evaluate('(audio)=>audio.play()')
            page.wait_for_function("document.querySelector('audio').currentTime > 0.005")
            assert not posts
            page.get_by_text('External transcription (optional)').click()
            send = page.get_by_role('button', name='Send this recording only')
            expect(send).to_be_disabled()
            page.get_by_label('Send this recording to Groq for transcription.').check()
            expect(send).to_be_enabled()
            assert not posts
            send.click()
            expect(page.get_by_text('Automatic draft · not confirmed')).to_be_visible()
            expect(page.get_by_label('Confirmed value')).to_have_text('')
            assert len(posts) == 1
            expect(page.get_by_label('Send this recording to Groq for transcription.')).not_to_be_checked()
            page.get_by_role('button', name='Use draft in the editor').click()
            editor = page.get_by_label('Words actually spoken')
            expect(editor).to_have_value('I took the buss to campus.')
            editor.fill('I took the bus to campus.')
            use = page.get_by_role('button', name='Use this transcript as evidence')
            expect(use).to_be_disabled()
            page.get_by_label('I have verified that this matches what I actually said.').check()
            use.click()
            expect(page.get_by_label('Confirmed value')).to_have_text('I took the bus to campus.')
            expect(page.get_by_text('Confirmed transcript added to the evidence.')).to_be_visible()
            assert len(posts) == 1
            assert '99' not in page.locator('.tb-se').inner_text(), 'The STT confidence is not a pronunciation result.'
            legacy_page = chrome.new_page()
            legacy_page.add_init_script('''
window.micRequests=0;
window.browserSpeechRequests=0;
const actualMic=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
navigator.mediaDevices.getUserMedia=(options)=>{window.micRequests++;return actualMic(options)};
class TrackedCloudSpeech {constructor(){window.browserSpeechRequests++;}}
window.SpeechRecognition=TrackedCloudSpeech;
window.webkitSpeechRecognition=TrackedCloudSpeech;
''')
            legacy_posts = []

            def legacy_api(route):
                legacy_posts.append(route.request.url)
                if route.request.url.endswith('/speaking-coach') and len(legacy_posts) == 2:
                    route.fulfill(json={
                        'ok': True,
                        'modelUsed': 'local_test_stub',
                        'latencyMs': 10,
                        'feedback': {
                            'estimatedBand': 8.5,
                            'strengthNote': 'Your reason is tied to traffic noise.',
                            'improvementNote': 'Give a concrete example.',
                            'upgradedAnswer': 'I prefer bicycles because they make streets quieter.',
                            'followUpQuestion': 'Would this help crowded streets?',
                        },
                    })
                else:
                    route.fulfill(status=503, json={'ok': False})

            legacy_page.route('**/api/**', legacy_api)
            legacy_page.goto(f'http://127.0.0.1:{server.server_port}/?legacy')
            expect(legacy_page.get_by_text('Speaking time · Start recording if you want')).to_be_visible(timeout=12000)
            assert legacy_page.evaluate('window.micRequests') == 0
            assert legacy_page.evaluate('window.browserSpeechRequests') == 0
            legacy_page.get_by_role('button', name='Start local recording').click()
            expect(legacy_page.get_by_role('button', name='Stop local recording')).to_be_visible()
            expect(legacy_page.get_by_text('Recording locally · Input level only')).to_be_visible(timeout=12000)
            legacy_page.wait_for_timeout(650)
            legacy_page.get_by_role('button', name='Stop local recording').click()
            expect(legacy_page.get_by_label('Your recording')).to_be_visible()
            assert legacy_page.evaluate('window.micRequests') == 1
            assert legacy_page.evaluate('window.browserSpeechRequests') == 0
            assert not legacy_posts
            legacy_page.get_by_label('Words actually spoken').fill('I prefer bicycles because they make streets quieter.')
            legacy_page.get_by_label('I have verified that this matches what I actually said.').check()
            legacy_page.get_by_role('button', name='Use this transcript as evidence').click()
            assert not legacy_posts
            review = legacy_page.get_by_role('button', name='Send confirmed transcript for text review')
            review.click()
            expect(legacy_page.get_by_text('Score unavailable', exact=False)).to_be_visible()
            assert len(legacy_posts) == 1 and legacy_posts[0].endswith('/speaking-coach')
            assert '6.5' not in legacy_page.locator('body').inner_text()
            review.click()
            expect(legacy_page.get_by_text('No score · transcript only', exact=False)).to_be_visible()
            expect(legacy_page.get_by_text('Give a concrete example.', exact=False)).to_be_visible()
            assert len(legacy_posts) == 2, legacy_posts
            assert '8.5' not in legacy_page.locator('body').inner_text()
            chrome.close()
    finally:
        server.shutdown()
        server.server_close()

print('PASS Speaking evidence UI: actual local playback and waveform, no automatic upload, once-only consent, separately confirmed/edited transcript, provider score ignored.')

print('PASS Legacy IELTS Speaking: prompt does not activate mic/browser STT, explicit local recording and confirmation make no POST, unavailable AI provides no fabricated band, successful text-only result ignores returned band and does not synthesize audio automatically.')
