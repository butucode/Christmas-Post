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
  if (paper.open) paper.close();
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

const trifold=$('#trifold'),editor=$('#letterEditor'),unseal=$('#unseal');
const cardPanels=[$('#recipientFace'),$('#cardMessage'),$('#signatureFace')];
let cardRun=0,cardTimers=[];
function cancelCardTimers(){for(const timer of cardTimers)clearTimeout(timer);cardTimers=[];cardRun++;}
function resetCard(){
  cancelCardTimers();paper.classList.add('card-reset');paper.dataset.cardState='closed';
  $('.tri-stage').style.removeProperty('--reading-h');
  unseal.hidden=false;unseal.disabled=false;
  for(const pane of cardPanels){pane.inert=true;pane.setAttribute('aria-hidden','true');}
  $('#cardBody').scrollTop=0;$('.card-more').hidden=true;
}
function portraitCard(){return matchMedia('(max-aspect-ratio:9/10)').matches;}
function expandReadingPanel(){
  if(!portraitCard())return;
  const body=$('#cardBody'),stage=$('.tri-stage'),extra=body.scrollHeight-body.clientHeight;
  if(extra>3)stage.style.setProperty('--reading-h',Math.ceil(stage.offsetHeight+extra+8)+'px');
}
function showCardOverflow(){
  const body=$('#cardBody');$('.card-more').hidden=portraitCard()||body.scrollHeight<=body.clientHeight+3;
}
function revealCard(){
  if(!paper.open||!paper.classList.contains('reading'))return;
  // Once the flaps open, a portrait card grows its center to fit the entire
  // letter. The user scrolls the whole card, rather than a tiny nested area.
  expandReadingPanel();paper.dataset.cardState='open';unseal.hidden=true;
  for(const pane of cardPanels){pane.inert=false;pane.removeAttribute('aria-hidden');}
  showCardOverflow();$('#cardTitle').focus({preventScroll:true});
}
function queueCard(delay,fn){
  const token=cardRun;cardTimers.push(setTimeout(()=>{if(token===cardRun&&paper.open&&paper.classList.contains('reading'))fn();},delay));
}
function unsealCard(){
  if(!paper.open||!paper.classList.contains('reading')||paper.dataset.cardState!=='closed')return;
  unseal.disabled=true;
  if(reduced.matches){revealCard();return;}
  paper.dataset.cardState='untying';
  queueCard(510,()=>{paper.dataset.cardState='unfolding';});
  queueCard(1590,revealCard);
}
function closePost(){resetCard();paper.close();}
unseal.addEventListener('click',unsealCard);
reduced.addEventListener('change',()=>{if(reduced.matches&&paper.open&&paper.classList.contains('reading')&&['untying','unfolding'].includes(paper.dataset.cardState)){cancelCardTimers();revealCard();}});
window.addEventListener('resize',()=>{if(paper.open&&paper.dataset.cardState==='open'){expandReadingPanel();showCardOverflow();}});
function show(mode) {
  resetCard();
  $('#surprise').hidden = true;
  $('.toast').hidden = true;
  const reading=mode==='read',composing=mode==='compose',preview=mode==='preview';
  const letter=preview?draft:currentLetter;
  paper.classList.toggle('reading',reading);
  paper.setAttribute('aria-labelledby',reading?'cardTitle':'paperTitle');
  trifold.hidden=!reading;editor.hidden=reading;
  $('#paperTitle').textContent=composing?'写封圣诞信':preview?'来信预览':'圣诞来信';
  $('#read').hidden=composing;
  $('#read .actions').hidden=preview;
  $('#share').hidden=!preview;$('#compose').hidden=!composing;$('#manual').hidden=true;
  if(!composing){
    $('#letterTo').textContent=letter.to+'：';$('#letterBody').textContent=letter.body;$('#letterFrom').textContent='—— '+letter.from;
    if(reading){$('#cardTo').textContent=letter.to;$('#cardBody').textContent=letter.body;$('#cardFrom').textContent='—— '+letter.from;}
  }
  if(preview){
    $('#copy span').textContent='复制分享链接';
    $('#instructions').textContent=local?'当前是本地预览。填入上线后的网页地址，即可生成分享链接。':'把链接发给朋友，打开后就能拆开这封信。';
    $('#hostField').hidden=!local;
  }
  if(!paper.open)paper.showModal();
  // Flush the reset pose before enabling transitions, even on a rapid reopen.
  void trifold.offsetWidth;paper.classList.remove('card-reset');
  stopFrames();paper.scrollTop=0;
  (reading?unseal:$('#letterEditor .close')).focus({preventScroll:true});
}
$('#open').addEventListener('click',()=>show('read'));
for(const id of ['write','reply','edit','cardReply'])$('#'+id).addEventListener('click',()=>show('compose'));
for(const button of document.querySelectorAll('#post .close'))button.addEventListener('click',closePost);
for(const id of ['back','cardBack'])$('#'+id).addEventListener('click',()=>{closePost();lightTree();});
paper.addEventListener('click',e=>{if(e.target===paper)closePost();});
paper.addEventListener('cancel',resetCard);
paper.addEventListener('close',()=>{
  // A previously closed dialog may already have been synchronously reopened.
  if(paper.open)return;
  resetCard();schedule();$('#address').value='';$('#manual').hidden=true;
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
