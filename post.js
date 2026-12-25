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

function show(mode) {
  $('#surprise').hidden = true;
  $('.toast').hidden = true;
  const composing = mode === 'compose';
  const preview = mode === 'preview';
  const letter = preview ? draft : currentLetter;
  $('#paperTitle').textContent = composing ? '写封圣诞信' : preview ? '来信预览' : '圣诞来信';
  $('#read').hidden = composing;
  $('#read .actions').hidden = preview;
  $('#share').hidden = !preview;
  $('#compose').hidden = !composing;
  $('#manual').hidden = true;
  if (!composing) {
    $('#letterTo').textContent = letter.to + '：';
    $('#letterBody').textContent = letter.body;
    $('#letterFrom').textContent = '—— ' + letter.from;
  }
  if (preview) {
    $('#copy span').textContent = '复制分享链接';
    $('#instructions').textContent = local ? '当前是本地预览。填入上线后的网页地址，即可生成分享链接。' : '把链接发给朋友，打开后就能拆开这封信。';
    $('#hostField').hidden = !local;
  }
  paper.classList.toggle('opening', mode === 'read');
  if (!paper.open) paper.showModal();
  cancelAnimationFrame(frame);frame=0;
  paper.scrollTop = 0;
  $('.close').focus({preventScroll:true});
}
$('#open').addEventListener('click', () => show('read'));
for (const id of ['write', 'reply', 'edit']) $('#'+id).addEventListener('click', () => show('compose'));
$('.close').addEventListener('click', () => paper.close());
$('#back').addEventListener('click', () => { paper.close(); lightTree(); });
paper.addEventListener('click', e => { if (e.target === paper) paper.close(); });
paper.addEventListener('close', () => {
  schedule();
  $('#address').value = '';
  $('#manual').hidden = true;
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
let falling = !reduced.matches;
let portrait, W, H, flakes, lastTime=0, frame;
const snowCanvas = $('#snow');
const glowCanvas = $('#lights');
const snow = snowCanvas.getContext('2d');
const glow = glowCanvas.getContext('2d');
const fir = createFir(glowCanvas,$(".tree"),reduced,schedule);
const treeOptions = document.querySelectorAll('[data-fir]');
for (const button of treeOptions) {
  button.addEventListener('click',()=>{
    if (button.getAttribute('aria-pressed')==='true') return;
    for (const option of treeOptions) option.setAttribute('aria-pressed',String(option===button));
    fir.setStyle(button.dataset.fir);
  });
}
function lightTree(){fir.flash();}

function fit(canvas, ctx, width, height) {
  const scale = Math.min(devicePixelRatio || 1, 1.6, 2300 / Math.max(canvas.offsetWidth, canvas.offsetHeight));
  canvas.width = Math.round(canvas.offsetWidth * scale);
  canvas.height = Math.round(canvas.offsetHeight * scale);
  ctx.setTransform(canvas.width / width,0,0,canvas.height / height,0,0);
}
function resize() {
  W = snowCanvas.offsetWidth;
  H = snowCanvas.offsetHeight;
  portrait = matchMedia('(max-aspect-ratio: 9/10)').matches;
  fit(snowCanvas,snow,W,H);
  fit(glowCanvas,glow,portrait?941:1672,portrait?1672:941);
  flakes = Array.from({length:Math.min(190,Math.max(56, W*H/9000))},() => {
    const depth = Math.random() ** 2;
    return {x:Math.random()*W,y:Math.random()*H,
      radius:.65 + depth*(W>700?2.5:1.6),speed:18 + depth*46,
      alpha:.22 + Math.random()*.56,phase:Math.random()*6.28};
  });
  schedule();
}
function drawSnow(t,dt) {
  snow.clearRect(0,0,W,H);
  if (!falling) return;
  snow.fillStyle = '#fff';
  for (const f of flakes) {
    f.y += f.speed*dt;
    f.x += (6 + Math.sin(t*.001+f.phase)*15)*dt;
    if (f.y>H+6) { f.y=-6; f.x=Math.random()*W; }
    if (f.x>W+6) f.x=-4;
    snow.globalAlpha=f.alpha*(.8+.2*Math.sin(t*.0016+f.phase));
    snow.beginPath();
    snow.arc(f.x,f.y,f.radius,0,Math.PI*2);
    snow.fill();
  }
}
function schedule(){
  if(!frame && !document.hidden && !paper.open) frame=requestAnimationFrame(draw);
}
function draw(t) {
  frame=0;
  const dt=Math.min(.08,(t-lastTime)/1000);
  if(dt<.03) {schedule();return;}
  lastTime=t;
  drawSnow(t,dt);
  fir.draw(t,dt,portrait,musicPulse(),falling);
  if(falling || !reduced.matches) schedule();
}
function changeSnow(value) {
  falling=value;
  weather.setAttribute('aria-pressed',String(falling));
  weather.title=falling?'暂停飘雪':'开启飘雪';
  schedule();
}
weather.addEventListener('click',()=>changeSnow(!falling));
reduced.addEventListener('change',()=>changeSnow(!reduced.matches));
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) {cancelAnimationFrame(frame);frame=0;}
  else schedule();
});
new ResizeObserver(resize).observe($('.card'));
resize();
changeSnow(falling);
