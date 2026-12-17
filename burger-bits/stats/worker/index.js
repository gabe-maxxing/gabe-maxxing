// Fixed-size indexed PNG. Its only chunks are IHDR, PLTE, IDAT and IEND.
// The input must be generated and checked server-side, including leading zeroes.
function receipt(code) {
  if (typeof code !== 'string' || !/^[0-9]{4}$/.test(code)) throw new TypeError('Expected four digits');
  const w = 216, h = 88, stride = w / 4 + 1;
  const raw = new Uint8Array(stride * h);
  const fonts = [
    [62,99,99,99,99,99,99,99,62],
    [12,28,60,12,12,12,12,12,63],
    [62,99,3,7,14,28,56,112,127],
    [126,3,3,6,30,7,3,99,62],
    [6,14,30,54,102,102,127,6,6],
    [127,96,96,126,3,3,3,99,62],
    [30,48,96,96,126,99,99,99,62],
    [127,99,3,6,12,24,24,24,24],
    [62,99,99,99,62,99,99,99,62],
    [62,99,99,99,63,3,3,6,60]
  ];
  // Randomness only for the printing texture. Independent of the secret.
  let ink = crypto.getRandomValues(new Uint32Array(1))[0] || 94183;
  function grain(n) {
    ink ^= ink << 13; ink ^= ink >>> 17; ink ^= ink << 5;
    return (ink >>> 0) % n;
  }
  function dot(x, y, c) {
    const i = y * stride + 1 + (x >> 2), s = 6 - (x & 3) * 2;
    raw[i] = (raw[i] & ~(3 << s)) | (c << s);
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const row = Math.min(y, h-1-y);
      const square = row < 12 && ((Math.floor(x/6) + Math.floor(row/6)) & 1);
      const seam = row === 15 && x % 8 < 5;
      if (square) dot(x, y, 2);
      else if (seam || !grain(19)) dot(x, y, 1);
    }
  }
  for (let digit = 0; digit < 4; digit++) {
    const glyph = fonts[code.charCodeAt(digit)-48];
    const cx = 39 + 46 * digit + grain(5)-2, cy = 44 + grain(5)-2;
    const shear = (grain(19)-9)/100, tilt = (grain(13)-6)/100;
    const sx = 4.7 + grain(6)/10, sy = 4.8 + grain(5)/10;
    for (let y = -25; y <= 25; y++) {
      const drift = y * shear + (grain(5)-2)/5;
      for (let x = -21; x <= 21; x++) {
        const col = Math.floor((x+drift)/sx + 3.5);
        const row = Math.floor((y+x*tilt)/sy + 4.5);
        if (row < 0 || row >= 9 || col < 0 || col >= 7 || !(glyph[row] & (64 >> col))) continue;
        const speck = grain(150);
        dot(cx+x, cy+y, speck === 0 ? 1 : speck < 17 ? 2 : 3);
      }
    }
  }
  // One stored DEFLATE block, under 5 KB, wrapped in zlib with Adler-32.
  const len = raw.length;
  const z = new Uint8Array(len+11);
  z.set([120,1,1,len,len>>>8,~len,(~len)>>>8]);
  z.set(raw,7);
  let a = 1, b = 0;
  for (const byte of raw) { a = (a+byte)%65521; b = (b+a)%65521; }
  z.set([b>>>8,b,a>>>8,a],len+7);
  const png = [137,80,78,71,13,10,26,10];
  function u32(n) { png.push(n>>>24,(n>>>16)&255,(n>>>8)&255,n&255); }
  function chunk(name, data) {
    u32(data.length);
    let crc = -1;
    function write(v) {
      png.push(v); crc ^= v;
      for (let bit = 0; bit < 8; bit++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
    }
    for (let i=0; i<4; i++) write(name.charCodeAt(i));
    for (const byte of data) write(byte);
    u32(~crc);
  }
  chunk('IHDR',[0,0,0,w,0,0,0,h,2,3,0,0,0]);
  chunk('PLTE',[255,247,228, 230,209,179, 173,27,42, 55,22,25]);
  chunk('IDAT',z);
  chunk('IEND',[]);
  return 'data:image/png;base64,' + btoa(String.fromCharCode.apply(null,png));
}

// Burger Bits. All counters and limits live in D1. No cross-site cookies.
const origins = new Set(['https://corvus-burger-bits.vercel.app',
  'https://corvus-burger-bits-corvus11.vercel.app','https://gb18bits.vercel.app',
  'https://5g.corvus.gent','https://burger-stats.lithenoodle8.chatgpt.site']);
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(16)));
function sign(key, ...fields) {
  return crypto.subtle.sign('HMAC', key, enc.encode(JSON.stringify(fields))).then(hex);
}
async function stats(db,day,atlas=false) {
  const [values,picks,distribution,countries] = await db.batch([
    db.prepare('SELECT day,uniques,claims FROM totals WHERE day IN (0,?)').bind(day),
    db.prepare('SELECT code,hits AS count FROM recipes ORDER BY hits DESC,code DESC LIMIT 3'),
    ...(atlas?[db.prepare('SELECT slot,amount FROM coverage ORDER BY slot'),
      db.prepare('SELECT country,amount FROM countries ORDER BY amount DESC,country')]:[])
  ]);
  const all=values.results.find(r=>r.day===0), today=values.results.find(r=>r.day===day);
  return {unique:all?.uniques||0,total:262144,claims:all?.claims||0,
    today:today?.uniques||0,top:picks.results,...(atlas?{distribution:distribution.results,countries:countries.results}:{})};
}
// The first over-limit attempt starts the cooldown. Rejected retries cannot
// extend it. A quiet period resets the escalating penalty.
function limit(db, key, now, cap) {
  return db.prepare("INSERT INTO limits(key,hits,until,level,expiry) VALUES(?1,1,?2+60,0,?2+900) "+
    "ON CONFLICT(key) DO UPDATE SET "+
    "hits=CASE WHEN until<=?2 THEN 1 ELSE hits+1 END, "+
    "until=CASE WHEN until<=?2 THEN ?2+60 WHEN hits=?3 THEN ?2+(30 << level) ELSE until END, "+
    "level=CASE WHEN expiry<=?2 THEN 0 WHEN until>?2 AND hits=?3 THEN MIN(4,level+1) ELSE level END, "+
    "expiry=?2+900 WHERE until<=?2 OR hits<=?3 RETURNING hits,until").bind(key,now,cap);
}
async function waitTime(db,now,items) {
  const rows=await db.batch(items.map(([key,cap])=>limit(db,key,now,cap)));
  let wait=0;
  for(let i=0;i<rows.length;i++) {
    const [key,cap]=items[i];
    const row=rows[i].results[0] || await db.prepare('SELECT hits,until FROM limits WHERE key=?').bind(key).first();
    if(row?.hits>cap)wait=Math.max(wait,row.until-now);
  }
  return wait;
}
// Event identity is freshly generated for each snapshot, never tied to a visitor.
function uuid7(ms){
  const time=ms.toString(16).padStart(12,'0'), salt=random();
  return time.slice(0,8)+'-'+time.slice(8)+'-7'+salt.slice(0,3)+'-8'+salt.slice(3,6)+'-'+salt.slice(6,18);
}
async function publishProgress(env, totals, reason, now) {
  const ms=Date.now(), uuid=uuid7(ms), created_at=new Date(ms).toISOString();
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),4500);
  let status='network';
  try {
    if(!env.POSTHOG_PROJECT_KEY)throw Error('Missing configuration');
    const r=await fetch('https://eu.i.posthog.com/i/v1/analytics/events',{
      method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+env.POSTHOG_PROJECT_KEY,
        'User-Agent':'burger-bits/1.0','PostHog-Sdk-Info':'burger-bits/1.0',
        'PostHog-Request-Id':crypto.randomUUID(),'PostHog-Attempt':'1','PostHog-Request-Timestamp':created_at},
      signal:controller.signal,redirect:'manual',
      body:JSON.stringify({created_at,batch:[{uuid,event:'burger_bits_progress',
        distinct_id:crypto.randomUUID(),timestamp:new Date(now*1000).toISOString(),options:{process_person_profile:false},
        properties:{$geoip_disable:true,app:'burger-bits',reason,unique_combos:totals.unique,
          total_combos:totals.total,verified_submissions:totals.claims,new_today_utc:totals.today,
          combos_remaining:totals.total-totals.unique,progress_percent:totals.unique*100/totals.total}}]})
    });
    status=String(r.status);
    const result=await r.json().catch(()=>({}));
    const code=result?.results?.[uuid]?.result;
    if(r.ok&&code==='ok')status='ok';
    else if(['retry','drop','warning'].includes(code))status+='-'+code;
    else if(/^[a-z_]{1,36}$/.test(result?.error||''))status+='-'+result.error;
  }catch(e){
    const reason=String(e?.message||'').replace(/https?:\/\/[^ ]+/g,'host').replace(/[^a-zA-Z ]+/g,' ').replace(/\b[a-zA-Z]{18,}\b/g,'').trim().slice(0,80);
    status='network-'+(String(e?.name||'').slice(0,15))+'-'+reason;
    if(e.name==='AbortError')status='timeout';if(!env.POSTHOG_PROJECT_KEY)status='configuration'}
  finally {clearTimeout(timer)}
  // Bounded operational telemetry. No secrets, event payloads or visitor identifiers.
  await env.DB.prepare('INSERT INTO tokens(key,expiry) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET expiry=excluded.expiry')
    .bind('delivery:v1:'+status,now+86400).run();
  if(status!=='ok')console.error('Delivery status',status);
  return status==='ok';
}

// Only one baseline event per UTC day. Failures get a bounded retry window.
// Activity events have no device, IP, recipe, locale, URL or other person data.
async function baseline(env, totals, now, day, ipAvailable, geoAvailable){
  const key='baseline:'+day;
  const inserted=await env.DB.prepare('INSERT INTO tokens(key,expiry) VALUES(?,?) '+
    'ON CONFLICT(key) DO UPDATE SET expiry=excluded.expiry WHERE tokens.expiry<=? RETURNING key')
    .bind(key,now+120,now).first();
  if(!inserted)return;
  await env.DB.prepare('INSERT OR REPLACE INTO tokens(key,expiry) VALUES(?,?)')
    .bind('limiter:'+(ipAvailable?'ip':'shared')+(geoAvailable?'-geo':'-unknown'),now+86400).run();
  if(await publishProgress(env,totals,'daily_snapshot',now)){
    await env.DB.prepare('UPDATE tokens SET expiry=? WHERE key=?').bind((day+1)*86400,key).run();
  }
}
async function readJson(request) {
  const reader=request.body?.getReader();
  if(!reader)return null;
  let length=0, input='';
  const decoder=new TextDecoder();
  for(;;) {
    const {value,done}=await reader.read();
    if(done)break;
    length+=value.byteLength;
    if(length>1024){reader.cancel().catch(()=>{});return false}
    input+=decoder.decode(value,{stream:true});
  }
  try{return JSON.parse(input+decoder.decode())}catch{return null}
}
function clean(db,now){
  return db.batch(['limits','tokens'].map(table=>db.prepare('DELETE FROM '+table+
    ' WHERE key IN (SELECT key FROM '+table+' WHERE expiry<=? LIMIT 128)').bind(now)));
}
export default {
  async fetch(request,env,ctx){
    const origin=request.headers.get('Origin');
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
      'Vary':'Origin','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
    const reply=(value,status=200,extra={})=>new Response(value===null?null:JSON.stringify(value),
      {status,headers:{...headers,...extra}});
    const error=(message,status)=>reply({error:message},status);
    const slow=seconds=>reply({error:'cooldown',retryAfter:seconds},429,{'Retry-After':String(seconds)});
    if(origin&&!origins.has(origin))return error('origin',403);
    if(origin) {
      headers['Access-Control-Allow-Origin']=origin;
      headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';
      headers['Access-Control-Allow-Headers']='Content-Type';
      headers['Access-Control-Expose-Headers']='Retry-After';
      headers['Access-Control-Max-Age']='600';
    }
    const path=new URL(request.url).pathname;
    const read=path==='/api/stats'||path==='/api/atlas'||path==='/';
    if(!read&&path!=='/api/challenge'&&path!=='/api/claim')return error('missing',404);
    if(request.method==='OPTIONS')return reply(null,204);
    if(request.method!==(read?'GET':'POST'))return error('method',405);
    if(!read&&!origin)return error('origin',403);
    try {
      const now=Math.floor(Date.now()/1000), day=Math.floor(now/86400), db=env.DB;
      if(!db||!env.BURGER_SECRET)return error('unavailable',503);
      const key=await crypto.subtle.importKey('raw',enc.encode(env.BURGER_SECRET),
        {name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
      const ip=await sign(key, 'network', request.headers.get('CF-Connecting-IP') || 'shared');
      const wait=await waitTime(db,now,[[read?'r'+ip:'w'+ip,read?120:60]]);
      if(wait>0)return slow(wait);
      if(Math.random()<0.04)ctx.waitUntil(clean(db,now).catch(()=>{}));
      if(read){
        const totals=await stats(db,day,path==='/api/atlas');
        await baseline(env,totals,now,day,request.headers.has('CF-Connecting-IP'),!!(request.cf?.country||request.headers.get('CF-IPCountry'))).catch(()=>console.error('Baseline unavailable'));
        return reply(totals);
      }
      if(!/^application\/json(\s*;|$)/i.test(request.headers.get('Content-Type')||''))return error('type',415);
      if(Number(request.headers.get('Content-Length'))>1024)return error('size',413);
      const data=await readJson(request);
      if(data===false)return error('size',413);
      if(!data || typeof data.device!=='string' || !/^[a-f0-9]{32}$/.test(data.device)
        ||!Number.isInteger(data.code)||data.code<0||data.code>=262144)return error('input',400);
      const {device,code,proof,answer}=data;
      const browser=await sign(key,'browser',device);
      const pause=await waitTime(db,now,[[browser,12]]);
      if(pause>0)return slow(pause);
      const countryTag=request.cf?.country || request.headers.get('CF-IPCountry') || '';
      const country=/^[A-Z]{2}$/.test(countryTag)&&countryTag!=='XX'?countryTag:'--';
      const vote=await sign(key,'vote',browser,code,day);
      if(path==='/api/challenge'){
        if(await db.prepare('SELECT key FROM tokens WHERE key=?').bind(vote).first())return error('duplicate',409);
        const nonce=random(), digits=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0');
        const id=await sign(key,'claim',nonce,ip,browser,origin,code);
        const signature=await sign(key,'receipt',id,digits);
        await db.prepare('INSERT INTO tokens(key,expiry) VALUES(?,?)').bind(id,now+120).run();
        return reply({proof:nonce+'.'+signature,image:receipt(digits),expires:120});
      }
      if(typeof proof!=='string'|| !/^[a-f0-9]{32}\.[a-f0-9]{64}$/.test(proof)
        ||typeof answer!=='string'|| !/^\d{4}$/.test(answer))return error('input',400);
      const [nonce,signature]=proof.split('.');
      const id=await sign(key,'claim',nonce,ip,browser,origin,code);
      const consumed=await db.prepare('DELETE FROM tokens WHERE key=? AND expiry>? RETURNING key')
        .bind(id,now).first();
      if(!consumed)return error('expired',410);
      const correct=await crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),s=>parseInt(s,16)),
        enc.encode(JSON.stringify(['receipt',id,answer])));
      if(!correct)return error('wrong',403);
      const count=d=>db.prepare('INSERT INTO totals(day,uniques,claims) VALUES (?, '+
        'CASE WHEN EXISTS (SELECT 1 FROM recipes WHERE code=?) THEN 0 ELSE 1 END,1) '+
        'ON CONFLICT(day) DO UPDATE SET uniques=uniques+excluded.uniques,claims=claims+1').bind(d,code);
      const slot=(code>>15)*16+((code&32767).toString(2).split('1').length-1);
      let result;
      try{
        result=await db.batch([
          db.prepare('INSERT INTO tokens(key,expiry) VALUES(?,?)').bind(vote,(day+1)*86400),
          count(0),count(day),
          db.prepare('INSERT INTO coverage(slot,amount) SELECT ?,1 WHERE NOT EXISTS (SELECT 1 FROM recipes WHERE code=?) ON CONFLICT(slot) DO UPDATE SET amount=amount+1').bind(slot,code),
          db.prepare('INSERT INTO countries(country,amount) VALUES(?,1) ON CONFLICT(country) DO UPDATE SET amount=amount+1').bind(country),
          db.prepare('INSERT INTO recipes(code,hits,created) VALUES(?,1,?) ON CONFLICT(code) DO UPDATE SET hits=hits+1 RETURNING hits').bind(code,now)
        ]);
      }catch(e){
        if(await db.prepare('SELECT key FROM tokens WHERE key=?').bind(vote).first())return error('duplicate',409);
        throw e;
      }
      const fresh=result[5].results[0].hits===1;
      const totals=await stats(db,day,path==='/api/atlas');
      ctx.waitUntil(publishProgress(env,totals,fresh?'discovery':'repeat',now).catch(()=>console.error('Delivery status unavailable')));
      return reply({...totals,fresh});
    }catch{console.error('Burger Bits application error');return error('unavailable',503)}
  }
};
