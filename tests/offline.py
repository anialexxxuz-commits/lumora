"""Load the unauthenticated shell, disconnect and ensure scripts are still available."""
from playwright.sync_api import sync_playwright
import os, shutil, threading, http.server
os.chdir(os.getenv("NUO_ROOT", "."))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),args=['--no-sandbox'])
    context=browser.new_context()
    page=context.new_page()
    page.set_default_timeout(6000)
    page.goto('http://127.0.0.1:%d/'%server.server_port)
    page.wait_for_selector('#auth.open')
    page.wait_for_function('!!navigator.serviceWorker.controller')
    context.set_offline(True)
    page.reload()
    page.wait_for_selector('#auth.open')
    urls=page.evaluate("async ()=> (await (await caches.open((await caches.keys())[0])).keys()).map(r=>new URL(r.url).pathname)")
    assert '/' in urls and {'/evolution/app.js','/assets/panels.js','/assets/foundation.js','/assets/flow.css'}<=set(urls) and not any('/api/' in x for x in urls),urls
    print('Offline shell passed',urls)
    browser.close()
