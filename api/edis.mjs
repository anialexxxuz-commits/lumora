// Opt-in Vercel adapter. Never accept arbitrary provider URLs, models or client API keys.
const project = 'https://yjrzzknvacjgakevlpcv.supabase.co';
const limited = new Map();
const prompts = {
  caption: 'Write an engaging, concise social caption in the language of the input. Do not invent facts.',
  reply: 'Suggest a brief considerate reply in the same language as this message. Output only the proposed reply.',
  translate: 'Translate the supplied user text faithfully, returning only the translation.'
};
export default async function handler(req, res) {
  res.setHeader('Cache-Control','private, no-store');
  const reject = (status, error) => res.status(status).json({error});
  const apiKey = process.env.NUO_OPENAI_KEY;
  const enabled = process.env.NUO_AI_ENABLED === '1' && !!apiKey;
  if(req.method === 'GET')return res.status(200).json({enabled});
  if(req.method !== 'POST')return reject(405,'method');
  if(!enabled)return reject(503,'disabled');
  if(!/^Bearer [\w.-]+$/.test(req.headers.authorization || ''))return reject(401,'login');
  if(!req.headers['content-type']?.startsWith('application/json'))return reject(415,'json');
  const {kind, text, audio, target} = req.body || {};
  if(!['image','speech','translate','caption','reply'].includes(kind))return reject(400,'mode');
  if(kind==='speech'){
    if(typeof audio!=='string'||!audio.length||audio.length>3000000)return reject(413,'audio');
  }else if(typeof text!=='string'||!text.trim()||text.length>2000)return reject(400,'text');
  const lang={en:'English',ru:'Russian',uz:'Uzbek'}[target];
  if(kind==='translate'&&!['en','ru','uz'].includes(target))return reject(400,'language');
  const token=req.headers.authorization;
  // Use the public project key already embedded in the client, never a service role.
  const anon=req.headers['x-nuo-anon'];
  if(!anon || typeof anon!=='string'||anon.length>700)return reject(401,'login');
  try {
    const check=await fetch(project+'/rest/v1/rpc/nuo_evolution',{
      method:'POST',headers:{apikey:anon,authorization:token,'Content-Type':'application/json'},
      body:JSON.stringify({op:'state',args:{}}),signal:AbortSignal.timeout(8000)});
    if(!check.ok || (await check.json()).owner!==true)return reject(403,'owner');
    const now=Date.now();
    if((limited.get('owner')||0)>now)return reject(429,'wait');
    limited.set('owner',now+5000);
    let path='responses',body;
    if(kind==='speech'){
      const bytes=Buffer.from(audio,'base64');
      if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')return reject(400,'wav');
      path='audio/transcriptions';
      body=new FormData();
      body.append('model','whisper-1');
      body.append('file',new Blob([bytes],{type:'audio/wav'}),'clip.wav');
      body.append('response_format','verbose_json');
    }else if(kind==='image'){
      path='images/generations';
      body=JSON.stringify({model:'gpt-image-1-mini',prompt:text,n:1,size:'1024x1024',quality:'low'});
    }else{
      body=JSON.stringify({model:'gpt-4.1-mini',store:false,max_output_tokens:600,
        instructions:prompts[kind]+(kind==='translate'?' Target language: '+lang:''),input:text});
    }
    const response=await fetch('https://api.openai.com/v1/'+path,{
      method:'POST',headers:{authorization:'Bearer '+apiKey,...(typeof body==='string'?{'Content-Type':'application/json'}:{})},
      body,signal:AbortSignal.timeout(55000)});
    if(!response.ok)return reject(502,'provider');
    const data=await response.json();
    if(kind==='image'&&data.data?.[0]?.b64_json)return res.status(200).json({image:data.data[0].b64_json});
    if(kind==='speech'&&data.segments?.length){
      return res.status(200).json({cues:data.segments.slice(0,100).map(({start,end,text})=>[start,end,text.slice(0,220)])});
    }
    const output=data.output?.flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n');
    if(!output)return reject(502,'empty');
    return res.status(200).json({text:output});
  }catch{return reject(502,'unavailable')}
}
