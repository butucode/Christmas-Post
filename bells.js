// James Pierpont, “Jingle, Bells.” College Songs (H. R. Waite, 1887), p. 70.
// https://en.wikisource.org/wiki/Page:College_Songs_(Waite,_1887).djvu/76
// Transposed for tuned bells. All sounds are generated here without audio downloads.
const Bells = (() => {
  const beat = 60/146;
  const rate = 22050;
  const score = [
    // Each bar lasts eight ticks. The second entry gives the bell accompaniment.
    ['E E E2 E E E2',          [48,55,60,64]],
    ['E G C1.5 D0.5 E4',       [48,55,60,64]],
    ['F F F1.5 F0.5 F E E E0.5 E0.5',[53,57,60,65,48,55,60,64]],
    ['E D D C D G3',           [55,59,62,65]],
    ['E E E2 E E E2',          [48,55,60,64]],
    ['E G C1.5 D0.5 E4',       [48,55,60,64]],
    ['F F F1.5 F0.5 F E E E0.5 E0.5',[53,57,60,65,48,55,60,64]],
    ['G G F D C4',             [55,59,62,65,48,55,60,64]],
    ['g0.5 g0.5 E D C g3 g',   [48,55,60,64]],
    ['g E D C a3 a',           [48,55,60,64,53,57,60,65]],
    ['a F E D b3 b',           [50,57,62,65,55,59,62,65]],
    ['G G F D E2 C g',         [55,59,62,65,48,55,60,64]],
    ['g E D C g3 g',           [48,55,60,64]],
    ['g E D C a3 a',           [48,55,60,64,53,57,60,65]],
    ['a F E D G G G G',        [50,57,62,65,55,59,62,65]],
    ['A G F D C4',             [55,59,62,65,48,55,60,64]]
  ];
  const notes = {g:67,a:69,b:71,C:72,D:74,E:76,F:77,G:79,A:81};
  const length = Math.round(rate*beat*128);

  function render() {
    const mix = [new Float32Array(length),new Float32Array(length)];
    const samples = new Map();
    function bell(n) {
      if (samples.has(n)) return samples.get(n);
      const sample = new Float32Array(rate*2);
      const w = 2*Math.PI*440*2**((n-69)/12)/rate;
      // Short inharmonic attack, longer pitch and a pair of gently beating partials.
      for (const [ratio,volume,release] of [[1,.68,.47],[1.0028,.23,.39],[2,.19,.27],[2.71,.092,.115],[4.08,.071,.095],[5.43,.032,.06],[.5,.13,.29]]) {
        const step=w*ratio;
        let level=volume;
        const decay=Math.exp(-1/(rate*release));
        for(let i=0;i<sample.length;i++){
          sample[i]+=level*Math.sin(step*i);
          level*=decay;
        }
      }
      for(let i=0;i<sample.length;i++) sample[i]*=Math.min(1,i/66,(sample.length-i)/1800);
      samples.set(n,sample);
      return sample;
    }
    function strike(sample,tick,gain,pan) {
      let j=Math.round(tick*rate*beat)%length;
      for(let i=0;i<sample.length;i++){
        const v=sample[i]*gain;
        mix[0][j]+=v*(1-pan);
        mix[1][j]+=v*(1+pan);
        if(++j===length)j=0;
      }
    }
    const sleigh=new Float32Array(Math.floor(rate*.16));
    for(const hz of [3125,3800,4210,4752,5550,6001,6511,7244,8241,8852]){
      for(let i=0;i<sleigh.length;i++){
        const t=i/rate;
        sleigh[i]+=.16*Math.sin(2*Math.PI*hz*t)*Math.min(t*370,1)*Math.exp(-t*38);
      }
    }
    for(const [bar,[line,chords]] of score.entries()){
      const start=bar*8;
      let tick=start;
      for(const token of line.split(' ')){
        strike(bell(notes[token[0]]),tick,.26+(tick%4===0?.038:0),.11*Math.sin(tick*.31));
        tick+=Number(token.slice(1))||1;
      }
      for(const half of [0,1]){
        const t=start+4*half;
        const i=chords.length===8?half*4:0;
        strike(bell(chords[i]),t,.137,-.25);
        strike(bell(chords[i+1]),t+1,.058,.32);
        strike(bell(chords[i+2]),t+2,.074,-.13);
        strike(bell(chords[i+3]),t+3,.05,.29);
        strike(sleigh,t+.04,.057,.28);
        strike(sleigh,t+2.03,.035,-.28);
      }
    }
    for(const [side,signal] of mix.entries()){
      const dry=signal.slice();
      for(const [delay,vol] of [[.063,.137],[.103,.096],[.149,.068],[.207,.046],[.299,.028],[.376,.017]]){
        const offset=Math.round((delay+side*.013)*rate);
        for(let i=0;i<length;i++) signal[(i+offset)%length]+=dry[i]*vol;
      }
    }
    return mix;
  }

  function setup(button,notify) {
    let ctx, source, output, origin=0, enabled=true;
    const state=()=>{
      const playing=Boolean(enabled && source && ctx.state==='running');
      button.setAttribute('aria-pressed', String(playing));
      button.title = playing ? '暂停《铃儿响叮当》' : '播放《铃儿响叮当》';
      button.setAttribute('aria-label',button.title);
    };
    function start() {
      if (!enabled || ctx.state!=='running') return state();
      if (!source) {
        const data=render();
        const buffer=ctx.createBuffer(2,length,rate);
        data.forEach((signal,i)=>buffer.getChannelData(i).set(signal));
        source=ctx.createBufferSource();
        output=ctx.createGain();
        output.gain.value=.69;
        source.loop=true;
        source.buffer=buffer;
        source.connect(output).connect(ctx.destination);
        origin=ctx.currentTime+.03;
        source.start(origin);
      }
      state();
    }
    function play(automatic) {
      enabled=true;
      try {
        if(!ctx){
          ctx=new (window.AudioContext || window.webkitAudioContext)();
          ctx.onstatechange=start;
        }
        if(ctx.state==='running') start();
        else if(!automatic) ctx.resume().then(start).catch(()=>notify('请在浏览器中允许播放声音。'));
        state();
      } catch { if(!automatic) notify('当前浏览器不支持播放铃声。'); }
    }
    button.addEventListener('click',()=>{
      if(button.getAttribute('aria-pressed')==='true'){
        enabled=false;
        state();
        ctx.suspend().catch(()=>{enabled=true;state();});
      } else play(false);
    });
    // Browsers that allow autoplay start AudioContext in the running state.
    play(true);
    return ()=>enabled && source && ctx.state==='running' ?
      Math.exp(-5*((Math.max(0,ctx.currentTime-origin)/beat)%1)) : 0;
  }
  return {setup,render,rate};
})();
