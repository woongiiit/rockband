'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {update,phones,address,fingerprint}=require('../Tools/update-phone.cjs');
const usb='XYZABC device usb:3-1 product:x model:My_Phone transport_id:1\n';
const wifi='adb-demo.test._adb-tls-connect._tcp device product:x model:Wireless\n';

function setup({devices=[usb],answers=[],last='',result='Performing Streamed Install\r\nSuccess\r\n'}={}) {
  const calls=[];
  let saved='';
  const run=()=>update({
    last,log:()=>{},ask:async()=>{assert.ok(answers.length,'unexpected prompt');return answers.shift();},
    remember:token=>{saved=token;},
    adb:(args,interactive)=>{
      calls.push(args);
      if (args[0]==='devices') return `List of devices attached\n${devices.length>1?devices.shift():devices[0]}`;
      if (args[0]==='pair') {assert.equal(interactive,true);return;}
      if (args[0]==='connect') return 'connected';
      if (args[2]==='install') return result;
      if (args[2]==='shell') return 'Status: ok';
      assert.fail('unexpected ADB action');
    }
  });
  return {run,calls,saved:()=>saved};
}

test('first use selects an authorized phone, updates the current user, then starts the game',async()=>{
  const ctx=setup({answers:['1']});
  await ctx.run();
  assert.deepEqual(ctx.calls[1].slice(0,-1),['-s','XYZABC','install','-r','--user','current']);
  assert.match(ctx.calls[1].at(-1),/Builds[\\/]RockBand\.apk$/);
  assert.deepEqual(ctx.calls[2],['-s','XYZABC','shell','am','start','-W','-n','kr.riff.onemore/.BandActivity']);
  assert.equal(ctx.saved(),fingerprint('XYZABC'));
});

test('one previously selected device needs no input, multiple phones always require selection',async()=>{
  const last=fingerprint('XYZABC');
  const ok=setup({last});await ok.run();
  assert.equal(ok.calls.length,3);
  const many=setup({last,devices:[usb+wifi],answers:['Q']});
  await many.run();assert.equal(many.calls.length,1);
  const changed=setup({last,devices:[wifi],answers:['Q']});
  await changed.run();assert.equal(changed.calls.length,1);
});

test('unavailable and virtual devices are skipped, pairing is interactive, connect uses its own port',async()=>{
  const unavailable='emu offline\nabcd unauthorized\nemulator-5554 device model:Android\n';
  assert.deepEqual(phones(unavailable),[]);
  const ctx=setup({devices:[unavailable,'',wifi],answers:['P','192.168.1.22:32100','C','192.168.1.22:43123','1']});
  await ctx.run();
  assert.deepEqual(ctx.calls[1],['pair','192.168.1.22:32100']);
  assert.deepEqual(ctx.calls[3],['connect','192.168.1.22:43123']);
  assert.equal(ctx.calls[5][1],'adb-demo.test._adb-tls-connect._tcp');
  for (const s of ['10.0.0.1:65536','123456','0.0.0.0:0','10.1.1.1:1234:99']) assert.throws(()=>address(s));
});

test('failure never uninstalls, erases data, remembers the phone or launches the app',async()=>{
  const ctx=setup({answers:['1'],result:'Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]'});
  await assert.rejects(ctx.run(),/INSTALL_FAILED_UPDATE_INCOMPATIBLE/);
  assert.equal(ctx.calls.length,2);
  assert.equal(ctx.saved(),'');
});
