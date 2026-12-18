'use strict';
const assert=require('node:assert/strict');
const {PGlite}=require('../.build/pgtest/node_modules/@electric-sql/pglite');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const R=require('../Web/rules.js');
const sql=readFileSync(join(__dirname,'../Server/ranking.sql'),'utf8');
const id=i=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
async function start() {
  const db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select current_setting('test.player')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('app_metadata',jsonb_build_object('provider',current_setting('test.provider')))$$;
    insert into auth.users(id) values ${Array.from({length:40},(_,i)=>`('${id(i+1)}')`).join(',')};`);
  await db.exec(sql);
  await db.exec(sql);
  async function user(i) {
    await db.exec(`set role authenticated; set test.player='${id(i)}'; set test.provider='kakao';`);
  }
  async function rpc(action,p={}) {
    const names={submit:['p_name','p_xp','p_members','p_amp','p_equipped','p_shows','p_scores'],board:['p_sort'],leave:[]}[action];
    const params=names.map((_,i)=>'$'+(i+1)).join(',');
    return (await db.query(`select public.rb_${action}(${params}) as result`,names.map(k=>p[k]))).rows[0].result;
  }
  return {db,user,rpc};
}
module.exports=start;
async function test(){
  const {db,user,rpc}=await start();
  const board=(p_sort='fans')=>rpc('board',{p_sort});
  const fields={p_name:'인디12',p_xp:24000,p_members:6,p_amp:3,p_equipped:[-1,3,7,1,0,2],
    p_shows:[10,10,10,10,1],p_scores:Array(12).fill(92)};
  const submit=(p={})=>rpc('submit',{...fields,...p});
  try {
    await db.exec('set role anon');
    await assert.rejects(board(),/permission denied/);
    await user(1);
    await assert.rejects(db.query('select * from rb_private.bands'),/permission denied/);
    await db.exec("set test.provider='email'");
    await assert.rejects(submit(),/login_required/);
    await user(1);
    assert.equal((await board()).total,0);
    for(const bad of [{p_xp:-1},{p_xp:0},{p_amp:6},{p_scores:[1]},{p_name:'a!'},{p_shows:[0,1,0,0,0]},
      {p_shows:[1,0,0,0,0]},{p_equipped:[null,1,2,3,4,5]},{p_members:3}])
      await assert.rejects(submit(bad),/bad_record|bad_name/);
    await submit();
    const me=(await board()).me;
    const state={xp:fields.p_xp,members:6,gear:[0,3,0,0],equipped:fields.p_equipped,shows:fields.p_shows};
    const stats=R.stats(state);
    for(const k of ['power','fans','level']) assert.equal(me[k],stats[k]);
    assert.equal(me.jam,1104);
    assert.equal(me.concerts,41);
    assert.equal(me.stage,5);
    assert.equal(me.owner,undefined);
    await submit({p_name:'Indie'});
    await user(2);
    await assert.rejects(submit({p_name:'INDIE'}),/name_taken/);
    for(let i=2;i<=40;i++){
      await user(i);
      await submit({p_name:'밴드'+i,p_shows:[10,10,10,10,i===2?1:i],p_xp:24000+i*5000});
    }
    await user(1);
    const top=await board();
    assert.equal(top.total,40);
    assert.equal(top.leaders.length,30);
    assert.equal(top.me.place,39);
    assert.equal(top.gap,10000);
    assert.ok(top.nearby.some(r=>r.mine));
    assert.equal(top.nearby.filter(r=>r.place===39).length,2);
    assert.equal((await board('power')).me.place,40);
    assert.equal((await board('jam')).me.place,1);
    await rpc('leave');
    assert.equal((await board()).me,null);
    assert.equal((await board()).total,39);
    console.log('PASS SQL permissions, Kakao identity, 40 bands, stats, aliases, ties, top/nearby, removal');
  } finally {await db.close();}
}
if(require.main===module) test().catch(e=>{console.error(e.message,e.where);process.exitCode=1;});
