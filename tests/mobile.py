"""Local-only mobile smoke test. Requires Python Playwright and Chromium."""
from playwright.sync_api import sync_playwright
import json, time, base64, pathlib, os, datetime as dt, shutil, sys
import threading, http.server
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
root=os.environ.get('NUO_ROOT','.')
os.chdir(root)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
URL='http://127.0.0.1:%d/' % server.server_port
me,other,post,story,conv,msg,reel=[f'10000000-0000-4000-a000-{i:012}' for i in range(7)]
now=dt.datetime.now(dt.timezone.utc).isoformat()
user=dict(id=me,email='test@example.invalid',factors=[])
def token(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().strip('=')
session=dict(user=user,expires_at=int(time.time())+3600,refresh_token='test',access_token='.'.join([token({}),token(dict(aal='aal1',sub=me)),token({})]))
state=dict(balance=30,requested=False,online=[other],owner=True,moderator=True,config=dict(labs=True),visits=3,trend=[0]*29+[3])
fixtures=dict(profiles=[dict(id=i,name=n,handle=k,hue=211,extra={}) for i,n,k in [(me,'Алекс','alex'),(other,'Айша','aisha')]],
 posts=[dict(id=post,author=other,kind='post',text='Вечер в Ташкенте #фото',publish_at=now,media=[],extra={}),dict(id=reel,author=other,kind='reel',text='Тест',publish_at=now,media=[],extra={})],
 auras=[dict(id=story,author=other,data=dict(t='Салют',mood='Мысли',poll=dict(y=1,n=0)),created_at=now)],
 conversation_members=[dict(conv_id=conv,user_id=i) for i in [me,other]], conversations=[dict(id=conv,is_group=False)],
 messages=[dict(id=msg,conv_id=conv,sender=other,body=dict(t='Добрый день!'),created_at=now)],admin_users=[dict(id=me,handle='alex',name='Алекс')],admin_stats=dict(users=2))
calls=[]
def route(r):
    req=r.request
    if req.url.startswith(URL): return r.continue_()
    if '.supabase.co/' not in req.url: return r.abort()
    key=req.url.split('?')[0].split('/')[-1]
    data=fixtures.get(key,[]) if req.method=='GET' or key.startswith('admin_') else []
    payload=req.post_data_json if 'application/json' in req.headers.get('content-type','') and req.post_data_buffer else {}
    if req.method!='GET':calls.append((key,payload))
    if key=='nuo_evolution':
        data={'state':state,'panel':dict(server=now),'story':dict(y=2,n=0,voted='y'),'claim':True}.get(payload.get('op'),[])
    if key=='nuo_foundation':
        op=payload['op']
        if op=='later':state['queue']=[dict(id=msg,due=payload['x']['due'],note=payload['x']['text'],failed=False)]
        if op=='cancel':state['queue']=[]
        if op=='register':state['keys']={me:payload['x']['pub']}
        if op in ['register','keys']:data=state.get('keys',{})
        if op=='queue':data=state.get('queue',[])
    if key=='user':data=user
    if key=='posts' and req.method=='POST':data={'id':post}
    r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'})
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(viewport=dict(width=int(os.environ.get('WIDTH',390)),height=844),is_mobile=True,has_touch=True,service_workers='block')
 page.set_default_timeout(3000)
 errors=[]
 page.on('pageerror',lambda e:(print(e.stack),errors.append(e)))
 page.on('console',lambda m:print(m.text[:170]) if m.type=='warning' and '[Nuo]' in m.text else None)
 page.route('**/*',route)
 page.route_web_socket('**/*',lambda ws:None)
 page.goto(URL)
 page.wait_for_selector('#auth.open')
 page.evaluate('([id,s])=>{localStorage.setItem("sb-yjrzzknvacjgakevlpcv-auth-token",JSON.stringify(s));localStorage.setItem("lumora.local."+id,JSON.stringify({onb:true}))}',[me,session])
 page.reload()
 def click(sel):
    if page.locator('#sh.open').count() and page.locator('#sh.open '+sel).count():sel='#sh.open '+sel
    page.locator(sel).first.click()
 def ev(x):
    click('[data-ev="'+x+'"]:visible')
 def a(x):
    if x=='close':return page.locator('#sh .bk').click(position={'x':6,'y':10})
    click('[data-a="'+x+'"]:visible')
 def snap(name):
    page.wait_for_timeout(320)
    if os.getenv('SNAP'):page.screenshot(path='/tmp/'+name+'.png')
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 try:
    page.wait_for_selector('#view article')
    snap('home')
    def flow(x):
        click('[data-f3="'+x+'"]:visible')
        page.wait_for_selector('#f3-root .f3')
    def pick(t):page.locator('#f3-root button').filter(has_text=t).first.click()
    flow('home');snap('flow')
    for label in ['Пульс','Новые авторы','Рядом','Миры','Мой стиль','Воспоминания','Аналитика автора','Мой бизнес','Цифровые материалы','Мини-приложения']:
        pick(label)
        page.wait_for_selector('#f3-root header b:text-is("'+label+'")')
        if label=='Мини-приложения':
            page.fill('#f3-root input[placeholder*="сумма"]','60000')
            assert '30' in page.locator('#f3-root section').inner_text()
        if label=='Цифровые материалы':
            pick('Создать')
            page.fill('#f3-root input[placeholder]','Тест')
            page.fill('#f3-root textarea','Пример')
            pick('Опубликовать')
            page.wait_for_timeout(150)
            assert any(k=='nuo_foundation' and v['op']=='publish' for k,v in calls)
        assert page.evaluate("document.querySelector('#f3-root').scrollWidth<=document.querySelector('#f3-root').clientWidth+1"),label
        click('#f3-root [aria-label="Назад"]')
    pick('Моя лента');pick('Драйв');pick('Смотреть ленту')
    assert 'Драйв' in page.locator('.f3-bar').inner_text()
    page.reload();page.wait_for_selector('#view article')
    assert 'Драйв' in page.locator('.f3-bar').inner_text()
    a('more');a('why');pick('Больше похожего')
    a('super');assert page.locator('#view article.post [data-a=like]>span').first.text_content().strip()=='0'
    ev('hub');snap('hub')
    for x in ['studio','passport','wallet','caps','digest','history','market','jobs','events','nearby','games','music','rooms','assistant']:
        ev(x);page.wait_for_selector('#ev-head [data-ev="hub"]')
        if x=='passport':page.wait_for_selector('#ev-qr svg')
        if x=='games':click('.ev-game button')
        if x=='assistant':
            page.fill('#ev-prompt','Путешествия по Узбекистану');ev('caption')
            assert page.input_value('#ev-output')
        click('#ev-head [data-ev=hub]')
    ev('panel');page.wait_for_selector('#ev-list summary');snap('admin');a('close')
    a('more');ev('report');page.fill('#ev-reason','Тест');ev('submitReport')
    page.wait_for_selector('#sh.open',state='hidden')
    assert any(k=='reports' and v['post_id']==post for k,v in calls)
    a('compose');page.fill('#ct','Я люблю путешествовать');ev('captionHere')
    assert '#' in page.input_value('#ct');a('savedraft')
    click('#nav [data-n=profile]');snap('profile')
    a('editp');page.wait_for_selector('#ev-status');a('close')
    click('#top [data-v=settings]');ev('security');page.wait_for_selector('#ev-newpin');a('close')
    click('#nav [data-n=chats]');a('openchat');flow('tools');snap('tools')
    page.fill('#f3-root textarea','Увидимся завтра')
    page.fill('#f3-root input[type=datetime-local]',(dt.datetime.now()+dt.timedelta(days=1)).strftime('%Y-%m-%dT%H:%M'))
    pick('Запланировать');pick('Отменить');pick('Океан')
    page.wait_for_selector('.chat[data-skin="2"]')
    pick('Секретный чат');pick('Активировать')
    page.wait_for_selector('#f3-root code')
    click('#f3-root [aria-label="Закрыть"]')
    assert any(k=='nuo_foundation' and v['op']=='cancel' for k,v in calls)
    a('msg');ev('pinmsg')
    page.wait_for_selector('#ev-pin');a('chmore');a('circle');page.wait_for_selector('#rprev');a('close')
    click('#view [data-v=chats]');click('#nav [data-n=reels]');flow('reel');pick('1.5×');pick('Скрыть элементы');click('.f3-restore')
    a('reeloptions');a('remix')
    page.wait_for_selector('#rf',state='attached')
    if os.getenv('NUO_VIDEO'):
        page.set_input_files('#rf',os.environ['NUO_VIDEO'])
        page.wait_for_function("document.querySelector('#sh video')?.duration>0")
        page.set_input_files('#f3-cues',dict(name='test.srt',mimeType='text/plain',buffer=b'1\n00:00:00,000 --> 00:00:01,000\nSalom'))
        page.select_option('#f3-rate','1.5')
        assert page.evaluate("document.querySelector('#sh video').playbackRate===1.5")
        page.select_option('#f3-rate','1')
        ev('encode')
        page.wait_for_function("document.querySelector('[data-ev=encode]').textContent.includes('Готово')",timeout=8500)
    a('close')
    click('#nav [data-n=feed]');a('aura');page.wait_for_selector('#av .apl');a('aclose')
    assert not page.locator('aside[role=status]').count()
    assert not errors, errors
    print('PASS mobile')
 except Exception:
    print(page.locator('body').inner_text()[:750]);snap('failed');raise
 finally:b.close()
