// 修改这里，可以替换所有普通访客收到的默认来信。
const defaultLetter = {
  to: '亲爱的朋友',
  body: '刚刚路过一棵挂满小灯的圣诞树，觉得好看，第一反应就是想叫你也来看看。\n\n所以，给你寄来了这一整片雪夜。\n\n谢谢你陪我走过今年的一小段，或是很长一段。等下次见面，我们去吃顿热乎的，把没讲完的故事慢慢讲完。\n\n圣诞快乐，明年也要常见面呀！',
  from: '你的朋友'
};

const $ = selector => document.querySelector(selector);
const paper = $('#post');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const local = location.protocol === 'file:' || ['127.0.0.1','localhost','[::1]','0.0.0.0'].includes(location.hostname);
const message = $('#body');
let currentLetter = defaultLetter;
let draft;
let toastTimer;
let surpriseTimer;

function notify(text, duration = 3000) {
  clearTimeout(toastTimer);
  $('.toast').textContent = text;
  $('.toast').hidden = false;
  toastTimer = setTimeout(() => $('.toast').hidden = true, duration);
}

// 信件仅编码在 URL 的 # 部分。收到的内容只当纯文本显示。
function pack(letter) {
  const bytes = new TextEncoder().encode(JSON.stringify([letter.to, letter.body, letter.from]));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
}

function unpack(value) {
  if (!/^[a-zA-Z0-9_-]{1,3000}$/.test(value)) throw Error('invalid link');
  const raw = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
  const parsed = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
  if (!Array.isArray(parsed) || parsed.length !== 3 || parsed.some((s,i) =>
    typeof s !== 'string' || !s.trim() || s.length > [16,240,16][i])) throw Error('invalid letter');
  const [to,body,from] = parsed;
  return {to,body,from};
}

function deliver() {
  if (paper.open) closeImmediate();
  currentLetter = defaultLetter;
  if (location.hash.startsWith('#letter=')) {
    try { currentLetter = unpack(location.hash.slice(8)); }
    catch { notify('来信链接不完整，先收下邮局的祝福吧。', 4500); }
  }
  const greeting = currentLetter === defaultLetter ? '愿你今夜有好梦，醒来有礼物。' :
    (currentLetter.to.length > 8 ? '有一封专门寄给你的圣诞来信。' : currentLetter.to + '，有一封圣诞信寄给你。');
  $('#wish').textContent = greeting;
}
deliver();
window.addEventListener('hashchange', deliver);

const editor=$('#letterEditor'),viewport=$('#readViewport'),foldFlight=$('#foldFlight'),stage=$('#foldStage'),unseal=$('#unseal'),foldClose=$('#foldClose');
const cord=$('#letterCord'),unsealHint=unseal.querySelector('span');
let foldRun=0,foldTimers=[],foldFrame=0,dragSession=null,suppressClickUntil=0,committedPointer=null;
let currentTop=-180,currentBottom=180;
const ease=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
const clamp01=x=>Math.max(0,Math.min(1,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const rope=createCordPhysics(cord,()=>{
  if(!paper.open||!paper.classList.contains('reading'))return;
  dragSession=null;unseal.hidden=true;unseal.disabled=true;suppressClickUntil=performance.now()+300;
  paper.dataset.cardState='untying';
  // The released cord is already flying along its continuous sweep.
  // Begin the overlapping paper folds as it leaves the face of the paper.
  queueFold(150,startOpening);
},()=>{});
function renderPose(top,bottom){
  currentTop=top;currentBottom=bottom;
  stage.style.setProperty('--top-angle',top+'deg');stage.style.setProperty('--bottom-angle',bottom+'deg');
  stage.style.setProperty('--top-depth',(Math.abs(top)/180*2)+'px');stage.style.setProperty('--bottom-depth',(Math.abs(bottom)/180)+'px');
}
function clearDrag(){
  if(!dragSession)return;
  const id=dragSession.id;dragSession=null;
  try{if(unseal.hasPointerCapture(id))unseal.releasePointerCapture(id);}catch(_){}
}
function cancelFold(){
  foldRun++;for(const timer of foldTimers)clearTimeout(timer);foldTimers=[];
  if(foldFrame)cancelAnimationFrame(foldFrame);foldFrame=0;clearDrag();rope.cancel();
}
function queueFold(delay,fn){
  const token=foldRun;foldTimers.push(setTimeout(()=>{if(token===foldRun&&paper.open&&paper.classList.contains('reading'))fn();},delay));
}
function timeline(duration,render,finish){
  if(foldFrame)cancelAnimationFrame(foldFrame);
  const token=foldRun,start=performance.now();
  const tick=t=>{
    if(token!==foldRun||!paper.open)return;
    const p=clamp01((t-start)/duration);render(p);
    if(p<1)foldFrame=requestAnimationFrame(tick);else{foldFrame=0;finish?.();}
  };
  foldFrame=requestAnimationFrame(tick);
}
function clearSlices(){for(const slot of foldFlight.querySelectorAll('.fold-print'))slot.replaceChildren();}
function resetFold(){
  cancelFold();paper.classList.add('fold-reset');paper.dataset.cardState='closed';
  foldFlight.hidden=true;foldClose.hidden=true;foldFlight.setAttribute('aria-hidden','true');clearSlices();
  editor.inert=false;editor.removeAttribute('aria-hidden');unseal.hidden=false;unseal.disabled=false;
  unsealHint.textContent='轻点或向右拉开细绳';suppressClickUntil=0;committedPointer=null;stage.style.removeProperty('transform');stage.style.removeProperty('opacity');
  renderPose(-180,180);rope.reset();
}
// Inert cropped copies of the same continuous original letter; all copies
// are removed at the fully open state, leaving only the original readable DOM.
function makeSlice(slot,n,width,offset){
  const copy=editor.cloneNode(true),map=new Map();
  copy.querySelector('#letterFrom')?.classList.add('fold-signature');
  for(const node of [copy,...copy.querySelectorAll('[id]')]){if(node.id){const old=node.id,id='fold-copy-'+n+'-'+old;map.set(old,id);node.id=id;}}
  for(const node of copy.querySelectorAll('[href]')){const old=node.getAttribute('href');if(old?.startsWith('#')&&map.has(old.slice(1)))node.setAttribute('href','#'+map.get(old.slice(1)));}
  copy.classList.add('fold-paper-copy');copy.inert=true;copy.setAttribute('aria-hidden','true');copy.style.width=width+'px';copy.style.top=-offset+'px';copy.hidden=false;
  slot.replaceChildren(copy);
}
function prepareFold(){
  const r=editor.getBoundingClientRect(),v=viewport.getBoundingClientRect(),clipTop=Math.max(r.top,v.top),clipBottom=Math.min(r.bottom,v.bottom);
  const h=Math.max(90,clipBottom-clipTop),third=h/3,offset=Math.max(0,clipTop-r.top);
  const source=$('#open').getBoundingClientRect(),dialogRect=paper.getBoundingClientRect();
  const x=r.left-dialogRect.left,mid=clipTop-dialogRect.top+third;
  // Match only the real outer corners; internal fold cuts remain square.
  // Scroll-clipped slices need no artificial rounded cutout.
  const corners=getComputedStyle(editor);
  stage.style.setProperty('--sheet-top-radius',clipTop-r.top<.5?corners.borderTopLeftRadius:'0px');
  stage.style.setProperty('--sheet-bottom-radius',r.bottom-clipBottom<.5?corners.borderBottomLeftRadius:'0px');
  stage.style.setProperty('--sheet-x',x+'px');stage.style.setProperty('--sheet-mid',mid+'px');stage.style.setProperty('--sheet-w',r.width+'px');stage.style.setProperty('--slice-h',third+'px');
  stage.style.setProperty('--flight-x',(source.left+source.width/2-r.left-r.width/2)+'px');
  stage.style.setProperty('--flight-y',(source.top+source.height/2-clipTop-h/2)+'px');
  paper.style.setProperty('--fold-close-x',Math.max(3,Math.min(innerWidth-39,r.right+6))+'px');
  paper.style.setProperty('--fold-close-y',Math.max(3,Math.min(innerHeight-39,clipTop+third-36))+'px');
  makeSlice($('.fold-top .fold-print'),0,r.width,offset);
  makeSlice($('.fold-middle .fold-print'),1,r.width,offset+third);
  makeSlice($('.fold-bottom .fold-print'),2,r.width,offset+third*2);
}
function showFold(){
  foldFlight.hidden=false;foldClose.hidden=false;foldFlight.setAttribute('aria-hidden','false');
  editor.inert=true;editor.setAttribute('aria-hidden','true');
}
function settleFold(){
  paper.dataset.cardState='closed';unseal.disabled=false;unseal.hidden=false;rope.layout();unseal.focus({preventScroll:true});
}
function revealLetter(){
  if(!paper.open||!paper.classList.contains('reading'))return;
  cancelFold();renderPose(0,0);paper.dataset.cardState='open';foldFlight.hidden=true;foldClose.hidden=true;foldFlight.setAttribute('aria-hidden','true');clearSlices();
  editor.inert=false;editor.removeAttribute('aria-hidden');unseal.hidden=true;
  $('#paperTitle').setAttribute('tabindex','-1');$('#paperTitle').focus({preventScroll:true});
}
function startOpening(){
  if(!paper.open||!paper.classList.contains('reading'))return;
  // Both hinges run on one clock and overlap rather than waiting for one
  // CSS transition to finish before starting the other.
  paper.dataset.cardState='opening-top';
  timeline(930,p=>{
    const a=ease(p/.72),b=ease((p-.26)/.74);
    if(p>=.26&&paper.dataset.cardState!=='opening-bottom')paper.dataset.cardState='opening-bottom';
    renderPose(lerp(-180,0,a),lerp(180,0,b));
  },revealLetter);
}
function unsealCard(){
  if(!paper.open||!paper.classList.contains('reading')||paper.dataset.cardState!=='closed')return;
  if(reduced.matches){revealLetter();return;}
  unseal.hidden=true;unseal.disabled=true;paper.dataset.cardState='untying';rope.auto();
}
function readStageTransform(){
  const css=getComputedStyle(stage),matrix=new DOMMatrixReadOnly(css.transform==='none'?'matrix(1,0,0,1,0,0)':css.transform);
  return{x:matrix.m41,y:matrix.m42,scale:Math.hypot(matrix.m11,matrix.m12),rotation:Math.atan2(matrix.m12,matrix.m11)*180/Math.PI,opacity:Number(css.opacity)};
}
function closeImmediate(){resetFold();if(paper.open)paper.close();}
function closePost(){
  if(!paper.open)return;
  const state=paper.dataset.cardState;
  if(!paper.classList.contains('reading')||reduced.matches){closeImmediate();return;}
  if(['closing-bottom','closing-top'].includes(state))return;
  const fromTop=state==='open'?0:currentTop,fromBottom=state==='open'?0:currentBottom;
  let from=state==='open'?{x:0,y:0,scale:1,rotation:0,opacity:1}:readStageTransform();
  cancelFold();unseal.hidden=true;foldClose.hidden=true;
  if(state==='open'){prepareFold();showFold();}
  // A partial knot stays visible if the user simply dismisses the cover.
  if(!['closed','flying','pulling'].includes(state))rope.hide();
  showFold();foldClose.hidden=true;renderPose(fromTop,fromBottom);
  stage.style.transform='translate3d('+from.x+'px,'+from.y+'px,0) rotate('+from.rotation+'deg) scale('+from.scale+')';stage.style.opacity=String(from.opacity);
  paper.dataset.cardState='closing-bottom';
  const targetX=parseFloat(stage.style.getPropertyValue('--flight-x'))||0,targetY=parseFloat(stage.style.getPropertyValue('--flight-y'))||0;
  // Start the retreat immediately, while both hinges are still moving. A
  // small acceleration makes a continuous one-piece paper fold and fly away.
  timeline(state==='closed'||state==='flying'||state==='pulling'?650:990,p=>{
    const lower=ease(p/.78),upper=ease((p-.18)/.82),flight=ease(p);
    if(p>=.18&&paper.dataset.cardState!=='closing-top')paper.dataset.cardState='closing-top';
    renderPose(lerp(fromTop,-180,upper),lerp(fromBottom,180,lower));
    const x=lerp(from.x,targetX,flight),y=lerp(from.y,targetY,flight);
    const sc=lerp(from.scale,.10,flight),angle=lerp(from.rotation,-7,flight);
    stage.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+sc+')';
    stage.style.opacity=String(from.opacity*(1-ease((p-.75)/.25)));
  },closeImmediate);
}
unseal.addEventListener('pointerdown',e=>{
  if(reduced.matches||!e.isPrimary||e.button!==0||!paper.open||paper.dataset.cardState!=='closed')return;
  const r=cord.getBoundingClientRect();if(!r.width||!r.height)return;
  suppressClickUntil=0;
  dragSession={id:e.pointerId,x:e.clientX,y:e.clientY,sx:400/r.width,sy:106/r.height,moved:false};
  try{unseal.setPointerCapture(e.pointerId);}catch(_){}
});
unseal.addEventListener('pointermove',e=>{
  const d=dragSession;if(!d||d.id!==e.pointerId)return;
  const dx=(e.clientX-d.x)*d.sx,dy=(e.clientY-d.y)*d.sy;
  if(!d.moved&&Math.hypot(dx,dy)<5)return;
  if(!d.moved){d.moved=true;rope.beginDrag();paper.dataset.cardState='pulling';}
  e.preventDefault();
  if(rope.drag(dx,dy)){
    // A short, intentional tug commits the gesture to the rest of the
    // same untying animation. Release capture even if the finger is down.
    committedPointer=e.pointerId;clearDrag();paper.dataset.cardState='untying';unseal.hidden=true;unseal.disabled=true;
    suppressClickUntil=performance.now()+300;
  }
});
function finishDrag(e){
  const d=dragSession;if(!d||d.id!==e.pointerId)return;
  dragSession=null;
  if(d.moved){suppressClickUntil=performance.now()+300;rope.hold();if(paper.dataset.cardState==='pulling'){settleFold();unsealHint.textContent='轻点或向右拉开细绳';}}
}
unseal.addEventListener('pointerup',finishDrag);unseal.addEventListener('pointercancel',finishDrag);unseal.addEventListener('lostpointercapture',finishDrag);
unseal.addEventListener('click',e=>{if(e.detail&&performance.now()<suppressClickUntil){e.preventDefault();return;}unsealCard();});
foldClose.addEventListener('click',closePost);
reduced.addEventListener('change',()=>{
  if(!paper.open||!paper.classList.contains('reading')||!reduced.matches)return;
  const s=paper.dataset.cardState;
  if(['closing-bottom','closing-top'].includes(s))closeImmediate();
  else if(['pulling','untying','opening-top','opening-bottom'].includes(s))revealLetter();
  else if(s==='flying'){cancelFold();settleFold();}
});
window.addEventListener('resize',()=>{
  if(!paper.open||!paper.classList.contains('reading'))return;
  const s=paper.dataset.cardState;
  if(s==='open')return;
  if(['closing-bottom','closing-top'].includes(s)){closeImmediate();return;}
  if(['untying','opening-top','opening-bottom'].includes(s)){revealLetter();return;}
  if(s==='flying'||s==='pulling')cancelFold();prepareFold();settleFold();
});
function show(mode){
  resetFold();$('#surprise').hidden=true;$('.toast').hidden=true;
  const reading=mode==='read',composing=mode==='compose',preview=mode==='preview',letter=preview?draft:currentLetter;
  paper.classList.toggle('reading',reading);paper.setAttribute('aria-labelledby','paperTitle');
  $('#paperTitle').textContent=composing?'写封圣诞信':preview?'来信预览':'圣诞来信';
  $('#read').hidden=composing;$('#read .actions').hidden=preview;$('#share').hidden=!preview;$('#compose').hidden=!composing;$('#manual').hidden=true;
  if(!composing){$('#letterTo').textContent=letter.to+'：';$('#letterBody').textContent=letter.body;$('#letterFrom').textContent='—— '+letter.from;}
  if(preview){$('#copy span').textContent='复制分享链接';$('#instructions').textContent=local?'当前是本地预览。填入上线后的网页地址，即可生成分享链接。':'把链接发给朋友，打开后就能拆开这封信。';$('#hostField').hidden=!local;}
  if(!paper.open)paper.showModal();
  stopFrames();paper.scrollTop=0;viewport.scrollTop=0;
  if(reading){
    prepareFold();showFold();void stage.offsetWidth;paper.classList.remove('fold-reset');
    if(reduced.matches)settleFold();
    else{unseal.disabled=true;paper.dataset.cardState='flying';queueFold(670,settleFold);}
  }else{
    paper.dataset.cardState='editor';paper.classList.remove('fold-reset');$('#letterEditor .close').focus({preventScroll:true});
  }
}
$('#open').addEventListener('click',()=>show('read'));
for(const id of ['write','reply','edit'])$('#'+id).addEventListener('click',()=>show('compose'));
$('#letterEditor .close').addEventListener('click',closePost);
$('#back').addEventListener('click',()=>{closePost();lightTree();});
function endCommittedPointer(e){
  if(e.pointerId!==committedPointer)return;
  committedPointer=null;suppressClickUntil=performance.now()+350;
}
window.addEventListener('pointerup',endCommittedPointer,true);
window.addEventListener('pointercancel',endCommittedPointer,true);
paper.addEventListener('click',e=>{
  // Hiding the untie hit area can retarget the release's synthetic click
  // to the backdrop. Never interpret that same committed tug as a close.
  if(e.detail&&performance.now()<suppressClickUntil)return;
  if(e.target===paper||e.target===viewport)closePost();
});
paper.addEventListener('cancel',e=>{e.preventDefault();closePost();});
paper.addEventListener('close',()=>{
  if(paper.open)return;resetFold();schedule();$('#address').value='';$('#manual').hidden=true;
});
message.addEventListener('input', () => {
  message.setCustomValidity('');
  $('#count').textContent = message.value.length + ' / 240';
});
$('#compose').addEventListener('submit', e => {
  e.preventDefault();
  if (!message.value.trim()) {
    message.setCustomValidity('先写一句祝福吧');
    message.reportValidity();
    return;
  }
  draft = {
    to: $('#to').value.trim() || '亲爱的朋友',
    body: message.value.trim(),
    from: $('#from').value.trim() || '你的朋友'
  };
  show('preview');
});
$('#host').addEventListener('input', () => {
  $('#host').setCustomValidity('');
  $('#manual').hidden = true;
  $('#copy span').textContent = '复制分享链接';
});
$('#copy').addEventListener('click', async () => {
  let url;
  try {
    url = new URL(local ? $('#host').value.trim() : location.href);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error();
    url.search = '';
    url.hash = 'letter=' + pack(draft);
  } catch {
    $('#host').setCustomValidity('请输入以 https:// 或 http:// 开头的网站地址');
    $('#host').reportValidity();
    return;
  }
  const label = $('#copy span');
  try {
    await navigator.clipboard.writeText(url.href);
    label.textContent = '链接已复制';
    $('#instructions').textContent = '复制成功，粘贴到聊天里就能把信送出去了。';
  } catch {
    $('#manual').hidden = false;
    $('#address').value = url.href;
    $('#address').focus();
    $('#address').select();
    $('#address').scrollIntoView({block:'nearest'});
    label.textContent = '选中链接';
  }
});

const musicPulse = Bells.setup($("#music"),notify);

$('.tree').addEventListener('pointerdown',()=>$('.card').classList.add('interacted'));
$('.tree').addEventListener('keydown',()=>$('.card').classList.add('interacted'));
const ideas=[
  '今年最喜欢的圣诞礼物，是又能和你多过一个冬天。',
  '愿你拆到喜欢的礼物，也等到想见的人。圣诞快乐！',
  '下次见面，一起去喝热可可吧。我的棉花糖也分你一半。',
  '给忙了一整年的你寄一场雪。今晚先把烦恼放下，好好吃顿饭吧。'
];
let idea=0, lastSuggestion='';
$('#inspire').addEventListener('click',()=>{
  const tip = ideas[idea++ % ideas.length];
  if (!message.value.trim() || message.value===lastSuggestion){
    message.value=tip;
  } else {
    const next=message.value.trimEnd()+'\n'+tip;
    if (next.length>message.maxLength) {
      message.setCustomValidity('剩余字数不足，先精简一下正文吧。');
      message.reportValidity();
      message.setCustomValidity('');
      return;
    }
    message.value=next;
  }
  message.dispatchEvent(new Event('input'));
  lastSuggestion=message.value===tip?tip:'';
  $('#inspire').textContent=lastSuggestion?'✧ 换一句':'✧ 再加一句';
  message.scrollTop=message.scrollHeight;
});
message.addEventListener('input',()=>{
  if(message.value!==lastSuggestion) lastSuggestion='';
  $('#inspire').textContent=message.value.trim()?'✧ 加一句祝福':'✧ 帮我想一句';
});

function reveal(lines, source) {
  const text = lines[source.index % lines.length];
  source.index++;
  const bubble = $('#surprise');
  clearTimeout(surpriseTimer);
  bubble.textContent = text;
  bubble.hidden = false;
  surpriseTimer = setTimeout(() => bubble.hidden = true, 4200);
  lightTree();
}
const gifts = ['送你一张「下次见面，抱一下」兑换券。', '你拆到了一整年的好梦。', '送你一个可以理直气壮睡到自然醒的早晨。', '这盒子有点小，就先装一颗流星吧。'];
const snowman = ['嘘，我把冬天最甜的橘子藏在雪里啦。', '你的鼻子也冻红了吗？', '谢谢你来看我，围巾分你一半！', '我许了个愿，明年还在这里见。'];
for (const [selector, lines] of [['.gifts',gifts],['.snowman',snowman]]) {
  const cycle = {index:0};
  $(selector).addEventListener('click', () => reveal(lines, cycle));
}

const weather = $('#weather');
let falling=!reduced.matches;
let portrait,W,H,flakes=[],frame=0,lastTree=0,lastSnow=0,nextTree=0,nextSnow=0,lastRAF=0;
let treeDirty=true,snowDirty=true,fullAspect=1,treeFPS=60;
const snowCanvas=$('#snow'),snow=snowCanvas.getContext('2d');
let glowCanvas=$('#lights'),backend=null,glow=null,fallback=false;
const particleButton=$('[data-fir="particles"]'),classicButton=$('[data-fir="classic"]');
function newCanvas(old){
  const fresh=document.createElement('canvas');fresh.id=old.id;fresh.setAttribute('aria-hidden','true');
  fresh.style.cssText=old.style.cssText;old.replaceWith(fresh);return fresh;
}
try{backend=createTreeGPU(glowCanvas);if(backend&&/swiftshader|llvmpipe|software rasterizer|basic render driver/i.test(backend.renderer())){backend=null;}}catch(e){console.warn('Tree renderer unavailable:',e);}
if(!backend){glowCanvas=newCanvas(glowCanvas);glow=glowCanvas.getContext('2d');fallback=true;treeFPS=30;}
else glow=backend.ctx;
let fir;
try{fir=createFir(glowCanvas,$(".tree"),reduced,schedule,backend?.ctx);}
catch(e){console.warn('Tree atlas unavailable:',e.message);glowCanvas=newCanvas(glowCanvas);glow=glowCanvas.getContext('2d');backend=null;fallback=true;treeFPS=30;fir=createFir(glowCanvas,$(".tree"),reduced,schedule);}
let style='particles';
function disableParticles(message){
  fallback=true;style='classic';treeFPS=30;
  particleButton.setAttribute('aria-pressed','false');particleButton.disabled=true;
  particleButton.title='当前浏览器的图形加速不可用';
  classicButton.setAttribute('aria-pressed','true');notify(message,5500);
}
function fallbackToClassic(message){
  if(fallback)return;
  // Replacing once on an actual GL failure is deliberate; no dynamic backing
  // store resizing or density changes occur during ordinary animation.
  stopFrames();glowCanvas=newCanvas(glowCanvas);glow=glowCanvas.getContext('2d');backend=null;
  geometryKey='';disableParticles(message);fir.useFallback(glowCanvas);fitGlow();schedule();
}
if(fallback){disableParticles('当前浏览器未提供可用的图形加速，已开启经典松枝树。');fir.setStyle('classic');}
else glowCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallbackToClassic('图形加速暂时不可用，已切换到经典松枝树。');});
for(const button of document.querySelectorAll('[data-fir]')){
  button.addEventListener('click',()=>{
    if(button.disabled||button.getAttribute('aria-pressed')==='true')return;
    style=button.dataset.fir;
    particleButton.setAttribute('aria-pressed',String(style==='particles'));
    classicButton.setAttribute('aria-pressed',String(style==='classic'));
    fir.setStyle(style);
    treeFPS=fallback?30:60;resetPacing();schedule();
  });
}
function lightTree(){fir.flash();}
let geometryKey='';
function resolution(w,h,cap,maxPixels){
  return Math.min(devicePixelRatio||1,cap,Math.sqrt(maxPixels/Math.max(1,w*h)),4096/Math.max(1,w,h));
}
function fitSnow(){
  const ratio=resolution(W,H,2,2200000);
  const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
  if(snowCanvas.width!==w||snowCanvas.height!==h){snowCanvas.width=w;snowCanvas.height=h;}
  snow.setTransform(w/W,0,0,h/H,0,0);snowDirty=true;
}
function fitGlow(){
  const scene=glowCanvas.parentElement;
  const width=portrait?941:1672,height=portrait?1672:941;
  const x=portrait?0:550,y=portrait?650:0,cw=width-x,ch=height-y;
  const sw=Math.max(1,scene.clientWidth),sh=Math.max(1,scene.clientHeight);
  fullAspect=sw/sh;
  const cssw=sw*cw/width,cssh=sh*ch/height;
  // Fixed, sharp DPR: native up to 3x, with a 2.8MP allocation ceiling.
  // Never lower resolution or remove particles in response to frame timing.
  const ratio=resolution(cssw,cssh,fallback?2:3,2800000);
  const w=Math.max(1,Math.round(cssw*ratio)),h=Math.max(1,Math.round(cssh*ratio));
  const key=[w,h,x,y,cw,ch,sw,sh].join('/');
  if(key===geometryKey)return;
  geometryKey=key;
  glowCanvas.style.left=x/width*100+'%';glowCanvas.style.top=y/height*100+'%';
  glowCanvas.style.width=cw/width*100+'%';glowCanvas.style.height=ch/height*100+'%';
  if(glowCanvas.width!==w||glowCanvas.height!==h){glowCanvas.width=w;glowCanvas.height=h;}
  glowCanvas.dataset.backend=fallback?'canvas-classic':'webgl';
  if(backend)glow.setScene(x,y,cw,ch,width,height);
  else glow.setTransform(w/cw,0,0,h/ch,-x*w/cw,-y*h/ch);
  treeDirty=true;nextTree=0;
}
function resize(){
  const w=Math.max(1,snowCanvas.offsetWidth),h=Math.max(1,snowCanvas.offsetHeight);
  portrait=matchMedia('(max-aspect-ratio: 9/10)').matches;
  if(!flakes.length||W!==w||H!==h){
    W=w;H=h;fitSnow();
    flakes=Array.from({length:Math.min(190,Math.max(56,W*H/9000))},()=>{
      const depth=Math.random()**2;
      return{x:Math.random()*W,y:Math.random()*H,radius:.65+depth*(W>700?2.5:1.6),speed:18+depth*46,alpha:.22+Math.random()*.56,phase:Math.random()*6.28};
    });
  }else fitSnow();
  fitGlow();schedule();
}
function drawSnow(t,dt){
  snow.clearRect(0,0,W,H);if(!falling)return;snow.fillStyle='#fff';
  for(const f of flakes){
    f.y+=f.speed*dt;f.x+=(6+Math.sin(t*.001+f.phase)*15)*dt;
    if(f.y>H+6){f.y=-6;f.x=Math.random()*W;}if(f.x>W+6)f.x=-4;
    snow.globalAlpha=f.alpha*(.8+.2*Math.sin(t*.0016+f.phase));
    snow.beginPath();snow.arc(f.x,f.y,f.radius,0,Math.PI*2);snow.fill();
  }
}
function active(){return !document.hidden&&!paper.open;}
function enqueue(){if(!frame&&active())frame=requestAnimationFrame(draw);}
function schedule(){treeDirty=true;enqueue();}
let windowStart=0,samples=0,costSum=0,gaps=0,slowGaps=0,goodWindows=0,upgradeAfter=0;
function resetPacing(){windowStart=0;samples=costSum=gaps=slowGaps=goodWindows=0;lastRAF=0;nextTree=nextSnow=0;}
function stopFrames(){cancelAnimationFrame(frame);frame=0;lastTree=lastSnow=0;resetPacing();}
function deadline(next,t,period){return !next||t-next>period?t+period:next+period;}
function pace(t,cost,gap){
  if(fallback||reduced.matches)return;
  if(!windowStart)windowStart=t;
  if(cost!==null){samples++;costSum+=cost;}
  if(gap>0){gaps++;if(gap>23)slowGaps++;}
  if(t-windowStart<1100||samples<6)return;
  const costly=costSum/samples>11.5,missed=gaps>0&&slowGaps/gaps>.30;
  if(treeFPS===60&&(costly||missed)){treeFPS=30;upgradeAfter=t+9000;nextTree=0;goodWindows=0;}
  else if(treeFPS===30&&!costly&&!missed&&costSum/samples<7&&t>=upgradeAfter){
    if(++goodWindows>=4){treeFPS=60;nextTree=0;goodWindows=0;}
  }else goodWindows=0;
  windowStart=t;samples=costSum=gaps=slowGaps=0;
}
function draw(t){
  frame=0;if(!active())return;
  const gap=lastRAF?t-lastRAF:0;lastRAF=t;
  const still=reduced.matches,snowPeriod=1000/60,treePeriod=1000/treeFPS;
  if(snowDirty||(falling&&(!nextSnow||t>=nextSnow-1))){
    const dt=lastSnow?Math.min(.12,Math.max(0,(t-lastSnow)/1000)):0;
    drawSnow(t,dt);lastSnow=t;snowDirty=false;nextSnow=deadline(nextSnow,t,snowPeriod);
  }
  let cost=null;
  if(still?treeDirty:(!nextTree||t>=nextTree-1)){
    const dt=lastTree?Math.min(.12,Math.max(0,(t-lastTree)/1000)):0;
    lastTree=t;nextTree=deadline(nextTree,t,treePeriod);treeDirty=false;
    const begin=performance.now();
    try{fir.draw(t,dt,portrait,musicPulse(),falling,fullAspect);}
    catch(e){if(!fallback){console.warn('Tree renderer switched to Canvas:',e.message);fallbackToClassic('图形加速暂时不可用，已切换到经典松枝树。');return;}throw e;}
    cost=performance.now()-begin;
  }
  pace(t,cost,gap);if(falling||!still||treeDirty||snowDirty)enqueue();
}
function changeSnow(value){
  falling=value;weather.setAttribute('aria-pressed',String(value));weather.title=value?'暂停飘雪':'开启飘雪';
  snowDirty=true;lastSnow=nextSnow=0;schedule();
}
weather.addEventListener('click',()=>changeSnow(!falling));
reduced.addEventListener('change',()=>{stopFrames();changeSnow(!reduced.matches);});
document.addEventListener('visibilitychange',()=>{stopFrames();if(!document.hidden)schedule();});
window.addEventListener('resize',resize);
new ResizeObserver(resize).observe($('.card'));
resize();changeSnow(falling);
