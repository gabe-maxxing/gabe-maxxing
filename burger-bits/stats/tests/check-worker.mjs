// Run with Node 24. This file only exercises the local Worker source and an
// in-memory database. It has no production credentials or network access.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const relative = fileURLToPath(new URL('../', import.meta.url));
const root = relative;
const source = readFileSync(resolve(root, 'worker/index.js'), 'utf8');
const schema = readdirSync(resolve(root, 'drizzle')).filter(name => name.endsWith('.sql')).sort()
  .map(name => readFileSync(resolve(root, 'drizzle', name), 'utf8')).join('\n');
const origin = 'https://corvus-burger-bits.vercel.app';
const deviceA = 'a'.repeat(32), deviceB = 'b'.repeat(32);
const first = {device: deviceA, code: 0xBEEF, lang: 'en'};
const second = {...first, device: deviceB};
const ip1 = '203.0.113.8', ip2 = '198.51.100.15';

function createD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const changes = db.prepare('SELECT total_changes() AS n');
  function prepare(sql, params = []) {
    const execute = () => {
      const before = changes.get().n;
      const rows = db.prepare(sql).all(...params);
      return {success:true, results:rows.map(r => ({...r})), meta:{changes:changes.get().n - before}};
    };
    return {
      bind(...next) { return prepare(sql, next) },
      async first(column) {
        const [row] = execute().results;
        if (!row) return null;
        return column === undefined ? row : row[column];
      },
      async run() { return execute() },
      async all() { return execute() },
      execute
    };
  }
  return {
    prepare,
    async batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(s => s.execute());
        db.exec('COMMIT');
        return results;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close() { db.close() }
  };
}

// Only the test module loaded in memory receives the receipt double. The
// on-disk implementation and its real challenge/claim routes are untouched.
const pattern = /function\s+receipt\s*\(\s*code\s*\)\s*\{/;
assert.match(source, pattern, 'Worker must expose the expected receipt renderer');
const fixture = `
let clock = globalThis.Date.UTC(2026, 11, 17, 12, 0, 0);
class Date extends globalThis.Date {
  constructor(...a) { if (a.length) super(...a); else super(clock) }
  static now() { return clock }
}
export function tick(ms) { clock += ms }
let captured;
export function answer() { const value = captured; captured = undefined; return value }
export const capturedEvents=[];
const fetch = async (target,params) => {
  if(target!=='https://eu.i.posthog.com/i/v1/analytics/events')throw Error('Unexpected analytics host');
  const event=JSON.parse(params.body).batch[0];capturedEvents.push(event);
  return new Response(JSON.stringify({results:{[event.uuid]:{result:'ok'}}}));
};
const caches = {default:{async match(){ return undefined },async put(){}}};
` + source.replace(pattern, `function receipt(code) {
  captured=String(code);
  return 'data:image/png;base64,VEVTVA==';
}
function unusedRenderer(code) {`) + '\n//# sourceURL=worker-under-test.mjs';
const {default:worker, tick, answer, capturedEvents} = await import('data:text/javascript;base64,'+Buffer.from(fixture).toString('base64'));

function setup(t) {
  const DB = createD1();
  t.after(() => DB.close());
  const env = {DB, POSTHOG_PROJECT_KEY:'fixture', BURGER_SECRET:'local-fixture-'.repeat(4)};
  const pending = [];
  const ctx = { waitUntil(task) { pending.push(task) } };
  async function send(path, data, opts = {}) {
    const body = data === undefined ? undefined : JSON.stringify(data);
    const headers = {
      'origin':opts.origin ?? origin, 'cf-connecting-ip':opts.ip ?? ip1,
      'user-agent':'Burger Bits local integration tests', 'accept':'application/json'
    };
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = String(Buffer.byteLength(body));
    }
    const req = new Request('https://worker.invalid/api/' + path,
      {method:body === undefined ? 'GET' : 'POST', headers, body});
    const response = await worker.fetch(req, env, ctx);
    await Promise.all(pending.splice(0));
    const text = await response.text();
    let result;
    try { result = JSON.parse(text) } catch { result = text }
    return {status:response.status, data:result, headers:response.headers};
  }
  async function challenge(payload=first, opts={}) {
    answer();
    const res = await send('challenge', payload, opts);
    assert.equal(res.status,200, 'Challenge status '+res.status+' '+JSON.stringify(res.data?.error));
    assert.ok(res.data.proof && res.data.image);
    const code = answer();
    assert.ok(code, 'No receipt double called');
    tick(3500);
    return {...payload,proof:res.data.proof,answer:code};
  }
  async function stats(unique, claims) {
    const res = await send('stats');
    assert.equal(res.status,200);
    assert.equal(res.data.unique,unique);
    assert.equal(res.data.claims,claims);
    assert.equal(res.data.total,262144);
    assert.ok(Array.isArray(res.data.top));
    assert.equal(typeof res.data.today,'number');
    return res.data;
  }
  return {DB,send,challenge,stats};
}

test('D1 mock supports changes, query results and atomic rollback', async t=>{
  const {DB} = setup(t);
  const insert = DB.prepare('INSERT INTO tokens(key,expiry) VALUES(?,?)').bind('local', 1);
  await assert.rejects(DB.batch([insert, insert]));
  const count = DB.prepare('SELECT count(*) AS n FROM tokens');
  assert.equal(await count.first('n'),0);
  const result = await DB.batch([insert,count]);
  assert.equal(result[0].meta.changes,1);
  assert.deepEqual(result[1].results,[{n:1}]);
  assert.equal(result[1].meta.changes,0);
});
test('a valid proof can be redeemed only once', async t=>{
  const {stats,challenge,send} = setup(t);
  await stats(0,0);
  const claim = await challenge();
  const accepted = await send('claim',claim);
  assert.equal(accepted.status,200,JSON.stringify(accepted.data));
  const replay = await send('claim',claim);
  assert.ok(replay.status>=400 && replay.status<500,'Repeated proof must fail with 4xx');
  await stats(1,1);
});
test('two devices, one recipe, two submissions and one unique combination', async t=>{
  const {stats,challenge,send} = setup(t);
  for (const payload of [first,second]) {
    const accepted=await send('claim',await challenge(payload));
    assert.equal(accepted.status,200,JSON.stringify(accepted.data));
  }
  const s = await stats(1,2);
  assert.deepEqual(s.top[0],{code:0xBEEF,count:2});
});
test('changed recipe or device cannot use the original proof', async t=>{
  const {stats,challenge,send} = setup(t);
  for(const changed of [{code:0xC0DE},{device:deviceB}]){
    const res=await send('claim',{...await challenge(),...changed});
    assert.ok(res.status>=400 && res.status<500,'Changed proof must fail with 4xx');
  }
  await stats(0,0);
});
test('out-of-range IDs, invalid payload size and untrusted origin are rejected', async t=>{
  const {send,stats} = setup(t);
  for(const code of [-1, 262144,1.5,'1']){
    const res=await send('challenge',{...first,code});
    assert.equal(res.status,400);
  }
  const oversized = await send('challenge',{...first,extra:'a'.repeat(8192)});
  assert.equal(oversized.status,413);
  for(const path of ['challenge','claim']) {
    const denied=await send(path,first,{origin:'https://unrelated.invalid'});
    assert.equal(denied.status,403);
    assert.notEqual(denied.headers.get('access-control-allow-origin'),'https://unrelated.invalid');
  }
  await stats(0,0);
});
test('browser challenge limit follows the device, with Retry-After', async t=>{
  const {send} = setup(t);
  for(let i=0;i<12;i++){
    const res=await send('challenge',first);
    assert.equal(res.status,200,'Expected challenge '+(i+1)+' to be accepted');
    tick(1000);
  }
  const limited=await send('challenge',first,{ip:ip2});
  assert.equal(limited.status,429);
  const wait=Number(limited.headers.get('retry-after'));
  assert.ok(Number.isInteger(wait) && wait>0, 'Missing cooldown in seconds');
  const other=await send('challenge',second,{ip:ip2});
  assert.equal(other.status,200);
  tick(wait*1000+1000);
  assert.equal((await send('challenge',first,{ip:ip2})).status,200);
});

test('duplicate submissions, expired receipts and wrong answers never increase totals', async t=>{
  const {send,stats,challenge}=setup(t);
  const a=await challenge();
  const b=await challenge();
  assert.equal((await send('claim',a)).status,200);
  assert.equal((await send('claim',b)).status,409);
  assert.equal((await send('challenge',first)).status,409);
  const c=await challenge(second);
  assert.equal((await send('claim',{...c,answer:c.answer==='0000'?'0001':'0000'})).status,403);
  assert.equal((await send('claim',c)).status,410);
  const d=await challenge(second);
  tick(121000);
  assert.equal((await send('claim',d)).status,410);
  const s=await stats(1,1);
  assert.equal(s.today,1);
  tick(86400000);
  assert.equal((await send('claim',await challenge())).status,200);
  assert.equal((await stats(1,2)).today,0);
});
test('IP cooldown is independent of browser, doubles on a second burst and resets after 15 min',async t=>{
  const {send}=setup(t);
  for(const wait of [30,60,30]){
    for(let i=0;i<60;i++)assert.equal((await send('challenge',{...first,device:i.toString(16).padStart(32,'0')})).status,200);
    const res=await send('challenge',first);
    assert.equal(res.status,429);
    assert.equal(res.data.retryAfter,wait);
    assert.equal((await send('challenge',first,{ip:ip2})).status,200);
    tick(wait===60?901000:31000);
  }
});
test('proof expires when public IP changes, invalid IDs rejected, both endpoints on range allowed',async t=>{
  const {send,challenge,stats}=setup(t);
  const a=await challenge();
  assert.equal((await send('claim',a,{ip:ip2})).status,410);
  for(const code of [0,262143]){
    const ok=await send('claim',await challenge({...first,code}));
    assert.equal(ok.data.fresh,true);
  }
  await stats(2,2);
});

test('daily snapshot once, then anonymous totals on verified submissions only',async t=>{
  const {stats,challenge,send}=setup(t);
  capturedEvents.length=0;
  await stats(0,0);
  await stats(0,0);
  const a=await challenge();
  assert.equal(capturedEvents.length,1);
  assert.equal(capturedEvents[0].properties.reason,'daily_snapshot');
  assert.equal(capturedEvents[0].properties.combos_remaining,262144);
  assert.equal((await send('claim',a)).status,200);
  assert.equal((await send('claim',a)).status,410);
  assert.equal(capturedEvents.length,2);
  const event=capturedEvents[1];
  assert.equal(event.event,'burger_bits_progress');
  assert.equal(event.properties.reason,'discovery');
  assert.equal('recipe' in event.properties,false);assert.equal(event.properties.unique_combos,1);
  assert.equal(event.properties.combos_remaining,262143);
  assert.equal(event.properties.progress_percent,100/262144);
  assert.equal(event.options.process_person_profile,false);
  for(const val of [first.device,ip1,a.proof]){
    assert.equal(JSON.stringify(event).includes(val),false);
  }
  assert.notEqual(event.distinct_id,capturedEvents[0].distinct_id);
});
test('atlas groups combinations by base and number of toppings while countries count votes',async t=>{
  const {send,challenge}=setup(t);
  for(const payload of [{...first,code:262143},{...second,code:262143},{...first,code:0}])
    assert.equal((await send('claim',await challenge(payload))).status,200);
  const a=await send('atlas');
  assert.equal(a.data.unique,2);
  assert.deepEqual(a.data.distribution,[{slot:0,amount:1},{slot:127,amount:1}]);
  assert.deepEqual(a.data.countries,[{country:'--',amount:3}]);
});
