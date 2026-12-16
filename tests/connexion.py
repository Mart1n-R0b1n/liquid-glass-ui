"""Depuis la racine du kit, lancer python3 tests/connexion.py avec Playwright et Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    html = (root / 'gabarits/connexion.html').read_text(encoding='utf-8')
    html = html.replace('action="#"', 'action="/code"')
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(reduced_motion='reduce', viewport={'width': 320, 'height': 720})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def respond(route):
        if status == 0:
            route.abort()
        else:
            route.fulfill(status=status, headers={'Access-Control-Allow-Origin': '*'}, body='{}')

    page.route('http://localhost/**', lambda route: route.abort())
    for name in ('liquid-glass.js', 'liquid-glass.css', 'liquid-glass-fonts.css'):
        page.route('http://localhost/' + name, lambda route: route.fulfill(path=root / route.request.url.split('/')[-1]))
    page.route('http://localhost/code', respond)
    page.route('http://localhost/', lambda route: route.fulfill(content_type='text/html', body=html))
    page.goto('http://localhost/')
    field = page.locator('[name=code]')
    for status, state in [(401, 'error'), (429, 'limited'), (503, 'unavailable'),
                          (0, 'unavailable'), (200, 'done')]:
        field.fill('123456')
        page.locator(f'.lg-status .lg-on[data-state="{state}"]').wait_for()
        if state != 'done':
            page.wait_for_function("!document.querySelector('[name=code]').readOnly")
            assert field.input_value() == ''
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        print(status, state)
    assert not errors, errors
    browser.close()
