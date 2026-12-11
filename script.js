/* ===== 設定 ===== */
const MAX_LEVEL = 15;
const SUB_MAX_LV = 14;
const STAR_THRESH = { three: 2.7, two: 3.3, one: 3.8 };
const LV12_RANDOM_MARK = "__RANDOM_100x10__";
const SPECIAL_MAX_ROUNDS = 10;
const CHALLENGE_LEVEL_KEYS = [
  '1-1','1-2','2','3','4','5','6','7','8','9',
  '10-1','10-2','11','12','13','14'
];

/* 瞬間表示（チラ見）タイミング */
const FLASH_RIGHT_DELAY_MS_3 = 0;
const FLASH_RIGHT_DELAY_MS_4 = 1000;
const FLASH_RIGHT_DURATION_MS = 150;
const TIMED_BOTH_DURATION_MS  = 1800;

/* ===== ストレージキー ===== */
const KEY_LEVEL        = 'mz_selLevel_v11';
const KEY_SUB_LEVEL    = 'mz_selSubLevel_v1';
const KEY_SUB_LEVEL_10 = 'mz_selSubLevel10_v1';
const KEY_LIST_PREFIX  = 'mz_list_lv_v9_';
const KEY_ORIENT       = 'mz_pairOrient_v1';
const KEY_WRONG        = 'mz_wrongList_v1';
const KEY_L13_BASE     = 'mz_l13_base_v1';
const KEY_L13_TODAY    = 'mz_l13_today_v3';
const KEY_L13_STAGE    = 'mz_l13_stage_v1';
const KEY_STARTFROM    = 'mz_l13_startFrom_v1';
const KEY_LOGS         = 'mz_challenge_logs_v1';
const KEY_LEVEL_DOTS   = 'mz_levelDotsOn_v1';
const KEY_CH_MODE      = 'mz_ch_mode_v1';
const KEY_SUPER_STAGE  = 'mz_super_stage_v1';
const KEY_SPECIAL_PLAN = 'mz_special_plan_v1';
const KEY_SPECIAL_STAGE= 'mz_special_stage_v1';
const KEY_STRONG_STATE = 'mz_strong_state_v1';
const KEY_STRONG_MIN   = 'mz_strong_min_v1';    // ★ v06: STRONG最小Lv
const KEY_STRONG_RUNS  = 'mz_strong_runs_v1';   // ★ v06: STRONG回数(10回ボーナス用)

/* ===== Account-isolated learning storage and revision-checked sync ===== */
const SYNC_KEYS=[KEY_LEVEL,KEY_SUB_LEVEL,KEY_SUB_LEVEL_10,KEY_ORIENT,KEY_WRONG,KEY_L13_BASE,KEY_L13_TODAY,KEY_L13_STAGE,KEY_STARTFROM,KEY_LOGS,KEY_LEVEL_DOTS,KEY_CH_MODE,KEY_SUPER_STAGE,KEY_SPECIAL_PLAN,KEY_SPECIAL_STAGE,KEY_STRONG_STATE,KEY_STRONG_MIN,KEY_STRONG_RUNS,...Array.from({length:MAX_LEVEL},(_,i)=>KEY_LIST_PREFIX+(i+1)),...['1-1','1-2','10-1','10-2'].map(x=>KEY_LIST_PREFIX+x)];
const SYNC_KEY_SET=new Set(SYNC_KEYS), APP_ID='hikizan-zamurai', SYNC_PREFIX=APP_ID+':cloud:', GUEST_PREFIX=APP_ID+':guest:';
const syncConfig={apiKey:"AIzaSyClX1vzLw0IwXLQdPqXutwUf2LRWK9khyU",authDomain:"learning-games-52903.firebaseapp.com",projectId:"learning-games-52903",storageBucket:"learning-games-52903.firebasestorage.app",messagingSenderId:"549307980261",appId:"1:549307980261:web:ce91736f108649539df70c"};
let syncSDK=null,syncAuth=null,syncDB=null,syncAccount=null,syncReady=false,syncAction=false,syncTimer=0,quizEpoch=0;
const syncEl=id=>document.getElementById(id);
function syncGuest(){const out={};for(const k of SYNC_KEYS){try{const v=localStorage.getItem(GUEST_PREFIX+k);if(v!==null)out[k]=v;}catch(_){}}return out;}
function syncClean(v){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid learning data');const out={};for(const k of SYNC_KEYS){if(Object.prototype.hasOwnProperty.call(v,k)){if(typeof v[k]!=='string')throw Error('Invalid value');out[k]=v[k];}}return out;}
const syncCacheKey=uid=>SYNC_PREFIX+uid;
function syncReadCache(uid){try{const x=JSON.parse(localStorage.getItem(syncCacheKey(uid))||'null');return x&&Number.isInteger(x.rev)&&x.rev>=0?{rev:x.rev,dirty:!!x.dirty,values:syncClean(x.values)}:null;}catch(_){return null;}}
function syncPersist(a){try{localStorage.setItem(syncCacheKey(a.uid),JSON.stringify({rev:a.rev,dirty:a.dirty,values:a.values}));a.localError=false;return true;}catch(e){a.localError=true;console.warn(e);return false;}}
function syncChanged(a){a.dirty=true;a.seq++;syncPersist(a);if(a.ready&&!a.conflict){clearTimeout(syncTimer);if(!state.inGame&&!state.starting)syncTimer=setTimeout(()=>syncFlush(),300);}syncUI();}
const learningStorage={
 getItem(k){if(!SYNC_KEY_SET.has(k))throw Error('Unknown key');return syncAccount?(Object.prototype.hasOwnProperty.call(syncAccount.values,k)?syncAccount.values[k]:null):localStorage.getItem(GUEST_PREFIX+k);},
 setItem(k,v){if(!SYNC_KEY_SET.has(k))throw Error('Unknown key');v=String(v);const a=syncAccount;if(!a){localStorage.setItem(GUEST_PREFIX+k,v);return;}if(!a.ready)throw Error('Cloud data not ready');if(a.values[k]!==v){a.values[k]=v;syncChanged(a);}},
 removeItem(k){if(!SYNC_KEY_SET.has(k))throw Error('Unknown key');const a=syncAccount;if(!a){localStorage.removeItem(GUEST_PREFIX+k);return;}if(!a.ready)throw Error('Cloud data not ready');if(Object.prototype.hasOwnProperty.call(a.values,k)){delete a.values[k];syncChanged(a);}}
};
function syncUI(){
 const a=syncAccount;
 const status=!syncReady?'接続確認中…':!a?(syncSDK?'未ログイン・この端末に保存':'クラウド接続不可・この端末に保存'):a.conflict?'別端末と記録が異なります。バックアップ後、クラウドの記録を読み込んでください。':a.loading?'クラウドの記録を確認中…':a.localError?'端末への保存に失敗しました。同期またはバックアップを確認してください。':a.error?'同期できませんでした。今すぐ同期を押してください。':!a.ready?'学習記録を読み込み中…':a.dirty||a.flushing?'クラウドに保存中…':'✓ クラウド同期済み';
 syncEl('sync-status').textContent=status;syncEl('sync-account').textContent=a?(a.email||'Googleアカウントでログイン中'):'同じGoogleアカウントで学習記録を引き継げます。';
 syncEl('sync-login').hidden=!!a;syncEl('sync-login').disabled=!syncReady||!syncSDK||syncAction;
 syncEl('sync-logout').hidden=!a;syncEl('sync-logout').disabled=syncAction||!!a?.flushing||!!a?.loading;
 syncEl('sync-retry').hidden=!a;syncEl('sync-retry').disabled=syncAction||!!a?.loading||!!a?.flushing||!!a?.conflict;
 syncEl('sync-recover').hidden=!a?.conflict;syncEl('sync-recover').disabled=syncAction||!!a?.flushing;
 syncEl('sync-backup').disabled=!syncReady||syncAction||!!a?.loading;
}
function syncDoc(a){return syncSDK.doc(syncDB,'users',a.uid,'apps',APP_ID);}
function syncDecode(snap){const d=snap.data();if(!d||!Number.isInteger(d.rev)||d.rev<1||typeof d.payload!=='string')throw Error('Invalid cloud save');return {rev:d.rev,values:syncClean(JSON.parse(d.payload))};}
function syncRefresh(renderNow=true){reloadLearningState();if(renderNow&&!state.inGame&&!state.starting)render();syncUI();}
async function syncLoad(a,renderNow=true){
 if(a!==syncAccount||a.loading||a.flushing)return false;a.loading=true;a.error=false;syncUI();
 try{
  const snap=await syncSDK.getDocFromServer(syncDoc(a));if(a!==syncAccount)return false;
  if(snap.exists()){
   const remote=syncDecode(snap);if(a.dirty&&a.rev!==remote.rev){a.conflict=true;a.ready=true;syncRefresh(renderNow);return false;}
   if(!a.dirty){if(a.ready&&a.rev===remote.rev)return true;a.values=remote.values;a.rev=remote.rev;}
  }else if(a.rev!==0){a.conflict=true;a.ready=true;syncRefresh(renderNow);return false;}
  else if(!a.dirty){const guest=syncGuest();if(!a.cached&&Object.keys(guest).length&&confirm('この端末のひきざんざむらいの記録を引き継ぎますか？\nキャンセルすると新規記録で開始します。元の記録は残ります。'))a.values=guest;a.dirty=true;a.seq++;}
  a.ready=true;a.cached=true;syncPersist(a);syncRefresh(renderNow);return true;
 }catch(e){a.error=true;console.warn(e);return false;}finally{a.loading=false;if(a===syncAccount)syncUI();}
}
async function syncFlush(){
 const a=syncAccount;if(!a)return true;if(a.flushing)return a.flushing;if(!a.ready||a.conflict)return false;if(!a.dirty)return !a.error;
 clearTimeout(syncTimer);a.error=false;
 a.flushing=(async()=>{try{
  while(a===syncAccount&&a.dirty&&!a.conflict){
   const rev=a.rev,seq=a.seq,payload=JSON.stringify(a.values);if(new TextEncoder().encode(payload).length>900000)throw Error('Record too large');
   const next=await syncSDK.runTransaction(syncDB,async tx=>{const ref=syncDoc(a),snap=await tx.get(ref);const actual=snap.exists()?syncDecode(snap).rev:0;if(actual!==rev)throw Error('sync-conflict');tx.set(ref,{rev:rev+1,payload,updatedAt:syncSDK.serverTimestamp()});return rev+1;});
   if(a!==syncAccount)return false;a.rev=next;a.dirty=a.seq!==seq;syncPersist(a);
  }return !a.conflict;
 }catch(e){if(e.message==='sync-conflict')a.conflict=true;else a.error=true;syncPersist(a);console.warn(e);return false;}})();
 syncUI();try{return await a.flushing;}finally{a.flushing=null;if(a===syncAccount)syncUI();}
}
async function syncNow(renderNow=true){const a=syncAccount;if(!a)return syncReady;if(a.conflict||a.loading)return false;if(a.flushing)await a.flushing;if(a!==syncAccount||a.conflict)return false;if(!a.ready||!a.dirty){if(!await syncLoad(a,renderNow))return false;}if(a!==syncAccount)return false;if(a.dirty&&!await syncFlush())return false;return !a.error&&!a.conflict;}
function syncCanStart(){if(!syncReady||syncAction||syncAccount?.loading||syncAccount?.conflict){alert('メニューの「ログイン・同期」で接続状況を確認してください。');return false;}return true;}
function syncAbortQuiz(){if(state.inGame||state.starting||location.hash==='#quiz'){quizEpoch++;state.inGame=false;state.starting=false;state.current=null;state.sessionMeta=null;state.ttsToken++;cancelSpeech();stopBgm();navigate('#home');}}
async function syncAuthState(user){
 if(syncReady&&user?.uid===syncAccount?.uid&&syncAccount){syncAction=false;syncUI();return;}
 clearTimeout(syncTimer);syncAbortQuiz();
 if(!user){syncAccount=null;syncReady=true;syncAction=false;syncRefresh();return;}
 const cached=syncReadCache(user.uid),a={uid:user.uid,email:user.email,values:cached?.values||{},rev:cached?.rev||0,dirty:!!cached?.dirty,cached:!!cached,seq:0,ready:false,loading:false,error:false,localError:false,conflict:false,flushing:null};
 syncAccount=a;syncReady=true;syncUI();if(await syncLoad(a)&&a.dirty)await syncFlush();if(a===syncAccount){syncAction=false;syncUI();}
}
function syncBackup(values){const link=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({app:APP_ID,version:1,values},null,2)],{type:'application/json'}));link.href=url;link.download=APP_ID+'-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function syncInit(){
 syncUI();
 syncEl('sync-login').onclick=async()=>{if(!syncReady||!syncSDK||syncAction||state.inGame||state.starting)return;syncAction=true;syncUI();try{await syncSDK.signInWithPopup(syncAuth,new syncSDK.GoogleAuthProvider());}catch(e){syncAction=false;syncUI();alert('Googleログインに失敗しました。Safariのポップアップ設定などをご確認ください。\n'+(e.code||''));}};
 syncEl('sync-retry').onclick=async()=>{if(syncAction||state.inGame||state.starting)return;syncAction=true;syncUI();try{await syncNow();}finally{syncAction=false;syncUI();}};
 syncEl('sync-logout').onclick=async()=>{if(!syncAccount||syncAction||state.inGame||state.starting)return;if(!confirm('ログアウトしますか？ 学習記録はクラウドに残ります。'))return;syncAction=true;syncUI();try{if(!await syncNow()){alert('記録の保護のため、同期後にログアウトしてください。');return;}await syncSDK.signOut(syncAuth);}catch(e){alert('ログアウトに失敗しました。');}finally{syncAction=false;syncUI();}};
 syncEl('sync-backup').onclick=()=>syncBackup(syncAccount?syncAccount.values:syncGuest());
 syncEl('sync-recover').onclick=async()=>{const a=syncAccount;if(!a?.conflict||syncAction||state.inGame||state.starting)return;if(!confirm('端末の未同期記録をバックアップし、クラウドの記録に合わせますか？ 自動統合はされません。'))return;syncAction=true;syncUI();try{const snap=await syncSDK.getDocFromServer(syncDoc(a));if(a!==syncAccount)return;const remote=snap.exists()?syncDecode(snap):{rev:0,values:{}};localStorage.setItem(syncCacheKey(a.uid)+':conflict:'+Date.now(),JSON.stringify(a.values));syncBackup(a.values);a.values=remote.values;a.rev=remote.rev;a.dirty=!snap.exists();a.conflict=false;a.ready=true;a.error=false;a.seq++;syncPersist(a);syncRefresh();if(a.dirty)await syncFlush();}catch(e){console.warn(e);alert('記録の保護のため読み込みを中止しました。');}finally{syncAction=false;syncUI();}};
 try{const root='https://www.gstatic.com/firebasejs/12.11.0/';const [app,auth,db]=await Promise.all([import(root+'firebase-app.js'),import(root+'firebase-auth.js'),import(root+'firebase-firestore.js')]);syncSDK={...auth,...db};const instance=app.initializeApp(syncConfig);syncAuth=syncSDK.getAuth(instance);syncDB=syncSDK.getFirestore(instance);syncSDK.onAuthStateChanged(syncAuth,user=>syncAuthState(user).catch(e=>{console.warn(e);syncAction=false;syncReady=true;syncUI();}),e=>{console.warn(e);syncReady=true;syncSDK=null;syncUI();});}catch(e){console.warn(e);syncReady=true;syncSDK=null;syncUI();}
}
function syncForeground(){if(!syncAccount||state.inGame||state.starting||syncAction||syncAccount.conflict)return;if(['#home','#levels','#logs','#wrong','#sync',''].includes(location.hash))syncNow();}
window.addEventListener('online',()=>{if(syncAccount?.dirty)syncFlush();else syncForeground();});document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncForeground();});
function syncBlockMutation(e){if(state.inGame)return;if(syncReady&&!syncAction&&!syncAccount?.loading&&(!syncAccount||syncAccount.ready&&!syncAccount.conflict))return;const target=e.target;if(target.closest('#page-sync,.hamburger-btn,#nav-menu'))return;if(!target.closest('button,select,input,textarea,[onclick],#dots-pill'))return;e.preventDefault();e.stopImmediatePropagation();alert('「ログイン・同期」で接続状況を確認してください。');if(e.type==='change'&&!state.starting&&(!syncAccount||syncAccount.ready))syncRefresh();}
document.addEventListener('click',syncBlockMutation,true);document.addEventListener('change',syncBlockMutation,true);

/* ===== 状態 ===== */
let state = {
  selLevel: 1,
  selSubLevel: '1-1',
  selSubLevel10: '10-1',
  lists: {},
  wrong: [],
  questions: [],
  idx: 0,
  wrongCnt: 0,
  current: null,
  input: "",
  qStart: 0,
  times: [],
  inGame: false,
  starting: false,
  startGuardUntil: 0,
  ttsToken: 0,
  ttsWarmed: false,
  justJudged: false,
  l13Base: '12',
  sessionMeta: null,
  jpVoice: null,
  levelDotsOn: true,

  challengeMode: 'normal',   // normal / super / special / strong
  lastFlowKind: 'challenge',
  specialPlan: [],
strongMin: '1-1',          // ★ v06
retryPhase: null           // null / 'dots' / 'none'
};

/* ===== ユーティリティ ===== */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function navigate(hash){ location.hash = hash; }
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]] } return a; }
function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
function normalizeChallengeMaxKey(value){
  const s=String(value ?? '12');
  if(CHALLENGE_LEVEL_KEYS.includes(s)) return s;
  if(s==='1') return '1-2';
  if(s==='10') return '10-2';
  return '12';
}
function normalizeChallengeMinKey(value){
  const s=String(value ?? '1-1');
  if(CHALLENGE_LEVEL_KEYS.includes(s)) return s;
  if(s==='1') return '1-1';
  if(s==='10') return '10-1';
  return '1-1';
}
function normalizeProblemLevelKey(value, fallback='12'){
  const s=String(value ?? fallback);
  if(CHALLENGE_LEVEL_KEYS.includes(s) || s==='1' || s==='10') return s;
  return String(fallback);
}
function challengeLevelIndex(value, kind='max'){
  const key = kind==='min'
    ? normalizeChallengeMinKey(value)
    : normalizeChallengeMaxKey(value);
  return CHALLENGE_LEVEL_KEYS.indexOf(key);
}
function challengeLevelsThrough(maxLevel){
  const maxIdx = challengeLevelIndex(maxLevel,'max');
  return CHALLENGE_LEVEL_KEYS.slice(0,maxIdx+1);
}
function challengeLevelRange(minLevel,maxLevel){
  const maxIdx = challengeLevelIndex(maxLevel,'max');
  const minIdx = Math.min(challengeLevelIndex(minLevel,'min'),maxIdx);
  return CHALLENGE_LEVEL_KEYS.slice(minIdx,maxIdx+1);
}
function challengeLevelBefore(baseLevel,steps){
  const idx = challengeLevelIndex(baseLevel,'max');
  return CHALLENGE_LEVEL_KEYS[Math.max(0,idx-Math.max(0,steps|0))];
}
function canonKey(a,b){ return (a<=b)?`${a}+${b}`:`${b}+${a}`; }
function todayKey(){
  const d=new Date();
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const da=String(d.getDate()).padStart(2,'0');
  return `${y}${m}${da}`;
}
function fmtDateJP_mmdd(d){
  const m=String(d.getMonth()+1).padStart(2,'0');
  const da=String(d.getDate()).padStart(2,'0');
  return `${m}/${da}`;
}

/* ===== 5×5グリッド準備 ===== */
const ROW_COUNT = 5;
const COL_COUNT = 5;

const orderIdx = [];
for(let r=4;r>=0;r--){
  for(let c=0;c<5;c++){
    orderIdx.push(r*5+c);
  }
}

function buildGrid(){
  const host = document.getElementById('grid25');
  if(!host) return;
  host.innerHTML = '';
  for(let row=ROW_COUNT; row>=1; row--){
    for(let col=0; col<COL_COUNT; col++){
      const d = document.createElement('div');
      d.className = 'cell';
      d.dataset.row = row;
      d.dataset.col = col;
      host.appendChild(d);
    }
  }
}
function resetGrid(){
  const host = document.getElementById('grid25');
  if(!host) return;
  host.classList.remove('ten-frame');
  host.querySelectorAll('.cell').forEach(c=> c.innerHTML='');
}
function getCell(row, col){
  const host = document.getElementById('grid25');
  if(!host) return null;
  const displayRowFromTop = ROW_COUNT - row;
  const index = displayRowFromTop * COL_COUNT + col;
  return host.children[index] || null;
}

/* ===== 音声制御 ===== */
const BGM_URL="https://otologic.jp/sounds/bgm/pre/GB-Fighting-B11-1(Stage7).mp3";
const CORRECT_SE_URL="https://otologic.jp/sounds/se/pre2/Motion-Agility09-1.mp3";
let bgmAudio=null,correctSeAudio=null,audioCtx=null,bgmWanted=false,bgmPending=null,bgmRetry=0,speechGeneration=0,speechActive=null,voicePreparation=null;
const activeBeeps=new Set();
function audioSessionSetup(){try{if(navigator.audioSession&&navigator.audioSession.type!=='ambient')navigator.audioSession.type='ambient';}catch(_){}}
function ensureAudio(){
 if(!audioCtx){const AC=window.AudioContext||window.webkitAudioContext;try{if(AC)audioCtx=new AC();}catch(_){}}
 if(audioCtx&&audioCtx.state!=='running'&&audioCtx.state!=='closed')audioCtx.resume().catch(()=>{});
}
function canPlayBgm(){return bgmWanted&&!document.hidden&&(state.starting||state.inGame||location.hash==='#quiz');}
function prepareMedia(){
 if(!bgmAudio){bgmAudio=new Audio(BGM_URL);bgmAudio.preload='auto';bgmAudio.loop=true;bgmAudio.volume=.15;bgmAudio.addEventListener('pause',()=>{if(canPlayBgm()&&!speechActive)scheduleBgmRecovery();});}
 if(!correctSeAudio){correctSeAudio=new Audio(CORRECT_SE_URL);correctSeAudio.preload='auto';correctSeAudio.volume=1;correctSeAudio.addEventListener('ended',scheduleBgmRecovery);}
}
function resumeBgm(){
 if(!canPlayBgm()||speechActive||!bgmAudio||!bgmAudio.paused||bgmPending)return;
 try{const p=bgmAudio.play();if(p&&p.then){bgmPending=p;p.catch(()=>{}).finally(()=>{if(bgmPending===p)bgmPending=null;});}}catch(_){}
}
function scheduleBgmRecovery(){
 clearTimeout(bgmRetry);if(!canPlayBgm())return;
 bgmRetry=setTimeout(()=>{if(!speechActive){ensureAudio();resumeBgm();}},80);
}
function startBgm(){audioSessionSetup();prepareMedia();bgmWanted=true;resumeBgm();}
function stopBgm(){bgmWanted=false;clearTimeout(bgmRetry);if(bgmAudio){try{bgmAudio.pause();bgmAudio.currentTime=0;}catch(_){}}}
function playCorrectSe(){try{prepareMedia();correctSeAudio.currentTime=0;const p=correctSeAudio.play();if(p&&p.catch)p.catch(()=>{});}catch(_){}}
function playBeep(f=440,d=200,type='sine',g=.06,delayMs=0){
 ensureAudio();if(!audioCtx)return;
 try{const c=audioCtx,t0=c.currentTime+(delayMs||0)/1000,o=c.createOscillator(),ga=c.createGain();o.type=type;o.frequency.value=f;ga.gain.value=Math.min(.24,g*1.4);o.connect(ga).connect(c.destination);activeBeeps.add(o);o.onended=()=>{activeBeeps.delete(o);try{o.disconnect();ga.disconnect();}catch(_){}};o.start(t0);o.stop(t0+d/1000);}catch(_){}
}
function stopBeeps(){for(const o of activeBeeps){try{o.stop();}catch(_){}}activeBeeps.clear();}
function soundCorrect(){playCorrectSe();}
function soundWrong(){playBeep(180,250,'square',.06);playBeep(140,300,'square',.06,300);}
function pickJapaneseVoice(){
 const jp=(speechSynthesis.getVoices()||[]).filter(v=>/^ja(?:-|$)/i.test(v.lang||''));
 for(const rx of [/Kyoko/i,/Haruka/i,/Google.*日本語/i,/Microsoft.*Haruka/i,/Female/i,/女性/]){const v=jp.find(v=>rx.test(v.name||''));if(v)return v;}
 return jp[0]||null;
}
function prepareVoices(){
 if(!window.speechSynthesis)return Promise.resolve(null);
 if(state.jpVoice)return Promise.resolve(state.jpVoice);
 const voice=pickJapaneseVoice();if(voice){state.jpVoice=voice;return Promise.resolve(voice);}
 if(voicePreparation)return voicePreparation;
 voicePreparation=new Promise(resolve=>{let timer;const finish=()=>{clearTimeout(timer);speechSynthesis.removeEventListener('voiceschanged',finish);state.jpVoice=pickJapaneseVoice();resolve(state.jpVoice);};speechSynthesis.addEventListener('voiceschanged',finish);timer=setTimeout(finish,500);}).finally(()=>{voicePreparation=null;});
 return voicePreparation;
}
function cancelSpeech(recover=true){
 speechGeneration++;if(speechActive)speechActive.finish(false);
 try{if(window.speechSynthesis&&(speechSynthesis.speaking||speechSynthesis.pending))speechSynthesis.cancel();}catch(_){}
 if(recover)scheduleBgmRecovery();
}
async function speakJa(text,rate=1.1){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance||document.hidden)return;
 if(speechActive)cancelSpeech(false);
 const gen=++speechGeneration;const voice=await prepareVoices();
 if(gen!==speechGeneration||document.hidden)return;
 return new Promise(resolve=>{
  let timer,settled=false;const u=new SpeechSynthesisUtterance(text);if(voice)u.voice=voice;u.lang='ja-JP';u.rate=rate;u.pitch=1;u.volume=1;
  const finish=(recover=true)=>{if(settled)return;settled=true;clearTimeout(timer);u.onend=null;u.onerror=null;if(speechActive?.utterance===u)speechActive=null;if(recover)scheduleBgmRecovery();resolve();};
  speechActive={utterance:u,finish};u.onend=()=>finish();u.onerror=()=>finish();
  timer=setTimeout(()=>{if(speechActive?.utterance===u)cancelSpeech();else finish(false);},Math.max(4000,text.length*300));
  try{speechSynthesis.speak(u);}catch(_){finish();}
 });
}
function warmupTTSOnce(){audioSessionSetup();ensureAudio();prepareMedia();prepareVoices().catch(()=>{});}
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelSpeech(false);clearTimeout(bgmRetry);if(bgmAudio)bgmAudio.pause();stopBeeps();}else if(canPlayBgm()){audioSessionSetup();ensureAudio();scheduleBgmRecovery();}});
document.addEventListener('pointerdown',()=>{if(canPlayBgm()){ensureAudio();resumeBgm();}},{passive:true});
if(navigator.audioSession?.addEventListener)navigator.audioSession.addEventListener('statechange',()=>{if(navigator.audioSession.state!=='interrupted'&&canPlayBgm()&&!speechActive)scheduleBgmRecovery();});

/* ===== ストレージ ===== */
function loadSelLevel(){
  try{
    const raw=learningStorage.getItem(KEY_LEVEL);
    const n=raw?parseInt(raw,10):1;
    return (n>=1&&n<=MAX_LEVEL)?n:1;
  }catch{ return 1; }
}
function saveSelLevel(){ learningStorage.setItem(KEY_LEVEL, String(state.selLevel)); }
function loadSelSubLevel(){
  try{
    const value = learningStorage.getItem(KEY_SUB_LEVEL);
    return value === '1-2' ? '1-2' : '1-1';
  }catch{
    return '1-1';
  }
}

function saveSelSubLevel(){
  learningStorage.setItem(KEY_SUB_LEVEL, state.selSubLevel);
}

function loadSelSubLevel10(){
  try{
    const value = learningStorage.getItem(KEY_SUB_LEVEL_10);
    return value === '10-2' ? '10-2' : '10-1';
  }catch{
    return '10-1';
  }
}

function saveSelSubLevel10(){
  learningStorage.setItem(KEY_SUB_LEVEL_10, state.selSubLevel10);
}

function keyForLevel(lv){ return KEY_LIST_PREFIX + String(lv); }
function isSameList(a,b){
  return Array.isArray(a) && Array.isArray(b) &&
    a.length===b.length && a.every((v,i)=>v===b[i]);
}
function loadList(lv){
  try{
    const raw=learningStorage.getItem(keyForLevel(lv));
    if(!raw) return DEFAULTS[lv].slice();
    const arr=JSON.parse(raw);
    if(!Array.isArray(arr)) return DEFAULTS[lv].slice();

    // 旧Lv3・旧Lv10のデフォルトが保存されている場合だけ、新定義へ移行
    const legacyDefaults = {
      '3': ['6-6','7-7','8-8','9-9','10-10'],
      '10': ['10-1','10-2','10-3','10-4','10-5','10-6','10-7','10-8','10-9','10-10']
    };
    const legacy = legacyDefaults[String(lv)];
    return legacy && isSameList(arr,legacy) ? DEFAULTS[lv].slice() : arr;
  }catch{ return DEFAULTS[lv].slice(); }
}
function saveListLv(lv,arr){
  learningStorage.setItem(keyForLevel(lv), JSON.stringify(arr));
}

function loadWrong(){
  try{
    const raw=learningStorage.getItem(KEY_WRONG);
    const a=raw?JSON.parse(raw):[];
    return Array.isArray(a)?a:[];
  }catch{ return []; }
}
function saveWrong(){ learningStorage.setItem(KEY_WRONG, JSON.stringify(state.wrong||[])); }

function peekTodayCount(){
  const k=todayKey();
  let o=null;
  try{ o=JSON.parse(learningStorage.getItem(KEY_L13_TODAY)||'null') }catch{};
  if(!o||o.d!==k) return 0;
  return o.n;
}
function setTodayCount(n){
  const k=todayKey();
  const o={d:k,n:Math.max(0,n|0)};
  learningStorage.setItem(KEY_L13_TODAY, JSON.stringify(o));
}
function incTodayCount(){
  const n = peekTodayCount()+1;
  setTodayCount(n);
  return n;
}

function getStartFrom(){
  try{ return parseInt(learningStorage.getItem(KEY_STARTFROM)||'1',10) || 1 }catch{ return 1; }
}
function setStartFrom(n){
  try{ learningStorage.setItem(KEY_STARTFROM, String(n||1)); }catch{}
}
function getStage(){
  try{
    const raw=learningStorage.getItem(KEY_L13_STAGE);
    if(!raw) return 0;
    const obj=JSON.parse(raw);
    if(!obj || obj.d!==todayKey()) return 0;
    return Math.max(0,parseInt(obj.n,10)||0);
  }catch{
    // 旧形式の数値ステージは日付を持たないため引き継がない
    return 0;
  }
}
function setStage(n){
  try{
    if(n && n>0){
      learningStorage.setItem(KEY_L13_STAGE, JSON.stringify({d:todayKey(),n:Math.max(1,n|0)}));
    }
    else learningStorage.removeItem(KEY_L13_STAGE);
  }catch{}
}

function loadLogs(){
  try{
    const raw=learningStorage.getItem(KEY_LOGS);
    const a=raw?JSON.parse(raw):[];
    return Array.isArray(a)?a:[];
  }catch{ return []; }
}
function saveLogs(arr){
  try{ learningStorage.setItem(KEY_LOGS, JSON.stringify(arr||[])); }catch{}
}
function pushLog(entry){
  const arr=loadLogs();
  arr.unshift(entry);
  if(arr.length>300) arr.length=300;
  saveLogs(arr);
}

/* レベル別：マス表示 ON/OFF */
function loadLevelDotsOn(){
  try{
    const v = learningStorage.getItem(KEY_LEVEL_DOTS);
    if(v===null) return true;
    return v==='1';
  }catch{ return true; }
}
function saveLevelDotsOn(flag){
  try{ learningStorage.setItem(KEY_LEVEL_DOTS, flag?'1':'0'); }catch{}
}

/* チャレンジモード */
function loadChallengeMode(){
  try{
    const m = learningStorage.getItem(KEY_CH_MODE);
    return (m==='normal' || m==='super' || m==='special' || m==='strong') ? m : 'normal';
  }catch{
    return 'normal';
  }
}
function saveChallengeMode(m){
  try{ learningStorage.setItem(KEY_CH_MODE, m); }catch{}
}

/* SUPER 用ステージ */
function getSuperStage(){
  try{
    return parseInt(learningStorage.getItem(KEY_SUPER_STAGE)||'0',10) || 0;
  }catch{
    return 0;
  }
}
function setSuperStage(n){
  try{
    learningStorage.setItem(KEY_SUPER_STAGE, String(Math.max(0,n|0)));
  }catch{}
}

/* SPECIAL 設定 */
function loadSpecialPlan(){
  try{
    const raw = learningStorage.getItem(KEY_SPECIAL_PLAN);
    const a = raw ? JSON.parse(raw) : [];
    return Array.isArray(a)? a : [];
  }catch{
    return [];
  }
}
function saveSpecialPlan(plan){
  try{
    learningStorage.setItem(KEY_SPECIAL_PLAN, JSON.stringify(plan||[]));
  }catch{}
}
function getSpecialStage(){
  try{
    return parseInt(learningStorage.getItem(KEY_SPECIAL_STAGE)||'0',10) || 0;
  }catch{
    return 0;
  }
}
function setSpecialStage(n){
  try{
    learningStorage.setItem(KEY_SPECIAL_STAGE, String(Math.max(0,n|0)));
  }catch{}
}

/* STRONG 状態（phase & 消化済み canonical key） */
function loadStrongState(){
  try{
    const raw = learningStorage.getItem(KEY_STRONG_STATE);
    if(!raw) return { phase:0, done:{} };
    const obj = JSON.parse(raw);
    return {
      phase: obj && typeof obj.phase==='number' ? obj.phase : 0,
      done:  (obj && typeof obj.done==='object' && obj.done) ? obj.done : {}
    };
  }catch{
    return { phase:0, done:{} };
  }
}
function saveStrongState(st){
  try{
    learningStorage.setItem(KEY_STRONG_STATE, JSON.stringify(st||{phase:0,done:{}}));
  }catch{}
}

/* ★ v06: STRONG最小Lv */
function loadStrongMin(){
  try{
    return normalizeChallengeMinKey(learningStorage.getItem(KEY_STRONG_MIN)||'1-1');
  }catch{
    return '1-1';
  }
}
function saveStrongMin(levelKey){
  try{ learningStorage.setItem(KEY_STRONG_MIN, normalizeChallengeMinKey(levelKey)); }catch{}
}

/* ★ v06: STRONG回数 */
function getStrongRuns(){
  try{ return parseInt(learningStorage.getItem(KEY_STRONG_RUNS)||'0',10) || 0; }catch{ return 0; }
}
function setStrongRuns(n){
  try{ learningStorage.setItem(KEY_STRONG_RUNS, String(Math.max(0,n|0))); }catch{}
}

/* ===== デフォルト問題（ひき算）===== */
const SUB_LEVELS = [
 {
  id: 1,
  name: 'Lv1 5以下のひき算',
  pattern: 'common',
  subLevels: {
    '1-1': {
      name: 'Lv1-1 1をひく',
      problems: [
        { a: 2, b: 1 },
        { a: 3, b: 1 },
        { a: 4, b: 1 },
        { a: 5, b: 1 }
      ]
    },
    '1-2': {
      name: 'Lv1-2 2〜4をひく',
      problems: [
        { a: 3, b: 2 },
        { a: 4, b: 2 },
        { a: 4, b: 3 },
        { a: 5, b: 2 },
        { a: 5, b: 3 },
        { a: 5, b: 4 }
      ]
    }
  },
  problems: []
},
  { id: 2, name: 'Lv2 5をひく（段1から5コまとめて）', pattern: 'row1_block',
    problems: [{ a: 9, b: 5 }, { a: 8, b: 5 }, { a: 7, b: 5 }, { a: 6, b: 5 }]
  },
  { id: 3, name: 'Lv3 0になる（全部消える）', pattern: 'common',
    problems: (() => {
      const arr=[];
      for(let a=1;a<=10;a++) arr.push({a,b:a});
      return arr;
    })()
  },
  { id: 4, name: 'Lv4 5のまとまりを壊さずひく', pattern: 'common',
    problems: [
      { a: 6, b: 1 }, { a: 7, b: 1 }, { a: 8, b: 1 }, { a: 9, b: 1 },
      { a: 7, b: 2 }, { a: 8, b: 2 }, { a: 9, b: 2 },
      { a: 8, b: 3 }, { a: 9, b: 3 },
      { a: 9, b: 4 }
    ]
  },
  { id: 5, name: 'Lv5 レベル5構図（※追って協議）', pattern: 'row1_all_then_common',
    problems: [{ a: 6, b: 2 }, { a: 6, b: 3 }, { a: 6, b: 4 }, { a: 7, b: 3 }, { a: 7, b: 4 }, { a: 8, b: 4 }]
  },
  { id: 6, name: 'Lv6 5+α から α をひく（段1ぜんぶ→残り共通）', pattern: 'row1_all_then_common',
    problems: [{ a: 7, b: 6 }, { a: 8, b: 6 }, { a: 8, b: 7 }, { a: 9, b: 6 }, { a: 9, b: 7 }, { a: 9, b: 8 }]
  },
  { id: 7, name: 'Lv7 10をまるごとひく（段1+段2の10コ）', pattern: 'ten_block_first',
    problems: (() => { const arr=[]; for(let a=11;a<=19;a++) arr.push({a,b:10}); return arr; })()
  },
  { id: 8, name: 'Lv8 借りて5をひく（段2の5コ）', pattern: 'row2_block',
    problems: [{ a: 11, b: 5 }, { a: 12, b: 5 }, { a: 13, b: 5 }, { a: 14, b: 5 }]
  },
  { id: 9, name: 'Lv9 借りないひき算（10を崩さない）', pattern: 'ones_row_only',
    problems: (() => {
      const arr=[];
      for(let a=11;a<=19;a++){
        for(let b=1;b<=9;b++){
          if(a-b>=10) arr.push({a,b});
        }
      }
      return arr;
    })()
  },
  { id: 10, name: 'Lv10 10の補数（10−B）', pattern: 'ten_block_first',
    subLevels: {
      '10-1': {
        name: 'Lv10-1 10−1〜10−5',
        problems: (() => {
          const arr=[];
          for(let b=1;b<=5;b++) arr.push({a:10,b});
          return arr;
        })()
      },
      '10-2': {
        name: 'Lv10-2 10−6〜10−9',
        problems: (() => {
          const arr=[];
          for(let b=6;b<=9;b++) arr.push({a:10,b});
          return arr;
        })()
      }
    },
    problems: []
  },
  { id: 11, name: 'Lv11 A−0（A≥6）箸休め', pattern: 'none',
    problems: (() => { const arr=[]; for(let a=6;a<=19;a++) arr.push({a,b:0}); return arr; })()
  },
  { id: 12, name: 'Lv12 「10−8+X」構図', pattern: 'ten_block_first',
    problems: (() => {
      const arr=[];
      for(let a=11;a<=17;a++) arr.push({a,b:8});
      for(let a=11;a<=18;a++) arr.push({a,b:9});
      return arr;
    })()
  },
  { id: 13, name: 'Lv13 11−2,3,4 系（段2から引く）', pattern: 'row2_block',
    problems: [{ a: 11, b: 2 }, { a: 11, b: 3 }, { a: 12, b: 3 }, { a: 11, b: 4 }, { a: 12, b: 4 }, { a: 13, b: 4 }]
  },
  { id: 14, name: 'Lv14 11−6,7 系（段1+2の10の塊から全部引く）', pattern: 'ten_block_only',
    problems: (() => {
      const arr=[];
      for(let a=11;a<=15;a++) arr.push({a,b:6});
      for(let a=11;a<=16;a++) arr.push({a,b:7});
      return arr;
    })()
  }
];

const SUB_PATTERN_BY_LV = {};
const DEFAULTS = {};
SUB_LEVELS.forEach(lv => {
  SUB_PATTERN_BY_LV[lv.id] = lv.pattern || 'common';

  if (lv.subLevels) {
    Object.entries(lv.subLevels).forEach(([subId, sub]) => {
      SUB_PATTERN_BY_LV[subId] = lv.pattern || 'common';
      DEFAULTS[subId] = sub.problems.map(p => `${p.a}-${p.b}`);
    });

    // チャレンジ系が整数Lvを参照した場合は、全サブレベルをまとめて使う
    DEFAULTS[lv.id] = Object.keys(lv.subLevels)
      .flatMap(subId => DEFAULTS[subId]);
  } else {
    DEFAULTS[lv.id] = lv.problems.map(p => `${p.a}-${p.b}`);
  }
});

// Lv15 は「きょうのちゃれんじ（設定）」枠
DEFAULTS[15] = [];


/* ===== リスト・向き ===== */
function sampleRandom100x10(){
  const all=[];
  for(let a=1;a<=10;a++){
    for(let b=1;b<=10;b++){
      all.push(`${a}+${b}`);
    }
  }
  shuffle(all);
  return all.slice(0,10);
}
function loadOrient(){
  try{ return JSON.parse(learningStorage.getItem(KEY_ORIENT)||'{}') }catch{ return {}; }
}
function saveOrient(o){
  learningStorage.setItem(KEY_ORIENT, JSON.stringify(o||{}));
}
function isLv12Random(list){
  return Array.isArray(list) && list.length===1 && list[0]===LV12_RANDOM_MARK;
}
function getList(lv){
  if(!state.lists[lv]) state.lists[lv]=loadList(lv);
  return state.lists[lv];
}
function getSelectedLevelKey(){
  if(state.selLevel===1) return state.selSubLevel;
  if(state.selLevel===10) return state.selSubLevel10;
  return state.selLevel;
}
function getSubPatternForLevel(lv){
  return SUB_PATTERN_BY_LV[lv] || 'common';
}

function makeSessionQuestions(raw, lv){
  const base = (raw || []).slice();
  const out = [];
  base.forEach(s=>{
    const m = String(s).trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if(!m) return;
    const a = parseInt(m[1],10);
    const b = parseInt(m[2],10);
    out.push({
      a, b,
      ans: a - b,
      txt: `${a} − ${b}`,
      pattern: getSubPatternForLevel(lv)
    });
  });
  shuffle(out);

  const randomCountByLevel = {
    '3': 5,
    '9': 6,
    '11': 4
  };
  const count = randomCountByLevel[String(lv)];
  return count ? out.slice(0,count) : out;
}


/* ===== ドット配置（元ロジック） ===== */
/* ===== ひき算：丸＆紐＆消し（移植） ===== */

// 1) 置く（A個） + 5そろいの段に紐
function sub_placeDots(A){
  resetGrid();
  const n = clamp(A, 0, ROW_COUNT * COL_COUNT);
  for(let i=0;i<n;i++){
    const row = Math.floor(i / COL_COUNT) + 1; // 段1から
    const col = i % COL_COUNT;
    const cell = getCell(row, col);
    if(!cell) continue;
    const dot = document.createElement('div');
    dot.className = 'dotR'; // 既存CSSの赤丸を流用
    cell.appendChild(dot);
  }
  // 紐
  for(let row=1; row<=ROW_COUNT; row++){
    let cnt=0;
    for(let col=0; col<COL_COUNT; col++){
      const cell = getCell(row,col);
      if(cell && cell.querySelector('.dotR')) cnt++;
    }
    if(cnt === COL_COUNT){
      const first = getCell(row,0);
      if(first){
        const rope = document.createElement('div');
        rope.className = 'rope-line red'; // 既存CSSを流用
        first.appendChild(rope);
      }
    }
  }
}

function sub_collectCommon(){
  const list=[];
  for(let row=ROW_COUNT; row>=1; row--){
    for(let col=COL_COUNT-1; col>=0; col--){
      const cell = getCell(row,col);
      const dot = cell ? cell.querySelector('.dotR') : null;
      if(dot) list.push({row,col,dot});
    }
  }
  return list;
}
function sub_collectRow(row){
  const list=[];
  for(let col=COL_COUNT-1; col>=0; col--){
    const cell = getCell(row,col);
    const dot = cell ? cell.querySelector('.dotR') : null;
    if(dot) list.push({row,col,dot});
  }
  return list;
}

function sub_makeEraseOrder(pattern){
  const common = sub_collectCommon();

  if(pattern === 'common') return common;

  if(pattern === 'row1_block'){
    const row1 = sub_collectRow(1);
    const rest = common.filter(p=>p.row!==1);
    return row1.concat(rest);
  }
  if(pattern === 'row2_block'){
    const row2 = sub_collectRow(2);
    const rest = common.filter(p=>p.row!==2);
    return row2.concat(rest);
  }
  if(pattern === 'row1_all_then_common'){
    const row1 = sub_collectRow(1);
    const rest = common.filter(p=>p.row!==1);
    return row1.concat(rest);
  }
  if(pattern === 'ten_block_first'){
    const row2 = sub_collectRow(2);
    const row1 = sub_collectRow(1);
    const rest = common.filter(p=>p.row!==1 && p.row!==2);
    return row2.concat(row1, rest);
  }
  if(pattern === 'ones_row_only'){
    const ones = common.filter(p=>p.row>=3);
    const rest = common.filter(p=>p.row<3);
    return ones.concat(rest);
  }
  if(pattern === 'ten_block_only'){
    const ten = common.filter(p=>p.row===1 || p.row===2);
    const rest = common.filter(p=>p.row!==1 && p.row!==2);
    return ten.concat(rest);
  }
  if(pattern === 'none'){
    return [];
  }
  return common;
}

// ピカッ → 紐を先に消す → 丸を消す（トークンで古いタイマー無効化）
function sub_flashAndErase(dots, token){
  if(!dots.length) return;
  const rowsToCheck = new Set();

  dots.forEach(dot=>{
    dot.classList.add('flash-erase');
    const cell = dot.parentElement;
    const r = cell && cell.dataset ? parseInt(cell.dataset.row,10) : null;
    if(r) rowsToCheck.add(r);
  });

  const ANIM_MS = 600;

  // 紐だけ先に消す
  setTimeout(()=>{
    if(token !== qToken) return;
    rowsToCheck.forEach(row=>{
      const ropeCell = getCell(row,0);
      if(!ropeCell) return;
      const rope = ropeCell.querySelector('.rope-line.red');
      if(rope) rope.remove();
    });
  }, ANIM_MS * 0.8);

  // 丸を消す
  setTimeout(()=>{
    if(token !== qToken) return;
    dots.forEach(dot=> dot?.remove());
  }, ANIM_MS + 20);
}

function renderSubQuestion(A, B, pattern, showMode, token){
  // showMode互換（枠はそのまま）
  if(showMode === 'none' || showMode === 'gridOnly'){
    resetGrid();
    return;
  }

  sub_placeDots(A);
  // 11以上の被減数では、下2段（5+5）を10のまとまりとして囲む。
  if(A>=11) document.getElementById('grid25')?.classList.add('ten-frame');

  if(B<=0) return;

  const order = sub_makeEraseOrder(pattern);
  const targets = order.slice(0, B).map(p=>p.dot).filter(Boolean);

  setTimeout(()=>{
    if(token !== qToken) return;
    sub_flashAndErase(targets, token);
  }, 600);

  if(showMode === 'timedBoth'){
    setTimeout(()=>{
      if(token !== qToken) return;
      resetGrid();
    }, TIMED_BOTH_DURATION_MS);
  }
}

function isLevel5BasePattern(a, b){
  const s = Math.min(a,b), l = Math.max(a,b);
  return (
    (s===2 && l===4) ||
    (s===3 && l===3) ||
    (s===3 && l===4) ||
    (s===4 && l===4)
  );
}
function applyLevel5Pattern(rows, baseRow, va, vb, colorA, colorB){
  const pair = [
    {v:va, color:colorA},
    {v:vb, color:colorB}
  ].sort((p,q)=>p.v - q.v);
  const small = pair[0];
  const big   = pair[1];
  const r1 = baseRow;
  const r2 = baseRow + 1;
  if(!rows[r1]) rows[r1] = [];
  if(!rows[r2]) rows[r2] = [];
  if(small.v===2 && big.v===4){
    rows[r1].push(...Array(1).fill(small.color));
    rows[r1].push(...Array(4).fill(big.color));
    rows[r2].push(small.color);
  }else if(small.v===3 && big.v===3){
    rows[r1].push(...Array(2).fill(small.color));
    rows[r1].push(...Array(3).fill(big.color));
    rows[r2].push(small.color);
  }else if(small.v===3 && big.v===4){
    rows[r1].push(small.color);
    rows[r1].push(...Array(4).fill(big.color));
    rows[r2].push(...Array(2).fill(small.color));
  }else if(small.v===4 && big.v===4){
    rows[r1].push(small.color);
    rows[r1].push(...Array(4).fill(big.color));
    rows[r2].push(...Array(3).fill(small.color));
  }
}
function fillSimple(rows, baseRow, redCnt, blueCnt){
  let r = baseRow;
  let rc = redCnt;
  let bc = blueCnt;
  while(rc>0 || bc>0){
    if(r>ROW_COUNT) break;
    if(!rows[r]) rows[r]=[];
    const rowArr = rows[r];
    let cap = COL_COUNT - rowArr.length;
    if(cap<=0){ r++; continue; }
    if(rc>0){
      const take = Math.min(rc, cap);
      rowArr.push(...Array(take).fill('R'));
      rc -= take;
      cap -= take;
    }
    if(cap>0 && bc>0){
      const take = Math.min(bc, cap);
      rowArr.push(...Array(take).fill('B'));
      bc -= take;
    }
    r++;
  }
}
function buildRowsFor(a, b){
  const rows = {};
  let A = a;
  let B = b;

  if(A<=4 && B<=4 && isLevel5BasePattern(A,B)){
    applyLevel5Pattern(rows, 1, A, B, 'R','B');
    return rows;
  }

  if( (A===5 && B>=6 && B<=9) || (B===5 && A>=6 && A<=9) ){
    if(A===5){
      rows[1] = Array(5).fill('R');
      A = 0;
    }else{
      rows[1] = Array(5).fill('B');
      B = 0;
    }
    const extraRows = buildRowsForRest(A,B,2);
    for(const r in extraRows){
      const rr = Number(r);
      if(!rows[rr]) rows[rr]=[];
      rows[rr].push(...extraRows[rr]);
    }
    return rows;
  }
  const restRows = buildRowsForRest(A,B,1);
  return restRows;
}
function buildRowsForRest(a, b, baseRow){
  const rows = {};
  let A = a;
  let B = b;

  function placeTen(value, color){
    if(value !== 10) return 0;
    if((color === 'R' && B === 5) || (color === 'B' && A === 5)){
      let r1 = baseRow;
      if(!rows[r1]) rows[r1]=[];
      let r2 = r1+1;
      if(r2>ROW_COUNT) return 0;
      if(!rows[r2]) rows[r2]=[];
      rows[r1].push(...Array(5).fill(color));
      rows[r2].push(...Array(5).fill(color));
      const r3 = r2+1;
      if(r3<=ROW_COUNT){
        if(!rows[r3]) rows[r3]=[];
        const otherColor = (color === 'R') ? 'B' : 'R';
        rows[r3].push(...Array(5).fill(otherColor));
        if(color === 'R') B -= 5;
        else A -= 5;
      }
      return 10;
    }
    let r1 = baseRow;
    while(r1 <= ROW_COUNT && rows[r1] && rows[r1].length>0){
      r1++;
    }
    if(r1 > ROW_COUNT) return 0;
    let r2 = r1+1;
    if(r2>ROW_COUNT) return 0;
    if(!rows[r1]) rows[r1]=[];
    if(!rows[r2]) rows[r2]=[];
    rows[r1].push(...Array(5).fill(color));
    rows[r2].push(...Array(5).fill(color));
    return 10;
  }

  if(A===10){
    const used = placeTen(A,'R');
    A -= used;
  }
  if(B===10){
    const used = placeTen(B,'B');
    B -= used;
  }

  let rowBase = baseRow;
  for(let r=baseRow; r<=ROW_COUNT; r++){
    if(rows[r] && rows[r].length>0){
      rowBase = r + 1;
    }
  }
  if(rowBase > ROW_COUNT) rowBase = ROW_COUNT;

  const aHas5 = A>=5;
  const bHas5 = B>=5;

  if(aHas5 && bHas5){
    let aRem = A-5;
    let bRem = B-5;
    const r1 = rowBase;
    const r2 = rowBase+1;
    if(!rows[r1]) rows[r1]=[];
    if(!rows[r2]) rows[r2]=[];
    rows[r1].push(...Array(5).fill('R'));
    rows[r2].push(...Array(5).fill('B'));
    if(aRem>=0 && bRem>=0 && aRem<=4 && bRem<=4 && isLevel5BasePattern(aRem,bRem)){
      applyLevel5Pattern(rows, rowBase+2, aRem, bRem, 'R','B');
    }else{
      fillSimple(rows, rowBase+2, aRem, bRem);
    }
    return rows;
  }
  if(aHas5 || bHas5){
    const r1 = rowBase;
    if(!rows[r1]) rows[r1]=[];
    let aRem = A;
    let bRem = B;
    if(aHas5){
      rows[r1].push(...Array(5).fill('R'));
      aRem -= 5;
    }else{
      rows[r1].push(...Array(5).fill('B'));
      bRem -= 5;
    }
    const rrA = Math.max(aRem,0);
    const rrB = Math.max(bRem,0);
    if(rrA<=4 && rrB<=4 && isLevel5BasePattern(rrA,rrB)){
      applyLevel5Pattern(rows, rowBase+1, rrA, rrB, 'R','B');
    }else{
      fillSimple(rows, rowBase+1, rrA, rrB);
    }
    return rows;
  }
  fillSimple(rows, rowBase, A, B);
  return rows;
}

/* ===== ドット描画 ===== */
function animateDots(a,b,token,mode='both',groupGapMs=600){
  resetGrid();
  const host=document.getElementById('grid25');
  if(!host) return;

  if(mode==='none'){
    host.classList.add('nodots');
    return;
  }
  host.classList.remove('nodots');

  if(mode==='gridOnly'){
    resetGrid();
    host.classList.remove('nodots');
    return;
  }

  const rows = buildRowsFor(a,b);

  for(let row=1; row<=ROW_COUNT; row++){
    const arr = rows[row] || [];
    for(let col=0; col<arr.length && col<COL_COUNT; col++){
      const color = arr[col];
      const cell = getCell(row, col);
      if(!cell) continue;
      const dot = document.createElement('div');
      dot.className = (color==='R' ? 'dotR' : 'dotB') + ' dotAnim';
      dot.style.animationDelay = (color === 'B' ? groupGapMs : 0) + 'ms';
      cell.appendChild(dot);
    }
  }

  for(let row=1; row<=ROW_COUNT; row++){
    const arr = rows[row] || [];
    if(arr.length < 5) continue;
    const firstColor = arr[0];
    let allSame = true;
    for(let i=0;i<5;i++){
      if(arr[i] !== firstColor){ allSame=false; break; }
    }
    if(!allSame) continue;
    const baseCell = getCell(row, 0);
    if(!baseCell) continue;
    const rope = document.createElement('div');
    rope.className = 'rope-line ' + (firstColor === 'R' ? 'red' : 'blue') + ' dotAnim';
    rope.style.animationDelay = (firstColor === 'B' ? groupGapMs : 0) + 'ms';
    baseCell.appendChild(rope);
  }

  if(mode === 'timedBoth'){
    setTimeout(()=>{
      if(token===qToken) resetGrid();
    }, TIMED_BOTH_DURATION_MS);
  }
}

function flashRightDots(a,b,token,delayMs,durationMs){
  const host = document.getElementById('grid25');
  if(!host) return;
  host.classList.remove('nodots');
  const cells = host.querySelectorAll('.cell');
  let pos = 0;
  const advance = (n)=>{ pos += n; };

  setTimeout(()=>{
    if(token!==qToken) return;
    advance(a);
    for(let j=0;j<b;j++){
      const idx = orderIdx[pos++] ?? null;
      if(idx==null) break;
      const dot = document.createElement('div');
      dot.className = 'dotB dotAnim';
      dot.style.animationDelay = '0ms';
      cells[idx].appendChild(dot);
      setTimeout(()=>{
        if(token===qToken && dot.parentNode){
          dot.parentNode.removeChild(dot);
        }
      }, durationMs);
    }
  }, delayMs);
}

/* ===== 入力パッド ===== */
function onAnswerInputUpdated(){
  if(!state.current || state.justJudged) return;
  const ans = state.current.ans;
  const num = Number(state.input);
  if(state.input==='') return;
  if(!Number.isNaN(num) && num===ans){
    judgeIfReady(true);
    return;
  }
  const needDigits = String(ans).length;
  if(state.input.length >= needDigits){
    judgeIfReady(false);
  }
}
function buildMiniPad(){
  const host=document.getElementById('mini-pad');
  if(!host) return;
  host.innerHTML='';
  const keys=['1','2','3','4','5','6','7','8','9','0','⌫'];
  keys.forEach(k=>{
    const b=document.createElement('button');
    b.className='btn mini';
    b.textContent=k;
    b.onclick=()=>{
      if(k==='⌫'){
        state.input = state.input.slice(0,-1);
      }else{
        if(state.input.length>=2) state.input='';
        state.input += k;
      }
      document.getElementById('answerInline').textContent = state.input;
      onAnswerInputUpdated();
    };
    host.appendChild(b);
  });
}
window.addEventListener('keydown',(e)=>{
  if(!state.inGame || state.justJudged) return;
  const k=e.key;
  if(k>='0' && k<='9'){
    if(state.input.length>=2) state.input='';
    state.input += k;
    document.getElementById('answerInline').textContent = state.input;
    onAnswerInputUpdated();
  }else if(k==='Backspace'){
    state.input = state.input.slice(0,-1);
    document.getElementById('answerInline').textContent = state.input;
    onAnswerInputUpdated();
  }
},{passive:true});

/* ===== 出題＆読み上げ ===== */
function numJa(n){
  const map=[
    "れい","いち","に","さん","よん","ご","ろく","なな","はち","きゅう","じゅう",
    "じゅういち","じゅうに","じゅうさん","じゅうよん","じゅうご","じゅうろく","じゅうなな","じゅうはち","じゅうきゅう","にじゅう"
  ];
  return (n>=0&&n<=20)?map[n]:String(n);
}
async function presentWithTTS(q, token){
  if(token!==state.ttsToken||!state.inGame||location.hash!=='#quiz')return;
  await speakJa(numJa(q.a)+'、ひく、'+numJa(q.b)+'、わ？',1.12);
}

/* ===== 今日のチャレンジ：パターン ===== */
function planChallenge(baseLevel, attempt){
  const baseKey = normalizeChallengeMaxKey(baseLevel);
  let problemLv = baseKey;
  let showMode  = 'both';
  let rightFlash = null;

  if (attempt===1){
    problemLv = baseKey;
    showMode  = 'both';
  }else if (attempt===2){
    problemLv = baseKey;
    showMode  = 'timedBoth';
  }else if (attempt===3){
    problemLv = baseKey;
    showMode  = 'gridOnly';
  }else if (attempt===4){
    problemLv = challengeLevelBefore(baseKey,1);
    showMode  = 'both';
  }else if (attempt===5 || attempt===6){
    problemLv = challengeLevelBefore(baseKey,1);
    showMode  = 'none';
  }else{
    problemLv = challengeLevelBefore(baseKey,attempt-5);
    showMode  = 'none';
  }

  const qs = makeSessionQuestions(getList(problemLv), problemLv);
  return qs.map(q=>({
    ...q,
    showMode,
    rightFlash,
    problemLv
  }));
}
function inferProblemLevelForAttempt(baseLv, attempt){
  const baseKey = normalizeChallengeMaxKey(baseLv);
  if (attempt<=3) return baseKey;
  if (attempt===4 || attempt===5 || attempt===6) return challengeLevelBefore(baseKey,1);
  return challengeLevelBefore(baseKey,attempt-5);
}

/* ===== STRONG 用プール（v06: minLv〜maxLv） ===== */
function collectStrongPool(minLv, maxLv){
  const map = new Map(); // key: "a-b"
  challengeLevelRange(minLv,maxLv).forEach(lv=>{
    const list = getList(lv);
    list.forEach(s=>{
      const m = String(s).trim().match(/^(\d+)\s*-\s*(\d+)$/);
      if(!m) return;
      const a = parseInt(m[1],10);
      const b = parseInt(m[2],10);
      const key = `${a}-${b}`;
      if(!map.has(key)) map.set(key, { a, b, lv });
    });
  });
  return Array.from(map.entries()).map(([key,info])=>({
    key,
    a: info.a,
    b: info.b,
    lv: info.lv
  }));
}
                  
/* ===== 進行 ===== */
let qToken = 0;

/* ===== 10円ゲット演出（10回クリア） =====
   v07: render() が最初に closeYenReward() を呼んでも落ちないよう
   初期化より前に定義しておく
*/
let rewardSparkleTimer = null;

function spawnDiamondSparkle(){
  const overlay = document.getElementById('yenReward');
  if(!overlay) return;

  const s = document.createElement('div');
  s.className = 'diamond-sparkle';

  const x = 5 + Math.random() * 90;
  const y = 5 + Math.random() * 90;
  s.style.left = x + '%';
  s.style.top  = y + '%';

  overlay.appendChild(s);
  s.addEventListener('animationend', () => s.remove());
}

function startRewardSparkles(){
  if(rewardSparkleTimer) return;
  for(let i=0;i<12;i++){
    setTimeout(spawnDiamondSparkle, i*90);
  }
  rewardSparkleTimer = setInterval(spawnDiamondSparkle, 220);
}

function stopRewardSparkles(){
  if(rewardSparkleTimer){
    clearInterval(rewardSparkleTimer);
    rewardSparkleTimer = null;
  }
  const overlay = document.getElementById('yenReward');
  if(overlay){
    overlay.querySelectorAll('.diamond-sparkle').forEach(el=>el.remove());
  }
}

function openYenReward(){
  const overlay = document.getElementById('yenReward');
  if(!overlay) return;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  startRewardSparkles();
}

function closeYenReward(){
  const overlay = document.getElementById('yenReward');
  if(!overlay) return;
  stopRewardSparkles();
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden','true');
}
/* ===== 復習完了（花火）オーバーレイ（グローバル） ===== */
let reviewFireworkTimer = null;

function spawnReviewFirework(){
  const reviewOverlay = document.getElementById('reviewOverlay');
  if(!reviewOverlay) return;

  const fw = document.createElement('div');
  fw.className = 'review-firework';

  const x = 10 + Math.random() * 80;  // 10〜90%
  const y = 5  + Math.random() * 55;  // 5〜60%
  fw.style.left = x + '%';
  fw.style.top  = y + '%';

  const core = document.createElement('div');
  core.className = 'review-firework-core';
  fw.appendChild(core);

  const particles = 18;
  const baseHue = Math.floor(260 + Math.random()*80); // 青〜ピンク系
  const sizeClass = Math.random() < 0.5 ? 'small' : 'big';

  for(let i=0;i<particles;i++){
    const p = document.createElement('div');
    p.className = 'review-firework-particle ' + sizeClass;

    const angle = (360 / particles) * i;
    const hue = (baseHue + i*4) % 360;

    p.style.transform = 'rotate(' + angle + 'deg)';
    p.style.background = 'linear-gradient(to bottom, ' +
      'rgba(255,255,255,1) 0%, ' +
      'hsla(' + hue + ',100%,80%,1) 40%, ' +
      'hsla(' + hue + ',100%,50%,0) 100%)';

    fw.appendChild(p);
  }

  reviewOverlay.appendChild(fw);

  // ★ 要素自体には animation が無いので、確実に片付ける
  setTimeout(()=>{ fw.remove(); }, 1100);
}

function startReviewFireworks(){
  if(reviewFireworkTimer) return;
  for(let i=0;i<10;i++){
    setTimeout(spawnReviewFirework, i * 120);
  }
  reviewFireworkTimer = setInterval(spawnReviewFirework, 550);
}

function stopReviewFireworks(){
  if(reviewFireworkTimer){
    clearInterval(reviewFireworkTimer);
    reviewFireworkTimer = null;
  }
  const overlay = document.getElementById('reviewOverlay');
  if(overlay){
    overlay.querySelectorAll('.review-firework').forEach(el=>el.remove());
  }
}

function openReviewComplete(){
  const overlay = document.getElementById('reviewOverlay');
  if(!overlay) return;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden','false');
  startReviewFireworks();
}

function closeReviewComplete(){
  const overlay = document.getElementById('reviewOverlay');
  if(!overlay) return;
  stopReviewFireworks();
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden','true');
}


async function startFlow(kind){ // 'normal' | 'challenge'
  const now=Date.now();
  if(state.starting || state.inGame || now < state.startGuardUntil) return;
  if(!syncCanStart())return;
  state.starting=true;
  state.startGuardUntil=now+800;
  const startEpoch=++quizEpoch, originalAccount=syncAccount, originalPage=location.hash;
  const chosenLevel={selLevel:state.selLevel,selSubLevel:state.selSubLevel,selSubLevel10:state.selSubLevel10};
  cancelSpeech(false);stopBgm();startBgm(); // user-gesture audio activation
  if(syncAccount && !await syncNow(false)){
    if(startEpoch===quizEpoch){state.starting=false;stopBgm();alert('メニューの「ログイン・同期」で同期を確認してください。');}return;
  }
  if(startEpoch!==quizEpoch || originalAccount!==syncAccount || originalPage!==location.hash){state.starting=false;stopBgm();return;}
  if(kind==='challenge'){state.selLevel=15;saveSelLevel();}
  else {Object.assign(state,chosenLevel);if(state.selLevel===15)state.selLevel=1;saveSelLevel();saveSelSubLevel();saveSelSubLevel10();}

 
  
  // ★ CLEARオーバーレイが出ていたら閉じてからスタート
  const overlay = document.getElementById('clearOverlay');
  if (overlay) overlay.style.display = 'none';

  state.lastFlowKind = kind;
state.retryPhase = null;

  const btnStart=document.getElementById('btn-start');
  const btnCh=document.getElementById('btn-challenge');
  const btnLv=document.getElementById('btn-start-level');
  if(kind==='normal' && btnLv) btnLv.setAttribute('disabled','');
  if(kind==='challenge' && btnStart) btnStart.setAttribute('disabled','');

  try{
    cancelSpeech();
    state.inGame=false;
    navigate('#quiz');
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    if(startEpoch!==quizEpoch || originalAccount!==syncAccount || location.hash!=='#quiz'){state.starting=false;stopBgm();return;}

    buildGrid();
    resetGrid();
    buildMiniPad();
    document.getElementById('exprL').textContent='';
    document.getElementById('answerInline').textContent='';

    if(kind==='challenge'){
      const mode = state.challengeMode || 'normal';
      if(mode === 'super'){
        startQuizSuper();
      }else if(mode === 'special'){
        startQuizSpecial();
      }else if(mode === 'strong'){
        startQuizStrong();
      }else{
        startQuizChallenge();
      }
    }else{
      startQuiz();
    }

    setTimeout(()=>{ if(startEpoch===quizEpoch)state.starting=false; }, 1200);
  } finally {
    if(btnStart) btnStart.removeAttribute('disabled');
    if(btnCh) btnCh.removeAttribute('disabled');
    if(btnLv) btnLv.removeAttribute('disabled');
  }
}

/* レベル別開始 */
function startQuiz(){
  cancelSpeech();
  const levelKey = getSelectedLevelKey();
  const list=getList(levelKey);
  const baseQs = makeSessionQuestions(list, levelKey);
  const showMode = state.levelDotsOn ? 'both' : 'none';
  state.questions = baseQs.map(q=>({
    ...q,
    showMode,
    rightFlash:null,
    problemLv: levelKey
  }));
  state.idx=-1;
  state.wrongCnt=0;
  state.input='';
  state.current=null;
  state.times=[];
  state.qStart=0;
  state.inGame=true;
  state.sessionMeta=null;
  countdownRun(nextQuestion);
}

/* きょうのチャレンジ（通常） */
function startQuizChallenge(){
  cancelSpeech();
  const baseLv = normalizeChallengeMaxKey(state.l13Base||'12');
  const totalCount = peekTodayCount();
  const attemptRaw = totalCount + 1;
  const startFrom  = getStartFrom();

  let stage = getStage();
  if(!stage){
    stage = Math.max(startFrom, attemptRaw);
  }
  const attempt = stage;

  state.questions = planChallenge(baseLv, attempt);
  state.idx=-1;
  state.wrongCnt=0;
  state.input='';
  state.current=null;
  state.times=[];
  state.qStart=0;
  state.inGame=true;
  state.sessionMeta={
    isChallenge:true,
    mode:'normal',
    baseLv,
    attempt,
    problemLv: inferProblemLevelForAttempt(baseLv, attempt),
    startedAt: Date.now()
  };
  countdownRun(nextQuestion);
}

/* SUPERモード */
function startQuizSuper(){
  cancelSpeech();
  const baseLv = normalizeChallengeMaxKey(state.l13Base||'12');
  const levels = challengeLevelsThrough(baseLv);
  const stage = getSuperStage();
  const problemLv = levels[stage % levels.length] || '1-1';

  const list = getList(problemLv);
  const baseQs = makeSessionQuestions(list, problemLv);

  state.questions = baseQs.map(q=>({
    ...q,
    showMode:'none',
    rightFlash:null,
    problemLv
  }));
  state.idx=-1;
  state.wrongCnt=0;
  state.input='';
  state.current=null;
  state.times=[];
  state.qStart=0;
  state.inGame=true;
  state.sessionMeta={
    isChallenge:true,
    mode:'super',
    baseLv,
    stage,
    problemLv
  };
  countdownRun(nextQuestion);
}

/* SPECIAL モード */
function startQuizSpecial(){
  cancelSpeech();
  const baseLv = normalizeChallengeMaxKey(state.l13Base||'12');
  const plan = (state.specialPlan || []).filter(p=>p && p.lv);
  const active = plan.length ? plan : [{lv:baseLv, mask:'dots'}];
  const stage = getSpecialStage();
  const idx = stage % active.length;
  const conf = active[idx] || {lv:baseLv, mask:'dots'};

  const lv = normalizeProblemLevelKey(conf.lv || baseLv,baseLv);
  const list = getList(lv);
  const baseQs = makeSessionQuestions(list, lv);

  const mask = conf.mask || 'dots';
  const showMode = (mask === 'dots') ? 'both' : 'none';

  state.questions = baseQs.map(q=>({
    ...q,
    showMode,
    rightFlash:null,
    problemLv:lv
  }));
  state.idx=-1;
  state.wrongCnt=0;
  state.input='';
  state.current=null;
  state.times=[];
  state.qStart=0;
  state.inGame=true;
  state.sessionMeta={
    isChallenge:true,
    mode:'special',
    baseLv,
    stage,
    problemLv: lv,
    mask: showMode
  };
  countdownRun(nextQuestion);
}

/* STRONG モード（v06: minLv〜baseLv） */
function startQuizStrong(){
  cancelSpeech();

  const baseLv = normalizeChallengeMaxKey(state.l13Base||'12');
  const maxIdx = challengeLevelIndex(baseLv,'max');
  const rawMin = normalizeChallengeMinKey(state.strongMin||'1-1');
  const minLv  = CHALLENGE_LEVEL_KEYS[
    Math.min(challengeLevelIndex(rawMin,'min'),maxIdx)
  ];

  const pool = collectStrongPool(minLv, baseLv);
  if(!pool.length){
    alert('STRONG用の問題がありません');
    startQuizChallenge();
    return;
  }

 let strongState = loadStrongState();
const phase = 0;

  const done = strongState.done || {};
let candidates = pool.filter(p => !done[p.key]);

  if(!candidates.length){
strongState = { phase: 0, done:{} };
    candidates = pool.slice();
  }

  shuffle(candidates);
  const pick = candidates.slice(0,6);

pick.forEach(p => { strongState.done[p.key] = true; });
  saveStrongState(strongState);

  const coreQs = pick.map(p=>{
 const a = p.a;
const b = p.b;
    return {
      a,
      b,
     ans: a-b,
      txt: `${a} − ${b}`,
      pattern: getSubPatternForLevel(p.lv),
      showMode:'none',
      rightFlash:null,
      problemLv:p.lv
    };
  });

  const wrongQs=[];
  (state.wrong || []).slice(0,2).forEach(w=>{
const m = String(w.q||'').match(/^(\d+)\s*-\s*(\d+)$/);
    if(!m) return;
    const a = parseInt(m[1],10);
    const b = parseInt(m[2],10);    wrongQs.push({
      a,b,
      ans:a-b,
     txt:`${a} − ${b}`,
      pattern: getSubPatternForLevel(null),
      showMode:'none',
      rightFlash:null,
      problemLv:null
    });
  });

  state.questions = wrongQs.concat(coreQs);
  state.idx=-1;
  state.wrongCnt=0;
  state.input='';
  state.current=null;
  state.times=[];
  state.qStart=0;
  state.inGame=true;
  state.sessionMeta={
    isChallenge:true,
    mode:'strong',
    baseLv,
    minLv,
    phase,
    problemLv:null
  };
  countdownRun(nextQuestion);
}

function stopQuiz(){
  cancelSpeech();
  state.inGame=false;
  state.starting=false;
  navigate('#home');
}
window.stopQuiz = stopQuiz;

/* カウントダウン */
function countdownRun(cb){
  const el=document.getElementById('countdown');
  let i=0;
  const seq=["3","2","1","スタート！"];
  const epoch=quizEpoch;
  const tick=()=>{
    if(epoch!==quizEpoch||!state.inGame||location.hash!=='#quiz')return;
    el.textContent=seq[i];
    playBeep(600,150,'sine',0.05);
    i++;
    if(i<seq.length) setTimeout(tick,420);
    else setTimeout(()=>{
      if(epoch!==quizEpoch||!state.inGame||location.hash!=='#quiz')return;
      el.textContent='';
      cb&&cb();
    },140);
  };
  tick();
}

/* CLEAR タイム表示用：05秒03 */
function formatClearTime(avg){
  const totalCs = Math.round(avg*100);
  const s = Math.floor(totalCs/100);
  const cs = totalCs%100;
  return `${String(s).padStart(2,'0')}秒${String(cs).padStart(2,'0')}`;
}

/* 星数更新（0〜3） */
function setStarCount(count){
  const stars = document.querySelectorAll('.clear-star');
  stars.forEach((svg, i) => {
    const isFilled = i === 1
      ? (count>=2)
      : (i===0 ? count>=1 : count>=3);
    svg.classList.toggle('filled', isFilled);
    svg.classList.toggle('empty', !isFilled);
  });
}
/* ===== 復習完了（1周目完了）判定 ===== */
function shouldShowReviewComplete(meta){
  if(!meta || !meta.isChallenge) return false;

  // 今日のチャレンジ：最初のサブレベル1-1をクリアしたら
  if(meta.mode === 'normal'){
    return (String(meta.problemLv) === '1-1');
  }

  // SUPER：Max(=baseLv) をクリアしたら（次が1に戻る前）
  if(meta.mode === 'super'){
    return (meta.problemLv === meta.baseLv);
  }

  // STRONG：苦手対策モードが終わったら（=1セッション終了時）
  if(meta.mode === 'strong'){
    return true;
  }

  // SPECIAL：設定したレベルを全部やり切ったら（次が先頭に戻る前）
  if(meta.mode === 'special'){
    const baseLv = normalizeChallengeMaxKey(meta.baseLv || state.l13Base || '12');
    const plan = (state.specialPlan || []).filter(p=>p && p.lv);
    const active = plan.length ? plan : [{lv:baseLv, mask:'dots'}];
    const len = active.length || 1;
    if(len <= 1) return false;   // ★ 1件だけなら毎回出るのを抑止
    const idx = (meta.stage || 0) % len;
    return (idx === len - 1);
  }

  return false;
}

/* 次の問題 */
async function nextQuestion(){
  if(!state.inGame || location.hash!=='#quiz')return;
  resetGrid();
  state.justJudged=false;
  state.idx++;

  // 終了
  if(state.idx>=state.questions.length){
    const avg = state.times.length
      ? state.times.reduce((a,b)=>a+b,0)/state.times.length
      : 0;
    showPerformance(avg);

    const meta = state.sessionMeta || {};
const shouldShowReview = shouldShowReviewComplete(meta);
    // 10回ボーナス判定（モード別）
    const bonusVoice = async()=>{
      openYenReward();
      await speakJa('１０かい クリア！ １０えん ゲット！！', 1.05);
    };

    if(meta.mode === 'super'){
      const run = (meta.stage||0) + 1;
      setSuperStage((meta.stage||0)+1);
      const d = new Date();
      const starsTxt=document.getElementById('star-line').textContent;
      const stars=(starsTxt.match(/★/g)||[]).length;
      pushLog({
        dateStr: fmtDateJP_mmdd(d),
        ordinal: null,
        baseLv: meta.baseLv || null,
        problemLv: meta.problemLv || null,
        mask: 'なし',
        stars,
        avgTime: avg,
        wrongs: []
      });
      if(run % 10 === 0) (async()=>{ await bonusVoice(); })();

    }else if(meta.mode === 'special'){
      const run = (meta.stage||0) + 1;
      setSpecialStage((meta.stage||0)+1);
      const d = new Date();
      const starsTxt=document.getElementById('star-line').textContent;
      const stars=(starsTxt.match(/★/g)||[]).length;
      pushLog({
        dateStr: fmtDateJP_mmdd(d),
        ordinal: null,
        baseLv: meta.baseLv || null,
        problemLv: meta.problemLv || null,
        mask: modeLabelForLog(meta.mask || 'both', null),
        stars,
        avgTime: avg,
        wrongs: []
      });
      if(run % 10 === 0) (async()=>{ await bonusVoice(); })();

    }else if(meta.mode === 'strong'){
      const run = getStrongRuns() + 1;
      setStrongRuns(run);
      const d = new Date();
      const starsTxt=document.getElementById('star-line').textContent;
      const stars=(starsTxt.match(/★/g)||[]).length;
      pushLog({
        dateStr: fmtDateJP_mmdd(d),
        ordinal: null,
        baseLv: meta.baseLv || null,
        problemLv: null,
        mask: 'なし(STRONG)',
        stars,
        avgTime: avg,
        wrongs: []
      });
      if(run % 10 === 0) (async()=>{ await bonusVoice(); })();

    }else if(meta.isChallenge){
      // きょうのチャレンジ
const ord = incTodayCount(); // 実施回数(1,2,3...)
const uiOrd = ord + (getStartFrom() - 1); // 表示回数(startFrom込み)
      const d   = new Date();
      const starsTxt=document.getElementById('star-line').textContent;
      const stars=(starsTxt.match(/★/g)||[]).length;

      pushLog({
        dateStr: fmtDateJP_mmdd(d),
        ordinal: ord,
        baseLv: meta.baseLv || state.l13Base,
        problemLv: meta.problemLv || state.l13Base,
        mask: modeLabelForLog(state.questions[0]?.showMode, state.questions[0]?.rightFlash),
        stars,
        avgTime: avg,
        wrongs: []
      });

      const att = meta.attempt||0;
const isBonus = (uiOrd % 10 === 0);


      (async()=>{
        cancelSpeech();
        if(att===1){
          await speakJa('むずかしいけど、あせらず！',1.05);
        }else if(att===2){
          await speakJa('つぎは、まるなし！',1.05);
        }else if(att===3){
          await speakJa('ここからは かんたんパート！',1.05);
        }else if(att===4){
          await speakJa('つぎは、まるなし！',1.05);
        }
        if(isBonus){
          await bonusVoice();
        }
      })();

      const probLv = meta.problemLv || state.l13Base;
      let nextStage;
      if (String(probLv) === '1-1'){
        nextStage = 1;
      }else{
        nextStage = att + 1;
      }
      setStage(nextStage);
    }

      if(shouldShowReview) openReviewComplete(); // ★ 復習完了（花火版）
  state.inGame=false;
    navigate('#finish');
    if(syncAccount?.dirty)syncFlush();
    return;
  }

  // 出題
  state.current = state.questions[state.idx];
  state.input   = '';
  document.getElementById('exprL').textContent = state.current.txt;
  document.getElementById('answerInline').textContent = '';

  const grid = document.getElementById('grid25');
  const useDots = state.current?.showMode !== 'none';
  grid.classList.toggle('nodots', !useDots);

  const a = state.current.a;
  const b = state.current.b;
  qToken++;
  const myToken = qToken;

const pattern = state.current.pattern || getSubPatternForLevel(state.current.problemLv || 1);
renderSubQuestion(a, b, pattern, state.current.showMode, myToken);

  state.qStart = performance.now();
  state.ttsToken++;
  presentWithTTS(state.current, state.ttsToken);
}

function replayCurrentQuestion(showMode){
  if(!state.current) return;

  cancelSpeech();

  resetGrid();
  state.input = '';
  state.justJudged = false;

  // 同じ問題のまま、マスあり / マスなし だけ切り替える
  state.current = {
    ...state.current,
    showMode
  };

  document.getElementById('exprL').textContent = state.current.txt;
  document.getElementById('answerInline').textContent = '';

  const grid = document.getElementById('grid25');
  const useDots = state.current?.showMode !== 'none';
  grid.classList.toggle('nodots', !useDots);

  const a = state.current.a;
  const b = state.current.b;

  qToken++;
  const myToken = qToken;

  const pattern = state.current.pattern || getSubPatternForLevel(state.current.problemLv || 1);
  renderSubQuestion(a, b, pattern, state.current.showMode, myToken);

  state.qStart = performance.now();
  state.ttsToken++;
  presentWithTTS(state.current, state.ttsToken);
}

/* 判定 */
function judgeIfReady(isCorrect){
  if(!state.inGame || location.hash!=='#quiz' || !state.current || state.justJudged) return;
  const epoch=quizEpoch;
  state.justJudged = true;

  if(state.qStart){
    const dt = (performance.now() - state.qStart) / 1000;

    // マスあり救済中の正解はタイムに入れない。
    // 通常正解 or 最終マスなし正解だけタイムに入れる。
    if(isCorrect && state.retryPhase !== 'dots'){
      state.times.push(dt);
    }
  }

  if(isCorrect){
    cancelSpeech();
    soundCorrect();

    // 間違えた後の「マスあり」に正解した
    // → 同じ問題を「マスなし」で出す
    if(state.retryPhase === 'dots'){
      setTimeout(()=>{
        if(epoch!==quizEpoch||!state.inGame||location.hash!=='#quiz')return;
        state.retryPhase = 'none';
        replayCurrentQuestion('none');
      }, 220);
      return;
    }

    // 救済後の「マスなし」に正解した
    // → 次の問題へ進む
    if(state.retryPhase === 'none'){
      state.retryPhase = null;
      setTimeout(()=>{if(epoch===quizEpoch)nextQuestion();}, 120);
      return;
    }

    // 通常問題に正解した
    // → 普通に次の問題へ進む
    setTimeout(()=>{if(epoch===quizEpoch)nextQuestion();}, 120);
    return;
  }

  // 不正解
  cancelSpeech();
  soundWrong();

  const correctAns = state.current.ans;

  state.wrongCnt++;
  state.wrong.unshift({
    q: `${state.current.a}-${state.current.b}`,
    a: correctAns,
    ts: Date.now()
  });

  if(state.wrong.length > 30) state.wrong.length = 30;
  saveWrong();

  // ここではもう強制終了しない。
  // 間違えたら、同じ問題をマスありで出し直す。
  setTimeout(()=>{
    if(epoch!==quizEpoch||!state.inGame||location.hash!=='#quiz')return;
    state.retryPhase = 'dots';
    replayCurrentQuestion('both');
  }, 450);
}


/* 成績 */
function showPerformance(avg){
  const avgEl=document.getElementById('avg-time');
  if(avgEl) avgEl.textContent = avg.toFixed(2);

  let s=0;
  if(avg<=STAR_THRESH.three)s=3;
  else if(avg<=STAR_THRESH.two)s=2;
  else if(avg<=STAR_THRESH.one)s=1;

  const line=document.getElementById('star-line');
  if(line) line.textContent='★'.repeat(s)+'☆'.repeat(3-s);

  const note=document.getElementById('challenge-note');
  if(note) note.textContent='';

  // CLEAR オーバーレイへ反映
  const clearTimeEl = document.getElementById('clearTime');
  if(clearTimeEl) clearTimeEl.textContent = formatClearTime(avg);
  setStarCount(s);

  // ★ v06: 何回目表示
  const roundEl = document.getElementById('clearRound');
  if(roundEl){
    const meta = state.sessionMeta || {};
    let roundTxt = '';
    if(meta.mode === 'super') roundTxt = `${(meta.stage||0)+1}かいめ`;
    else if(meta.mode === 'special') roundTxt = `${(meta.stage||0)+1}かいめ`;
    else if(meta.mode === 'strong') roundTxt = `${getStrongRuns()+1}かいめ`;
else if(meta.isChallenge) roundTxt = `${peekTodayCount()+getStartFrom()}かいめ`;    roundEl.textContent = roundTxt;
  }

  const overlay = document.getElementById('clearOverlay');
  if(overlay){
    overlay.style.display = 'flex';
  }

  (async()=>{
    cancelSpeech();

    if(s===3){
      [
        {f:523,d:200,w:'square',g:0.14,delay:0},
        {f:659,d:200,w:'square',g:0.14,delay:60},
        {f:784,d:300,w:'square',g:0.14,delay:120},
        {f:1046,d:360,w:'triangle',g:0.16,delay:230}
      ].forEach(snd=>playBeep(snd.f,snd.d,snd.w,snd.g,snd.delay));
    }else{
      [
        {f:392,d:180,g:0.10,delay:0,w:'square'},
        {f:392,d:180,g:0.10,delay:160,w:'square'},
        {f:440,d:240,g:0.12,delay:340,w:'square'}
      ].forEach(snd=>playBeep(snd.f,snd.d,snd.w,snd.g,snd.delay));
    }

    const msgs = [
      "たいちゃん、てんさい！",
      "やったー！ だいせいこう！",
      "すっごい、しゅうちゅうりょく！",
      "がんばり、ちゃんぴおん！",
      "ひゃくてん、たいちゃん！",
      "やっぱり、すごいね！",
      "たしざんますたー！",
      "たいちゃんの、かち！",
      "できたね！ うれしいね！",
      "ほめほめ、めだるー！",
      "じしん、まんまん！ たいちゃん！",
      "たいちゃん、てんさいたいむ！",
      "かっこよすぎた〜！"
    ];
    const msg = msgs[Math.floor(Math.random()*msgs.length)];
    await speakJa(msg, 1.05);
  })();
}

/* ログ：マス表記用 */
function modeLabelForLog(mode, flash){
  if(mode==='both') return 'あり';
  if(mode==='timedBoth') return 'あり(すぐ消える)';
  if(mode==='left' && flash && flash.delay===0) return '左だけ+右チラ見(すぐ)';
  if(mode==='left' && flash) return '左だけ+右チラ見(あと)';
  if(mode==='gridOnly') return '空マスだけ';
  if(mode==='none') return 'なし';
  return '—';
}

/* ===== 画面遷移 ===== */
window.addEventListener('hashchange', ()=>{ render(); });

function render(){
  const page = location.hash || '#home';

  // ★ v06: 評価オーバーレイは #finish 以外では消す
  const overlay = document.getElementById('clearOverlay');
  if (overlay && page !== '#finish') overlay.style.display = 'none';

  // ★ v06: 10円ゲットも #finish 以外に移動したら閉じる
  if(page !== '#finish') closeYenReward();
if(page !== '#finish') closeReviewComplete();
  
  if(page !== '#quiz'){
    if(state.inGame||state.starting)quizEpoch++;
    state.inGame = false;
    state.starting = false;
    stopBgm(); // クイズ画面以外では停止
    if(page!=='#finish'){cancelSpeech(false);stopBeeps();}
    if(syncAccount?.dirty&&!syncAccount.conflict&&!syncAccount.loading)syncFlush();
  }

  const isHome = (page === '#home');
  document.body.classList.toggle('is-home', isHome);

  const homeShell = document.getElementById('home-shell');
  const calcShell = document.getElementById('calc-shell');
  if(homeShell) homeShell.classList.toggle('hidden', !isHome);
  if(calcShell) calcShell.classList.toggle('hidden', isHome);

  const logo = document.querySelector('.logo-wrap');
  if (logo) logo.classList.toggle('hidden', !isHome);

  if(!isHome){
    ['levels','quiz','finish','wrong','edit','logs','sync'].forEach(id=>{
      const el = document.getElementById('page-'+id);
      if(el) el.classList.toggle('hidden', '#'+id !== page);
    });
  }

  if(page === '#home')   renderHome();
  if(page === '#levels') renderLevels();
  if(page === '#wrong')  renderWrong();
  if(page === '#edit')   renderEditor();
  if(page === '#logs')   renderLogs();
  if(page === '#sync')   syncUI();
}

/* ホームの表示更新 */
function renderHome(){
  const lvEl    = document.getElementById('home-lv');
  const nextEl  = document.getElementById('home-next');
  const countEl = document.getElementById('home-count');
  if(!lvEl || !nextEl || !countEl) return;

  const mode   = state.challengeMode || 'normal';
  const baseLv = normalizeChallengeMaxKey(state.l13Base||'12');

  if(mode === 'super'){
    const levels = challengeLevelsThrough(baseLv);
    const stage = getSuperStage();
    const step  = levels[stage % levels.length] || '1-1';
    lvEl.textContent    = 'SUPER';
    nextEl.innerHTML    = `<br>LEVEL ${step} マス：なし`;
    countEl.textContent = `${stage+1}かいめ`;
    return;
  }

  if(mode === 'special'){
    const plan = state.specialPlan || [];
    const active = plan.filter(p=>p && p.lv);
    const stage = getSpecialStage();
    const idx = active.length ? (stage % active.length) : 0;
    const conf = active[idx] || {lv:baseLv, mask:'dots'};
    const lv = conf.lv || baseLv;
    const maskLabel = conf.mask === 'none' ? 'なし' : 'あり';
    lvEl.textContent    = 'SPECIAL';
    nextEl.innerHTML    = `<br>LEVEL ${lv} マス:${maskLabel}`;
    countEl.textContent = `${stage+1}かいめ`;
    return;
  }

  if(mode === 'strong'){
    const maxIdx = challengeLevelIndex(baseLv,'max');
    const rawMin = normalizeChallengeMinKey(state.strongMin||'1-1');
    const minLv = CHALLENGE_LEVEL_KEYS[
      Math.min(challengeLevelIndex(rawMin,'min'),maxIdx)
    ];
    lvEl.textContent    = 'STRONG';
    nextEl.innerHTML    = `<br>LEVEL ${minLv}〜${baseLv}<br>マス：なし（にがて優先）`;
    countEl.textContent = `${getStrongRuns()+1}かいめ`;
    return;
  }

  // 通常チャレンジ表示
  const fallbackStage = Math.max(getStartFrom(), peekTodayCount()+1);
  const n = getStage() || fallbackStage;
  const problemLv = inferProblemLevelForAttempt(baseLv, n);

  let showMode;
  if (n === 1){
    showMode = 'both';
  }else if (n === 2){
    showMode = 'timedBoth';
  }else if (n === 3){
    showMode = 'gridOnly';
  }else if (n === 4){
    showMode = 'both';
  }else{
    showMode = 'none';
  }
  const maskLabel = modeLabelForLog(showMode, null);

  lvEl.textContent    = baseLv;
  nextEl.innerHTML    = `<br>LEVEL ${problemLv}<br>マス：${maskLabel}`;
  countEl.textContent = `${n}かいめ`;
}

/* レベル別 */
function updateLevelDotsUI(){
  const pill  = document.getElementById('dots-pill');
  const label = document.getElementById('dots-label');
  if(!pill || !label) return;
  if(state.levelDotsOn){
    label.textContent = 'ON';
    pill.classList.remove('off');
  }else{
    label.textContent = 'OFF';
    pill.classList.add('off');
  }
}
function renderLevels(){
  // ★ v06: Lv13などが入っていたら、強制的にLv1へ
  if(!(state.selLevel>=1 && state.selLevel<=14)){
    state.selLevel = 1;
    if(!syncAccount||syncAccount.ready&&!syncAccount.conflict&&!syncAccount.loading)saveSelLevel();
  }

  const grid=document.getElementById('level-grid');
  if(!grid) return;
  grid.innerHTML='';
  for(let lv=1;lv<=14;lv++){
    if(lv===1){
      ['1-1','1-2'].forEach(subId=>{
        const b=document.createElement('button');
        const active = state.selLevel===1 && state.selSubLevel===subId;
        b.className='level'+(active?' active':'');
        b.textContent=subId;
        b.title=`レベル${subId}`;
        b.onclick=()=>{
          state.selLevel=1;
          state.selSubLevel=subId;
          saveSelLevel();
          saveSelSubLevel();
          renderLevels();
        };
        grid.appendChild(b);
      });
      continue;
    }

    if(lv===10){
      ['10-1','10-2'].forEach(subId=>{
        const b=document.createElement('button');
        const active = state.selLevel===10 && state.selSubLevel10===subId;
        b.className='level'+(active?' active':'');
        b.textContent=subId;
        b.title=`レベル${subId}`;
        b.onclick=()=>{
          state.selLevel=10;
          state.selSubLevel10=subId;
          saveSelLevel();
          saveSelSubLevel10();
          renderLevels();
        };
        grid.appendChild(b);
      });
      continue;
    }

    const b=document.createElement('button');
    b.className='level'+(lv===state.selLevel?' active':'');
    b.textContent=lv;
    b.title=`レベル${lv}`;
    b.onclick=()=>{
      state.selLevel=lv;
      saveSelLevel();
      renderLevels();
    };
    grid.appendChild(b);
  }
  updateLevelDotsUI();
}

/* にがて */
function renderWrong(){
  const ul=document.getElementById('wrong-list');
  if(!ul) return;
  ul.innerHTML='';
  const a=state.wrong||[];
  if(!a.length){
    ul.innerHTML='<li class="muted">（まだありません）</li>';
    return;
  }
  a.forEach(w=>{
    const d=new Date(w.ts);
    const t=`${fmtDateJP_mmdd(d)} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    const li=document.createElement('li');
    li.textContent=`${w.q} = ${w.a} (${t})`;
    ul.appendChild(li);
  });
}
function clearWrong(){
  state.wrong=[];
  saveWrong();
  renderWrong();
}
window.clearWrong = clearWrong;

/* 記録 */
function renderLogs(){
  const tb=document.querySelector('#log-table tbody');
  if(!tb) return;
  tb.innerHTML='';
  const arr=loadLogs();
  if(!arr.length){
    const tr=document.createElement('tr');
    const td=document.createElement('td');
    td.colSpan=8;
    td.textContent='（まだ記録がありません）';
    tr.appendChild(td);
    tb.appendChild(tr);
    return;
  }
  arr.forEach(e=>{
    const tr=document.createElement('tr');
    const cells=[
      e.dateStr||'',
      e.ordinal? `${e.ordinal}回目` : '-',
      e.baseLv? `Lv${e.baseLv}` : '-',
      e.problemLv? `Lv${e.problemLv}` : '-',
      e.mask || '-',
      e.stars ?? '-',
      (e.avgTime!=null)? `${e.avgTime.toFixed(2)}s` : '-',
      (e.wrongs||[]).join(', ')
    ];
    cells.forEach(t=>{
      const td=document.createElement('td');
      td.textContent=t;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
}

/* 編集 */
function renderEditor(){
  const sel=document.getElementById('edit-level');
  if(!sel) return;
  sel.innerHTML='';

  ['1-1','1-2'].forEach(subId=>{
    const o=document.createElement('option');
    o.value=subId;
    o.textContent=`レベル ${subId}`;
    if(state.selLevel===1 && state.selSubLevel===subId) o.selected=true;
    sel.appendChild(o);
  });

  for(let lv=2;lv<=MAX_LEVEL;lv++){
    if(lv===10){
      ['10-1','10-2'].forEach(subId=>{
        const o=document.createElement('option');
        o.value=subId;
        o.textContent=`レベル ${subId}`;
        if(state.selLevel===10 && state.selSubLevel10===subId) o.selected=true;
        sel.appendChild(o);
      });
      continue;
    }

    const o=document.createElement('option');
    o.value=String(lv);
    o.textContent=(lv===13)
      ?`レベル ${lv}`
  : (lv===15 ? 'きょうのちゃれんじ（設定）' : `レベル ${lv}`);
    if(lv===state.selLevel) o.selected=true;
    sel.appendChild(o);
  }
  sel.onchange=()=>{
    if(sel.value==='1-1' || sel.value==='1-2'){
      state.selLevel=1;
      state.selSubLevel=sel.value;
      saveSelSubLevel();
    }else if(sel.value==='10-1' || sel.value==='10-2'){
      state.selLevel=10;
      state.selSubLevel10=sel.value;
      saveSelSubLevel10();
    }else{
      state.selLevel=parseInt(sel.value,10);
    }
    saveSelLevel();
    loadEditorView();
  };

  const baseSel=document.getElementById('l13-base');
  if(baseSel){
    baseSel.innerHTML='';
    CHALLENGE_LEVEL_KEYS.forEach(levelKey=>{
      const o=document.createElement('option');
      o.value=levelKey;
      o.textContent=`レベル ${levelKey}`;
      if(levelKey===normalizeChallengeMaxKey(state.l13Base)) o.selected=true;
      baseSel.appendChild(o);
    });
    baseSel.onchange=()=>{
      state.l13Base=normalizeChallengeMaxKey(baseSel.value);
      learningStorage.setItem(KEY_L13_BASE, state.l13Base);
      const maxIdx=challengeLevelIndex(state.l13Base,'max');
      if(challengeLevelIndex(state.strongMin,'min')>maxIdx){
        state.strongMin=state.l13Base;
        saveStrongMin(state.strongMin);
      }
      setStage(0);
      setSuperStage(0);
      setSpecialStage(0);
      saveStrongState({phase:0,done:{}});
      renderEditor();
      renderHome();
    };
  }

  const modeSel = document.getElementById('challenge-mode');
  if(modeSel){
    modeSel.value = state.challengeMode || 'normal';
    modeSel.onchange = ()=>{
      state.challengeMode = modeSel.value;
      saveChallengeMode(state.challengeMode);
      renderHome();
    };
  }

  const startSel=document.getElementById('start-from');
  if(startSel){
    startSel.innerHTML='';
    const cur = getStartFrom();
    for(let i=1;i<=10;i++){
      const o=document.createElement('option');
      o.value=String(i);
      o.textContent=`${i}回目から`;
      if(i===cur) o.selected=true;
      startSel.appendChild(o);
    }
    startSel.onchange=()=>{
      setStartFrom(parseInt(startSel.value,10)||1);
      setStage(0);
      renderHome();
    };
  }

  // ★ v06: STRONG最小Lvセレクト
  const strongSel = document.getElementById('strong-min');
  if(strongSel){
    strongSel.innerHTML='';
    challengeLevelsThrough(state.l13Base).forEach(levelKey=>{
      const o=document.createElement('option');
      o.value=levelKey;
      o.textContent=`Lv${levelKey}`;
      strongSel.appendChild(o);
    });
    const maxIdx=challengeLevelIndex(state.l13Base,'max');
    const minIdx=Math.min(challengeLevelIndex(state.strongMin,'min'),maxIdx);
    state.strongMin=CHALLENGE_LEVEL_KEYS[minIdx];
    strongSel.value = state.strongMin;
    strongSel.onchange=()=>{
      state.strongMin = normalizeChallengeMinKey(strongSel.value);
      saveStrongMin(state.strongMin);
      saveStrongState({phase:0,done:{}});
      renderHome();
    };
  }

  loadEditorView();
  renderSpecialEditor();
}

function loadEditorView(){
  const ta=document.getElementById('editor');
  const count=document.getElementById('edit-count');
  if(!ta) return;

  if(state.selLevel===15){
    ta.value = `（「きょうのちゃれんじ」は基準レベル＋モードで決まります）\n現在の基準レベル：レベル${state.l13Base}\n今日の挑戦回数：${peekTodayCount()} 回\n開始回設定：${getStartFrom()}回目から\nモード：${state.challengeMode}`;
    ta.disabled=true;
    if(count) count.textContent='—';
  }else{
    ta.disabled=false;
    const list=getList(getSelectedLevelKey());
    ta.value = isLv12Random(list)
      ? '(レベル12：1+1〜10+10からランダム10問)\n※ 独自リストを入力して保存で上書き'
      : list.join('\n');
    if(count) count.textContent = isLv12Random(list)? '10' : String(list.length);
  }
}

/* SPECIAL 編集 UI */
function renderSpecialEditor(){
  const wrap = document.querySelector('.special-rows');
  if(!wrap) return;
  wrap.innerHTML='';
  const plan = state.specialPlan || [];

  for(let i=0;i<SPECIAL_MAX_ROUNDS;i++){
    const row = document.createElement('div');
    row.className = 'special-row';

    const label = document.createElement('span');
    label.className = 'special-row-label';
    label.textContent = `${i+1}回目`;

    const lvSel = document.createElement('select');
    lvSel.className = 'special-lv';
    const optBlank = document.createElement('option');
    optBlank.value = '';
    optBlank.textContent = '-';
    lvSel.appendChild(optBlank);
    CHALLENGE_LEVEL_KEYS.forEach(levelKey=>{
      const o=document.createElement('option');
      o.value=levelKey;
      o.textContent=`Lv${levelKey}`;
      lvSel.appendChild(o);
    });

    const maskSel = document.createElement('select');
    maskSel.className = 'special-mask';
    [
      {v:'dots', label:'マスあり'},
      {v:'none', label:'マスなし'}
    ].forEach(m=>{
      const o=document.createElement('option');
      o.value=m.v;
      o.textContent=m.label;
      maskSel.appendChild(o);
    });

    const conf = plan[i] || {};
    if(conf.lv) lvSel.value = normalizeChallengeMaxKey(conf.lv);
    if(conf.mask) maskSel.value = conf.mask;

    row.append(label, lvSel, maskSel);
    wrap.appendChild(row);
  }
}

function saveList(){
  if(state.selLevel===15){
    alert('「きょうのちゃれんじ」は問題リストを編集しません（基準レベルとモードを選んでください）。');
    return;
  }
  const ta=document.getElementById('editor');
  const lines=ta.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(lines.length){
    const levelKey=getSelectedLevelKey();
    state.lists[levelKey]=lines;
    saveListLv(levelKey,lines);
  }
  renderEditor();
}
window.saveList = saveList;

function resetToDefault(){
  if(state.selLevel===15) return;
  const levelKey=getSelectedLevelKey();
  state.lists[levelKey] = DEFAULTS[levelKey].slice();
  saveListLv(levelKey, state.lists[levelKey]);
  loadEditorView();
}
window.resetToDefault = resetToDefault;

/* ===== 初期化 ===== */
function reloadLearningState(){
state.selLevel = loadSelLevel();
state.selSubLevel = loadSelSubLevel();
state.selSubLevel10 = loadSelSubLevel10();
for(let lv=1;lv<=MAX_LEVEL;lv++){
  state.lists[lv] = loadList(lv);
}
state.lists['1-1'] = loadList('1-1');
state.lists['1-2'] = loadList('1-2');
state.lists['10-1'] = loadList('10-1');
state.lists['10-2'] = loadList('10-2');
state.wrong = loadWrong();
try{
  const base=learningStorage.getItem(KEY_L13_BASE);
  state.l13Base = normalizeChallengeMaxKey(base||'12');
}catch{
  state.l13Base='12';
}
state.levelDotsOn = loadLevelDotsOn();
state.challengeMode = loadChallengeMode();
state.specialPlan = loadSpecialPlan();
state.strongMin = loadStrongMin();
}

reloadLearningState();
if(!location.hash) location.hash='#home';
render();
buildGrid();

/* ===== イベント紐付け ===== */

/* ホームの START（チャレンジ系） */
document.getElementById('btn-start')?.addEventListener(
  'click',
  () => {
    warmupTTSOnce();
    startFlow('challenge');
  },
  { passive: true }
);

/* レベル別画面の START ボタン */
document.getElementById('btn-start-level')?.addEventListener(
  'click',
  () => {
    warmupTTSOnce();
    startFlow('normal');
  },
  { passive: true }
);

/* もういっかいボタン（RESULT画面） */
document.getElementById('btn-restart')?.addEventListener(
  'click',
  () => {
    warmupTTSOnce();
    if(state.lastFlowKind === 'normal'){
      startFlow('normal');
    }else{
      startFlow('challenge');
    }
  },
  { passive: true }
);

/* CLEAR オーバーレイ内 START */
document.getElementById('restartBtn')?.addEventListener(
  'click',
  () => {
    const overlay = document.getElementById('clearOverlay');
    if(overlay) overlay.style.display = 'none';
    warmupTTSOnce();
    if(state.lastFlowKind === 'normal'){
      startFlow('normal');
    }else{
      startFlow('challenge');
    }
  },
  { passive: true }
);

/* レベル別：マス表示ON/OFFトグル */
document.getElementById('dots-pill')?.addEventListener(
  'click',
  () => {
    state.levelDotsOn = !state.levelDotsOn;
    saveLevelDotsOn(state.levelDotsOn);
    updateLevelDotsUI();
  },
  { passive: true }
);

/* 今日の回数リセットボタン */
document.getElementById('reset-count')?.addEventListener(
  'click',
  () => {
    setTodayCount(0);
    setStartFrom(1);
    setStage(0);
    setSuperStage(0);
    setSpecialStage(0);
    saveStrongState({phase:0,done:{}});
    setStrongRuns(0);
    renderHome();
  },
  { passive: true }
);

/* 記録コピペ */
document.getElementById('copy-logs')?.addEventListener(
  'click',
  () => {
    const arr = loadLogs();
    if (!arr.length) {
      alert('まだ記録がありません');
      return;
    }
    const lines = arr.map((e) => {
      const date = e.dateStr || '';
      const ord = e.ordinal ? `${e.ordinal}回目` : '-';
      const baseLv = e.baseLv ? `基準Lv${e.baseLv}` : '-';
      const probLv = e.problemLv ? `問題Lv${e.problemLv}` : '-';
      const mask = e.mask || '-';
      const stars = typeof e.stars === 'number' ? `★${e.stars}` : '★-';
      const avg = e.avgTime != null ? `${e.avgTime.toFixed(2)}s` : '-';
      const wrongs = (e.wrongs || []).length ? `誤: ${e.wrongs.join(', ')}` : '';
      return `${date} ${ord} ${baseLv} ${probLv} / マス:${mask} / ${stars} / 平均:${avg}${wrongs ? ' ' + wrongs : ''}`;
    });
    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => alert('コピーしました'))
        .catch(() => {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          alert('コピーしました');
        });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      alert('コピーしました');
    }
  },
  { passive: true }
);

/* SPECIAL 保存ボタン */
document.getElementById('special-save')?.addEventListener(
  'click',
  () => {
    const rows = document.querySelectorAll('.special-row');
    const newPlan = [];
    rows.forEach((row,idx)=>{
      const lvSel = row.querySelector('.special-lv');
      const maskSel = row.querySelector('.special-mask');
      if(!lvSel || !maskSel) return;
      if(!lvSel.value) return;
      newPlan[idx] = {
        lv: normalizeProblemLevelKey(lvSel.value,state.l13Base),
        mask: (maskSel.value === 'none') ? 'none' : 'dots'
      };
    });
    state.specialPlan = newPlan;
    saveSpecialPlan(newPlan);
    alert('SPECIALモードを保存しました');
    renderHome();
  },
  { passive:true }
);

/* 10円ゲット OK / 背景タップで閉じる */
document.getElementById('rewardOkBtn')?.addEventListener(
  'click',
  () => closeYenReward(),
  { passive:true }
);
document.getElementById('yenReward')?.addEventListener(
  'click',
  (e) => {
    if (e.target && e.target.id === 'yenReward') closeYenReward();
  },
  { passive:true }
);
/* 復習完了 OK / 背景タップで閉じる */
document.getElementById('reviewOkBtn')?.addEventListener(
  'click',
  () => closeReviewComplete(),
  { passive:true }
);
document.getElementById('reviewOverlay')?.addEventListener(
  'click',
  (e) => {
    if (e.target && e.target.id === 'reviewOverlay') closeReviewComplete();
  },
  { passive:true }
);

/* ハンバーガーメニュー */
const hamburgerBtn = document.querySelector('.hamburger-btn');
const navMenu = document.getElementById('nav-menu');

if (hamburgerBtn && navMenu) {
  hamburgerBtn.addEventListener(
    'click',
    () => {
      const isOpen = navMenu.classList.toggle('open');
      navMenu.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    },
    { passive: true }
  );
 navMenu.querySelectorAll('.overlay-item').forEach((btn) => {
  btn.addEventListener(
    'click',
    () => {
      const target = btn.dataset.target;
      if (target) {
        location.hash = target;
      }

      navMenu.classList.remove('open');
      navMenu.setAttribute('aria-hidden', 'true');
    },
    { passive: true }
  );
});
  navMenu.addEventListener(
    'click',
    (e) => {
      if (e.target === navMenu) {
        navMenu.classList.remove('open');
        navMenu.setAttribute('aria-hidden', 'true');
      }
    },
    { passive: true }
  );
}


syncInit();
