'use strict';
// Only the CLI entry point uses real ADB. The tests exercise the flow with a fake phone.
const {execFileSync}=require('node:child_process');
const {existsSync,readFileSync,mkdirSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {isIPv4}=require('node:net');
const {createInterface}=require('node:readline/promises');
const {createHash}=require('node:crypto');

const root=join(__dirname,'..');
const apk=join(root,'Builds','RockBand.apk');
const cache=join(root,'.build','phone.sha256');
const component='kr.riff.onemore/.BandActivity';
const fingerprint=serial=>createHash('sha256').update(serial).digest('hex');

function phones(output) {
  const list=[];
  for (const line of output.split(/\r?\n/)) {
    const match=line.match(/^(\S+)\s+device(?:\s|$)/);
    if (!match || /^emulator-\d+$/.test(match[1])) continue;
    const model=line.match(/\bmodel:(\S+)/)?.[1]?.replaceAll('_',' ');
    list.push({id:match[1],label:model?`${model} (${match[1]})`:match[1]});
  }
  return list;
}

function address(text) {
  const [ip,port,...extra]=text.trim().split(':');
  if (!isIPv4(ip) || extra.length || !/^\d{1,5}$/.test(port) || +port<1 || +port>65535)
    throw new Error('폰에 표시된 IP 주소와 포트를 함께 입력해 주세요. 예) 192.168.0.20:37001');
  return `${ip}:${port}`;
}

async function update({adb,ask,log,last,remember}) {
  for (;;) {
    const output=adb(['devices','-l']);
    const list=phones(output);
    let target;
    if (list.length===1 && last===fingerprint(list[0].id)) {
      target=list[0];
    } else {
      if (/\sunauthorized\b/.test(output)) log('폰을 잠금 해제하고 이 PC의 USB 디버깅 요청을 확인해 주세요.');
      if (!list.length) log('연결된 폰이 없습니다. USB 디버깅을 켜고 연결하거나 같은 Wi-Fi에서 무선 디버깅을 사용하세요.');
      list.forEach((d,i)=>log(`  ${i+1}. ${d.label}`));
      log('P  처음 무선 페어링   C  무선 재연결   Enter  다시 찾기   Q  취소');
      const choice=(await ask(list.length?'업데이트할 폰의 번호를 입력하세요 > ':'연결 방법 > ')).toUpperCase();
      if (choice==='Q') return;
      if (!choice) continue;
      if (choice==='P' || choice==='C') {
        const pair=choice==='P';
        const endpoint=address(await ask(pair?'무선 디버깅 → 페어링 코드로 기기 페어링 → IP 주소:포트 > ':'무선 디버깅 메인 화면 → IP 주소:포트 > '));
        if (pair) {
          log('다음 안내가 뜨면 폰의 6자리 페어링 코드를 이 창에 입력하세요.');
          adb(['pair',endpoint],true);
          log('폰이 목록에 없으면 C로 재연결하세요. 페어링 창과 무선 디버깅 메인 화면의 포트가 다릅니다.');
        } else {
          log(adb(['connect',endpoint]).trim());
        }
        continue;
      }
      if (!/^[1-9]\d*$/.test(choice) || !list[+choice-1]) continue;
      target=list[+choice-1];
    }
    log(`락밴드 키우기 설치 중 · ${target.label}`);
    const cmd=['-s',target.id];
    const installed=adb([...cmd,'install','-r','--user','current',apk]);
    if (!/^Success\s*$/m.test(installed)) throw new Error(installed || '설치 결과를 확인할 수 없습니다.');
    remember(fingerprint(target.id));
    log('설치 완료. 게임을 실행합니다.');
    const started=adb([...cmd,'shell','am','start','-W','-n',component]);
    if (/^Error|Exception|Status:\s*timeout/im.test(started)) throw new Error(started);
    return;
  }
}

async function ask(text) {
  const term=createInterface({input:process.stdin,output:process.stdout});
  try {return (await term.question(text)).trim();}
  finally {term.close();}
}

function main() {
  const sdk=[process.env.ANDROID_HOME,process.env.ANDROID_SDK_ROOT,
    join(process.env.USERPROFILE,'AppData','Local','Android','Sdk')];
  const binary=sdk.filter(Boolean).map(d=>join(d,'platform-tools','adb.exe')).find(existsSync) || 'adb.exe';
  if (!existsSync(apk)) throw new Error('Builds/RockBand.apk가 없습니다. BuildAndroid.ps1로 APK를 먼저 빌드해 주세요.');
  console.log('락밴드 키우기 | 폰 업데이트');
  return update({
    adb:(args,interactive)=>execFileSync(binary,args,{
      encoding:'utf8',stdio:interactive?'inherit':['ignore','pipe','inherit']
    }),
    ask,log:console.log,
    last:existsSync(cache)?readFileSync(cache,'utf8').trim():'',
    remember:value=>{mkdirSync(join(root,'.build'),{recursive:true});writeFileSync(cache,value);}
  });
}

if (require.main===module) Promise.resolve().then(main).catch(e=>{
  console.error(e.stdout || e.message);
  console.error('기존 앱을 지우지 마세요. 연결과 설치 상태를 확인하고 다시 시도해 주세요.');
  process.exitCode=1;
});
module.exports={update,phones,address,fingerprint};
