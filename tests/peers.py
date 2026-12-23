"""Two isolated clients, real WebRTC and box messaging, in-memory signaling only."""
from playwright.sync_api import sync_playwright
import os, pathlib, shutil, threading, http.server
from typing import Any
class Local(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Local)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%d/' % server.server_port
users=['10000000-0000-4000-a000-00000000000%d'%i for i in range(2)]
keys:dict[str,str]={}
rooms:dict[str,list[str]]={}
messages:list[dict[str,Any]]=[]
def rpc(uid,op,x):
 if op=='register':keys[uid]=x['pub']
 assert op in ('register','keys')
 return keys
def push(box):
 assert 'PRIVATE_NOTE' not in str(box)
 messages.append(box)
def join(k):
 rooms[k]=[]
def leave(k):rooms.pop(k,None)
def send(payload):
 for k,q in rooms.items():
  if k!=payload['from']:q.append(payload)
def receive(k):
 if k not in rooms:return [[],[]]
 q=rooms[k][:]
 rooms[k].clear()
 return [list(rooms),q]
hook="""async ([uid,other])=>{
 window.app={uid,findP:()=>null,EV:{promoted:()=>false},S:{me:{name:'Test'},posts:[],reels:[],blocked:[],users:{},following:[],chats:{[other]:[]}},
 V:{v:'chat',chat:other},U:()=>({name:'Peer'}),toast:console.log,
 openSh(html){window.f.cleanup();document.body.innerHTML=html},
 closeSh(){window.f.cleanup();document.body.innerHTML=''},
 convFor:async()=> '00000000-0000-4000-a000-000000000000',
 pushMsg(body){app.S.chats[other].push({...body,f:'me',id:'local'});push(body)},
 nuoWarmTurn:async()=>[], db:{
 rpc:async(name,{op,x})=>({data:await rpc(uid,op,x)}),
 channel(room,config){
  const k=config.config.presence.key
  let p={},events={},timer
  return {on(kind,opts,cb){events[kind]=cb;return this},
    subscribe(cb){cb('SUBSCRIBED')},presenceState(){return p},send({payload}){return send(payload)},
    async track(){await join(k);timer=setInterval(async()=>{
     let [ids,q]=await receive(k)
     const newp=Object.fromEntries(ids.map(id=>[id,[{}]]))
     if(JSON.stringify(p)!==JSON.stringify(newp)){p=newp;events.presence()}
     for(const payload of q)events.broadcast({payload})
    },110)},close(){clearInterval(timer);return leave(k)}}
 },removeChannel(c){return c.close()}
 }}
 window.f=window.createFoundation(app)
 window.peer=other
 const Original=window.RTCPeerConnection
 window.RTCPeerConnection=class extends Original{constructor(){super({iceServers:[]});window.pc=this}}
 const media=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
 navigator.mediaDevices.getUserMedia=async o=>(window.stream=await media(o))
 await f.show('secret')
}"""
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
  args=['--no-sandbox','--allow-loopback-in-peer-connection','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 pages=[]
 errors=[]
 try:
  for i in range(2):
   p=browser.new_page(service_workers='block')
   p.on('pageerror',lambda e:errors.append(str(e)))
   for name,call in [('rpc',rpc),('push',push),('join',join),('leave',leave),('send',send),('receive',receive)]:
    p.expose_function(name,call)
   p.set_default_timeout(8000)
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
   p.route(url+"tests/empty",lambda r:r.fulfill(status=200,content_type="text/html",body="<html><body></body></html>"))
   p.goto(url+'tests/empty',wait_until='load')
   p.add_script_tag(url=url+'assets/foundation.js')
   p.evaluate(hook,[users[i],users[1-i]])
   p.get_by_text('Активировать на этом телефоне').click()
   p.wait_for_selector('code')
   pages.append(p)
  a,b=pages
  a.get_by_text('Проверить ключи').click()
  for p in pages:p.get_by_text('Коды совпадают').click()
  assert a.locator('code').all_text_contents()==b.locator('code').all_text_contents()[::-1]
  a.fill('textarea','PRIVATE_NOTE')
  a.get_by_text('Зашифровать и отправить').click()
  a.get_by_text('PRIVATE_NOTE').wait_for()
  assert len(messages)==1
  b.evaluate("m=>app.S.chats[peer].push({...m,f:peer,id:'received'})",messages[0])
  b.get_by_text('PRIVATE_NOTE').wait_for()
  assert not a.evaluate("JSON.stringify(localStorage).includes('PRIVATE_NOTE')")
  print('PASS two clients · encrypted text')
  for p in pages:
   p.evaluate("f.show('room','video')")
   p.wait_for_function("!!window.stream")
  for p in pages:
   p.wait_for_function("window.pc?.signalingState==='stable' && pc.remoteDescription && document.querySelector('video[controls]')?.srcObject?.getVideoTracks().length",timeout=12000)
  print('PASS WebRTC signaling and negotiation')
  a.wait_for_timeout(2200)
  if not any(p.evaluate("pc.localDescription.sdp.includes('a=candidate:')") for p in pages) and os.getenv('NUO_NO_ICE')=='1':
   print('SKIP video frames · no ICE candidates on this host')
  else:
   for p in pages:
    p.wait_for_function("document.querySelector('video[controls]')?.videoWidth>0",timeout=12000)
   print('PASS two-way video frames')
  for p in pages:
   p.get_by_text('Покинуть комнату').click()
   assert p.evaluate("window.stream.getTracks().every(t=>t.readyState==='ended')")
  print('PASS two clients · camera and microphone cleanup')
  assert not errors,errors
 except Exception:
  print(errors)
  for p in pages:
   print(p.locator('body').inner_text()[:180])
   print(p.evaluate('''async()=>[window.pc?.connectionState,window.pc?.iceConnectionState,window.pc?.iceGatheringState,window.pc?.localDescription?.sdp?.includes('a=candidate:'),window.pc?.remoteDescription?.sdp?.includes('a=candidate:'),
    [...document.querySelectorAll('video')].map(v=>[v.videoWidth,v.paused,v.readyState]),
    window.pc&&[...(await pc.getStats()).values()].filter(r=>['candidate-pair','inbound-rtp','local-candidate','remote-candidate'].includes(r.type)).map(r=>[r.kind||r.type,r.state,r.bytesReceived,r.framesDecoded])]'''))
  raise
 finally:browser.close();server.shutdown()
