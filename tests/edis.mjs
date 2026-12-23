// No requests leave this process. These tests do not contact a model or incur charges.
import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/edis.mjs';
function result(){
 return {setHeader(){},status(n){this.code=n;return this},json(body){return [this.code,body]}}
}
const req={method:'POST',headers:{authorization:'Bearer sample','content-type':'application/json','x-nuo-anon':'demo'},body:{kind:'caption',text:'draft'}};
test('Cloud adapter stays off until explicitly enabled and checks the owner',async()=>{
 delete process.env.NUO_AI_ENABLED;
 let calls=0,owner=false;
 globalThis.fetch=async (url,init)=>{
   if(url.startsWith('https://yjrzzknvacjgakevlpcv.supabase.co/'))return Response.json({owner});
   assert.equal(url,'https://api.openai.com/v1/responses');
   assert.equal(JSON.parse(init.body).input,'draft');
   calls++;return Response.json({output:[{content:[{type:'output_text',text:'caption'}]}]})
 };
 assert.deepEqual(await handler({method:'GET'},result()),[200,{enabled:false}]);
 assert.equal((await handler(req,result()))[0],503);
 process.env.NUO_AI_ENABLED='1';process.env.NUO_OPENAI_KEY='mock';
 assert.equal((await handler({...req,headers:{}},result()))[0],401);
 assert.equal((await handler(req,result()))[0],403);
 assert.equal(calls,0);owner=true;
 assert.equal((await handler({...req,body:{kind:'speech',audio:'A'.repeat(3000001)}},result()))[0],413);
 assert.deepEqual(await handler(req,result()),[200,{text:'caption'}]);
 assert.equal((await handler(req,result()))[0],429);
 assert.equal(calls,1);
});
