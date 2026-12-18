"""Browser smoke test of the production build with isolated, simulated API responses.

Run after `npm run build`: python verification/verify_launch_feedback.py
Requires Playwright and installed Chrome. No production API calls are made.
"""
import json
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/dashboard', '/admin/inbox'):
            self.path = '/index.html'
        super().do_GET()

    def log_message(self, *args):
        pass


def run():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT / 'frontend/build')))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    screenshots = Path(tempfile.mkdtemp(prefix='smb-feedback-browser-'))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='chrome', headless=True)
            for width, height in [(1440, 1000), (390, 844)]:
                state = {'sent': False, 'dismissed': False, 'answers': None}
                context = browser.new_context(viewport={'width': width, 'height': height}, locale='en-US')
                context.add_init_script("sessionStorage.setItem('token', 'local-test'); localStorage.setItem('smb.tour.v1.seen.preview-user', 'seen');")
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))

                def route_request(route):
                    path = urlparse(route.request.url).path
                    if '/api/' not in path:
                        if route.request.url.startswith(origin):
                            route.continue_()
                        else:
                            route.abort()
                        return
                    endpoint = path.split('/api/', 1)[1]
                    data = {}
                    if endpoint == 'auth/me':
                        data = {'id': 'preview-user', 'username': 'Preview producer', 'is_admin': True,
                                'created_at': '2020-01-01T00:00:00Z', 'needs_producer_name': False}
                    elif endpoint in ('subscription/status', 'subscription/sync'):
                        data = {'plan': 'plus', 'is_subscribed': True, 'reward_plus': True, 'reward_kind': 'launch_week',
                                'credits_remaining': 10, 'credits_total': 10, 'upload_credits_remaining': 2,
                                'upload_credits_total': 2, 'reward_ends_at': (datetime.now(timezone.utc) + timedelta(days=4)).isoformat()}
                    elif endpoint in ('descriptions', 'tags/history'):
                        data = []
                    elif endpoint == 'youtube/status':
                        data = {'connected': True}
                    elif endpoint == 'feedback/launch-week':
                        if route.request.method == 'POST':
                            state['answers'] = route.request.post_data_json
                            state['sent'] = True
                            data = {'ok': True, 'id': 'launch-week:preview-user'}
                        else:
                            data = {'eligible': not state['sent'] and not state['dismissed']}
                    elif endpoint == 'feedback/launch-week/dismiss':
                        state['dismissed'] = True
                        data = {'ok': True}
                    elif endpoint == 'admin/feedback':
                        data = {'items': [{'id': 'launch-week:preview-user', 'user_id': 'preview-user',
                                          'username': 'Preview producer', 'status': 'new', 'source': 'launch_week',
                                          'message': 'What broke or needs fixing:\nUpload stalled', 'platform': 'web'}]}
                    route.fulfill(status=200, content_type='application/json', body=json.dumps(data))

                context.route('**/*', route_request)
                page.goto(origin + '/dashboard')
                dialog = page.get_by_role('dialog')
                expect(dialog).to_be_visible()
                box = dialog.bounding_box()
                assert box['x'] >= -1 and box['x'] + box['width'] <= width + 1
                assert box['y'] >= -1 and box['y'] + box['height'] <= height + 1
                page.screenshot(path=str(screenshots / f'popup-{width}.png'), animations='disabled')
                page.get_by_label('What broke or needs fixing?').fill('Upload stalled')
                page.get_by_role('button', name='Send feedback', exact=True).click()
                expect(page.get_by_text('Thanks for your feedback!', exact=True)).to_be_visible()
                assert state['answers']['broken'] == 'Upload stalled'
                page.get_by_role('button', name='Done', exact=True).click()
                page.reload()
                expect(page.get_by_test_id('dashboard')).to_be_visible()
                expect(dialog).to_have_count(0)
                state['sent'] = False
                page.reload()
                expect(dialog).to_be_visible()
                page.get_by_role('button', name='No thanks', exact=True).click()
                expect(dialog).to_have_count(0)
                assert state['dismissed']
                page.reload()
                expect(page.get_by_test_id('dashboard')).to_be_visible()
                expect(dialog).to_have_count(0)
                page.goto(origin + '/admin/inbox')
                expect(page.get_by_text('Free Plus week feedback', exact=True)).to_be_visible()
                assert not errors, errors
                print(f'PASS {width}x{height}: popup bounds, submission, reload, dismissal, admin inbox; no page errors')
                context.close()
            browser.close()
        print(f'Screenshots: {screenshots}')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
