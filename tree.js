// A pine built in cylindrical coordinates. Each branch, bauble and light is
// projected into the scene in real time. The original painting contains no tree.
function createFir(canvas, control, reduced, invalidate) {
  const ctx = canvas.getContext('2d');
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
  let seed=122512;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const clamp=n=>Math.max(0,Math.min(n,1));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const palette=['#fff8d5','#ffc665','#ffffee','#ff925c','#ffe58d','#ffeec8'];
  const ballColors=[
    ['#ffb783','#ff3926','#c50813','#760217','#330616'],
    ['#fffec2','#ffc342','#e78304','#9b3d0a','#46191d'],
    ['#cff6ff','#4ccbd5','#0e7191','#0a456b','#061938']
  ];
  function tile(w,h,draw) {
    const layer=document.createElement('canvas');
    layer.width=w; layer.height=h;
    draw(layer.getContext('2d'));
    return layer;
  }
  function poly(g,shape,fill){
    g.fillStyle=fill; g.beginPath();
    for(const [x,y] of shape) g.lineTo(x,y);
    g.closePath(); g.fill();
  }
  function orb(g,x,y,r,fill) {
    g.fillStyle=fill;
    g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  const halo=tile(112,112,g=>{
    const grad=g.createRadialGradient(56,56,0,56,56,56);
    for(const [t,a] of [[0,1],[.1,.81],[.26,.38],[.5,.13],[1,0]])
      grad.addColorStop(t,'rgba(255,167,36,'+a+')');
    g.fillStyle=grad;g.fillRect(0,0,112,112);
  });
  function light(x,y,r,opacity) {
    ctx.globalAlpha=clamp(opacity);
    ctx.drawImage(halo,x-r,y-r,2*r,2*r);
  }
  const glint=tile(100,100,g=>{
    g.translate(50,50);
    g.fillStyle='#fffae0';
    g.beginPath(); g.moveTo(0,-50);
    for(let i=0;i<4;i++){
      g.quadraticCurveTo(1,-1,50,0); g.rotate(tau/4);
    }
    g.fill();
  });
  function twinkle(x,y,r,opacity) {
    ctx.globalAlpha=clamp(opacity);
    ctx.drawImage(glint,x-.83*r,y-r,1.66*r,2*r);
  }
  const crown=tile(250,250,g=>{
    g.translate(125,125);
    const points=Array.from({length:10},(_,i)=>{
      const radius=i%2?51:116;
      return [sin(i*tau/10)*radius,-cos(i*tau/10)*radius];
    });
    g.lineWidth=5;g.lineJoin='round';g.strokeStyle='#ffe298';
    poly(g,points,'#ffd773');g.stroke();
    for(let i=0;i<10;i++){
      const [x,y]=points[i];
      const grad=g.createLinearGradient(0,0,x,y);
      grad.addColorStop(0,i%2?'#ffe577':'#fffbc5');
      grad.addColorStop(1,['#fffac9','#fa9922','#ffd958','#e37417','#ffe895','#f2a02a','#ffdc4b','#fd9615','#fff4a5','#e78712'][i]);
      poly(g,[[0,0],points[i],points[(i+1)%10]],grad);
    }
    poly(g,points.map(([x,y])=>[x*.87,y*.87]),'#fff6a533');
    g.strokeStyle='#fff5b9';g.lineWidth=1.8;g.stroke();
  });
  const ornaments=ballColors.map(colors=>tile(128,154,g=>{
    g.translate(64,90);
    g.fillStyle='#7b4218';g.fillRect(-14,-67,28,13);
    for(let i=-12;i<13;i+=5){g.fillStyle='#ffdb70';g.fillRect(i,-67,3,14);}
    g.strokeStyle='#ffca69';g.lineWidth=3;g.beginPath();g.arc(0,-71,9,0,tau);g.stroke();
    const grad=g.createRadialGradient(-21,-25,1,-4,-5,66);
    colors.forEach((color,i)=>grad.addColorStop(i/4,color));
    orb(g,0,0,57,grad);
    g.lineWidth=2.6;g.strokeStyle='#ffd697bc';g.stroke();
    g.beginPath();g.arc(0,0,50,.27,2.24);
    g.strokeStyle='#ffa44b';g.lineWidth=3;g.stroke();
    g.beginPath();g.arc(0,0,48,3.47,4.17);
    g.strokeStyle='#fffac4d4';g.lineWidth=4;g.stroke();
    orb(g,-21,-26,9,'#fff4daed');orb(g,-8,-33,4,'white');
    g.drawImage(glint,0,-21,43,43);
    for(let i=0;i<16;i++)orb(g,Math.cos(i*tau/16)*38,Math.sin(i*tau/16)*38,1.6,'#fff6cb9e');
  }));

  // Prepaint individual sprays of needles. Only the projected sprays are cached,
  // so the branches can turn freely without a per-frame brushstroke cost.
  function sprig(index){
    return tile(196,256,g=>{
      g.translate(98,8);
      let offset=rnd()*13-6;
      const snowy=index%4!==0;
      function brush(x,y,u,v,size,color,curve){
        g.fillStyle=color;
        g.beginPath();g.moveTo(x-size,y);
        g.quadraticCurveTo((x+u)*.5+curve-size,(y+v)*.5,u,v);
        g.quadraticCurveTo((x+u)*.5+curve+size,(y+v)*.5,x+size,y);
        g.fill();
      }
      for(let pass=0;pass<3;pass++){
        const dark=['#041d32','#072338','#082e3c','#082330'];
        const mid=['#083945','#0e4848','#0d3546','#0d4b4f','#0c3344'];
        const pale=['#3e817a','#255962','#185f60','#12535d','#589687'];
        const snow=['#e2eaff','#b7d3f4','#d2e6ff','#f4f6ff','#94b6e3'];
        const colors=[dark,mid,pale][pass];
        for(let j=18;j>=0;j--){
          const p=j/18;
          const span=66*(1-p*.7)+5*rnd();
          const y=10+p*161;
          for(const side of [-1,1]){
            const stop=span*(.7+rnd()*.35)*side+offset*p;
            const down=y+(32+rnd()*33);
            if(pass===0)brush(offset*p,y,stop,down,24,dark[1],-6*side);
            for(let k=0;k<8;k++){
              const q=k/9, base=offset*p+stop*q*.7;
              const x=stop*(.48+rnd()*.68);
              const d=down-14+rnd()*24;
              brush(base,y+q*18,x,d,pass===0?7:2+rnd()*3,colors[Math.floor(rnd()*colors.length)],side*(2+rnd()*5));
            }
          }
          if(pass===2 && snowy && j<17){
            const x=offset*p, v=span*(.74+.24*rnd());
            for(const side of [-1,1]){
              const u=x+side*v;
              brush(x,y-10,u,y+37,17,'#648abc',side*12);
              for(let k=0;k<7;k++) brush(x+side*rnd()*14,y-10+rnd()*12,u*(.32+rnd()*.7),y+16+rnd()*19,4+rnd()*5,snow[Math.floor(rnd()*snow.length)],10*side);
            }
          }
        }
      }
    });
  }
  // The expensive branch textures are only prepared when their style is selected.
  let tiers;
  function prepareBranches(){
    if(tiers)return;
    const sprays=Array.from({length:16},(_,i)=>sprig(i));
    tiers=Array.from({length:11},(_,i)=>{
    const r=46+25*i, y=119+52*i, count=12+i*3;
    return {r,y,branches:Array.from({length:count},(_,j)=>({
      a:(j+rnd()*.28)/count*tau+i*2.4, end:y+(rnd()-.5)*28,
      radius:r*(.95+rnd()*.12),img:sprays[Math.floor(rnd()*sprays.length)]
    }))};
    });
  }
  const baubles=[];
  for(let i=0;i<6;i++){
    const n=5+2*i;
    for(let j=0;j<n;j++)baubles.push({
      a:tau*(j+.26*rnd())/n+i*2.6,y:127+i*88+rnd()*43,
      r:12+4*rnd()+i*1.08,type:[0,1,0,1,0,2,0][(j+2*i)%7]
    });
  }
  const sparkles=Array.from({length:1500},(_,i)=>{
    const a=rnd()*tau, v=Math.sqrt(rnd()), h=45+v*605;
    const r=.44*h*(.9+.14*rnd()), f= (i%3===0?.55+.44*Math.sqrt(rnd()):.96+.08*rnd());
    return {a,h,r,k:rnd(),phase:rnd()*tau,c:palette[i%palette.length],
      tx:264*f*sin(a)**3,ty:295-f*16.6*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))};
  });

  let angle=.4, velocity=0, start=-8000, drag, moved=false, high=false, flash=-5000;
  const particles=createParticlePine(ctx,{tile,light,twinkle,orb});
  let particleMode=true;
  function setStyle(mode){
    particleMode=mode==='particles';
    if(!particleMode)prepareBranches();
    high=false;
    start=-8000;
    invalidate();
  }
  function burst(now=performance.now()) {
    if(reduced.matches) high=!high;
    else if(now-start>4650) start=now;
    else flash=now;
    invalidate();
  }
  control.addEventListener('click',e=>{
    if(!moved || !e.detail) burst();
    moved=false;
  });
  control.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0) return;
    control.setPointerCapture(e.pointerId);
    moved=false;velocity=0;drag={start:e.clientX,last:e.clientX,id:e.pointerId};
  });
  control.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    if(Math.abs(e.clientX-drag.start)>5) moved=true;
    if(moved) {
      const offset=(e.clientX-drag.last)*4/control.clientWidth;
      angle+=offset;
      velocity=Math.max(-3,Math.min(3,offset*32));
      drag.last=e.clientX;invalidate();
    }
  });
  control.addEventListener('lostpointercapture',()=>{drag=null;});
  control.addEventListener('keydown',e=>{
    if(e.key!=='ArrowRight' && e.key!=='ArrowLeft')return;
    e.preventDefault();angle+=e.key==='ArrowRight'?.28:-.28;invalidate();
  });

  const pathWide=new Path2D('M0 0H1672V940H0Z M941 920L956 803L963 791L1009 786L1012 748L1036 744L1028 732Q1043 691 1082 724Q1124 684 1137 741L1152 744L1160 756Q1177 767 1184 763Q1215 727 1233 763L1230 778L1243 788Q1257 768 1273 782Q1284 762 1293 787L1316 792L1320 909Z M1343 883L1356 774L1377 723L1341 671L1351 651L1390 695L1410 682L1405 651L1413 629L1440 602L1515 575L1550 706L1540 902Z');
  const pathTall=new Path2D('M0 0H941V1672H0Z M357 1590L363 1471L413 1469L413 1429L431 1425Q436 1377 465 1409Q499 1372 521 1421L533 1425L554 1435Q596 1413 601 1457L613 1468Q634 1436 657 1465L673 1472L677 1589Z M686 1580L695 1460L718 1402L682 1360L696 1340L738 1378L739 1327L761 1297L856 1261L912 1575Z');

  function draw(t,dt,portrait,pulse,falling,quality,fullAspect){
    const still=reduced.matches;
    const clock=still?0:t*.001;
    if(!drag&&!still){angle+=(.092+velocity)*dt;velocity*=Math.exp(-dt*3.8);}
    const elapsed=still?10:(t-start)*.001;
    const morph=still?Number(high):smooth(elapsed/1.55)*(1-smooth((elapsed-2.96)/1.65));
    const scatter=sin(morph*Math.PI);
    const wave=still?0:Math.max(0,1-(t-flash)/1800);
    const turn=angle+morph*2.6;
    const beat=still?0:pulse;
    const width=portrait?941:1672, height=portrait?1672:941;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.clip(portrait?pathTall:pathWide,'evenodd');
    ctx.translate(portrait?486:1143,portrait?913:132);
    const ratio=fullAspect/(width/height);
    const scale=portrait?.806:1;
    ctx.scale(scale*Math.min(1.18,Math.max(.76,1/ratio)),scale);
    const opacity=1-smooth(morph*1.65);
    if(particleMode && opacity>.01){
      particles.draw(clock,turn,beat,wave,opacity,falling&&!still,portrait,quality);
    }else if(opacity>.01){
      ctx.globalAlpha=opacity;
      ctx.save();
      ctx.translate(0,654);
      ctx.scale(1,.17);
      const shade=ctx.createRadialGradient(0,0,30,0,0,364);
      shade.addColorStop(0,'#061337c9');shade.addColorStop(.62,'#12286293');shade.addColorStop(1,'#29478500');
      orb(ctx,0,0,365,shade);
      ctx.restore();
      const trunk=ctx.createLinearGradient(-260,0,260,0);
      trunk.addColorStop(0,'#092a42');trunk.addColorStop(.42,'#063640');trunk.addColorStop(.83,'#061c32');
      poly(ctx,[[0,27],[-253,611],[0,659],[253,611]],trunk);
      for(let i=tiers.length-1;i>=0;i--){
        const {branches,r,y}=tiers[i];
        const layers=[];
        const count=Math.ceil(branches.length*quality.branches);
        for(let j=0;j<count;j++){
          const b=branches[Math.floor(j*branches.length/count)];
          const azimuth=b.a+turn, front=cos(azimuth);
          if(front<-.52)continue;
          layers.push({b,front,x:sin(azimuth)*b.radius});
        }
        layers.sort((l,r)=>l.front-r.front);
        for(const {b,front,x} of layers){
          const end=b.end+front*r*.116;
          const lengthX=x*.46;
          const lengthY=68+i*3+front*19;
          const len=Math.hypot(lengthX,lengthY);
          ctx.save();
          ctx.translate(x-lengthX,end-lengthY);
          ctx.rotate(-Math.atan2(lengthX,lengthY));
          const w=(56+i*6.5)*(1+.4*front);
          ctx.drawImage(b.img,-w*.5,-11,w,len+21);
          ctx.restore();
        }
      }
      // Wrap a lit wire around the surface, with the rear arcs occluded.
      const stride=Math.round(420*quality.ribbon);
      let pen=false;
      ctx.beginPath();
      const lamps=[];
      for(let i=0;i<=stride;i++){
        const f=i/stride, a=f*5.34*tau+turn+.25, z=cos(a);
        if(z<-.22){pen=false;continue;}
        const r=27+269*f;
        const x=r*sin(a),y=58+560*f+z*r*.115+5*sin(5*a+.3);
        if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        pen=true;
        if(i%(f<.25?5:f<.56?3:2)===0) lamps.push([x,y,z,i]);
      }
      ctx.lineWidth=2.3;ctx.strokeStyle='#ffc660';ctx.stroke();
      for (const b of baubles) {
        const a=b.a+turn,z=cos(a);
        if(z<.06)continue;
        const x=(b.y*.422-4)*sin(a),y=b.y+z*b.y*.05;
        const size=b.r*(.86+.22*z);
        ctx.drawImage(ornaments[b.type],x-size,y-size*1.41,size*2,size*2.4);
      }
      ctx.globalCompositeOperation='lighter';
      for (const [x,y,z,i] of lamps) {
        const lum=(.62+.18*sin(clock*3.3+i*4)+beat*.24+wave*.3)*opacity;
        const sz=3.7+z*1.1+beat*.55;
        light(x,y,sz*7.25,lum);
        ctx.globalAlpha=opacity;
        orb(ctx,x,y,sz,'#fff6c6');
        if(sin(clock*2+i*5)>.88) twinkle(x,y,16,lum);
      }
      ctx.globalCompositeOperation='source-over';
    }
    // A rotating field of golden specks reshapes into a heart, then returns.
    ctx.globalCompositeOperation='lighter';
    const amount=Math.round((morph>0||wave>.1?1500:particleMode?125:610)*quality.spark);
    for(let i=0;i<amount;i++){
      const p=sparkles[i], a=p.a+turn+clock*.035;
      let x=p.r*sin(a), y=p.h+cos(a)*p.r*.14;
      if(morph===0 && cos(a)<-.12 && i%6!==0)continue;
      const glimmer=.52+.48*sin(clock*2+p.phase);
      if(morph>0){
        const k=1+sin(clock*5.3)*.037;
        x=x*(1-morph)+p.tx*k*morph+scatter*(p.k+.4)*186*sin(p.phase+2*morph);
        y=y*(1-morph)+(p.ty*k+2*sin(a+clock))*morph+scatter*143*cos(p.phase+2*morph);
      }
      const r=(.6+1.6*p.k+glimmer*.56)*(1+morph*.38+wave*.46);
      const v=(.32+.66*glimmer)*(.83+morph*.3);
      if(morph>0&&i%Math.max(4,quality.haloStride*2)===0)light(x,y,r*6,v*morph);
      ctx.globalAlpha=clamp(v);
      ctx.fillStyle=p.c;ctx.fillRect(x-r*.5,y-r*.5,r,r);
      if((i%33===0 || (morph>.1 && i%15===0))&&glimmer>.68)twinkle(x,y,r*5,v);
    }
    for(let i=0;i<Math.round(66*quality.snow);i++){
      const f=(clock*.12+i*.618)%1,a=clock*.8+i*3.5;
      const x=sin(a)*(80+250*(1-f)),y=640-650*f;
      const power=sin(f*Math.PI)*(.5+.43*cos(clock*3+i));
      light(x,y,13,power);
      if(power>.54)twinkle(x,y,6,power);
    }
    const shine=.8+.14*sin(clock*2.3)+.14*beat+wave*.34;
    light(0,0,146+wave*86,shine);
    ctx.globalCompositeOperation='source-over';
    const size=61+2.3*sin(clock*2)+1.5*beat;
    if(particleMode)particles.star(clock,size,shine);
    else {ctx.globalAlpha=1;ctx.drawImage(crown,-size,-size,2*size,2*size);}
    ctx.globalCompositeOperation='lighter';
    light(0,0,39,.56);twinkle(0,0,31,shine*.63);
    ctx.restore();
  }
  return {draw,setStyle,flash(){flash=performance.now();invalidate();}};
}
