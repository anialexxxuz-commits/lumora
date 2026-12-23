import test from 'node:test'
import assert from 'node:assert/strict'
import {rank,score,parseCaptions,language,tags,learn,watch,fresh,type Post} from '../src/rank.ts'
const now=Date.now()
function post(id:string,u=id,text=''):Post{return {id,u,text,time:now,likes:0,comments:[],reposts:0}}
function context(){return {taste:fresh(),lang:'ru',follows:new Set<string>(),matched:()=>undefined,promo:()=>false}}
test('rank is deterministic, diverse and does not change the source',()=>{
 const c=context(),a=[post('b','first'),post('a','first'),post('d','third'),post('c','second')]
 const order=rank(a,c,now).map(p=>p.id)
 assert.deepEqual(order,['a','c','d','b'])
 assert.deepEqual(rank(a,c,now).map(p=>p.id),order)
 assert.equal(a[0].id,'b')
})
test('a full replay teaches more than a rapid skip, without pushing the same reel again',()=>{
 const c=context(),watched=post('a','u','#tech'),skipped=post('b','v','#games')
 watch(c.taste,watched,18000,1,1,now);watch(c.taste,skipped,600,.03,0,now)
 assert.deepEqual(rank([watched,post('c','v','#games'),post('d','u','#tech')],c,now).map(p=>p.id),['d','c','a'])
 assert.equal(c.taste.seen.a.loops,1);assert.equal(c.taste.seen.b.skips,1)
})
test('opt-out, self views, fleeting scrolls and explicit negatives',()=>{
 const c=context(),a=post('a','m')
 watch(c.taste,post('x','me'),9000,1,0);watch(c.taste,a,50,0,0)
 assert.deepEqual(c.taste,fresh())
 learn(c.taste,a,-6,now)
 assert.equal(rank([a,post('b')],c,now)[0].id,'b')
 c.taste.off=true;const before=JSON.stringify(c.taste)
 watch(c.taste,a,10000,1,1);learn(c.taste,a,8)
 assert.equal(JSON.stringify(c.taste),before)
 assert.equal(score(a,c,now).points,score(post('b'),c,now).points)
})
test('mood, language, tags and promotion transparency',()=>{
 const c=context(),p={...post('a','x','Mening Toshkentim #Қиш #ҚИШ'),aura:'Драйв'}
 c.taste.mood='Драйв';c.promo=()=>true
 assert.equal(language(p.text),'uz');assert.equal(language('Видео дня'),'ru')
 assert.equal(language("O‘zbekiston"),'uz');assert.deepEqual(tags(p),['#қиш'])
 assert.ok(score(p,c,now).reasons.some(v=>v.includes('Продвижение')))
 assert.ok(score(p,c,now).reasons.some(v=>v.includes('настроением')))
})
test('SRT and WebVTT cues preserve timing, drop markup and invalid intervals',()=>{
 assert.deepEqual(parseCaptions('WEBVTT\n\n00:01.100 --> 00:02.200 line:80%\n<b>Тест</b>\n\n2\n00:00:02,200 --> 00:00:04,700\nSalom\n\n00:12 --> 00:11\nInvalid'),[[1.1,2.2,'Тест'],[2.2,4.7,'Salom']])
 assert.equal(parseCaptions('00:00 --> 00:01\nA\n\n'.repeat(110)).length,100)
})
