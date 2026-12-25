// Geometry is in the same tree-local coordinates as the illustrated pine.
// Cache the luminous grains once. Only projection and lighting change per frame.
function createParticlePine(ctx,{tile,light,twinkle,orb}) {
  const {sin,cos,PI}=Math, tau=PI*2;
  let seed=251206;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const noise=()=>random()+random()-1;
  const alpha=x=>Math.max(0,Math.min(x,1));
  function dot(core,glow) {
    return tile(40,40,g=>{
      const ink=g.createRadialGradient(20,20,0,20,20,20);
      ink.addColorStop(0,core);
      ink.addColorStop(.18,core);
      ink.addColorStop(.24,glow+'bc');
      ink.addColorStop(.38,glow+'45');
      ink.addColorStop(.65,glow+'16');
      ink.addColorStop(1,glow+'00');
      g.fillStyle=ink;g.fillRect(0,0,40,40);
    });
  }
  const grains=[
    dot('#47ff94','#00b654'),dot('#2deba6','#00bd78'),dot('#45ffbf','#00a782'),
    dot('#68caff','#126aff'),dot('#bbffe6','#18d8aa'),dot('#d1f2ff','#4f93e1'),
    dot('#fffefd','#96c7ff'),dot('#fff3bb','#ff9114'),dot('#ffbc54','#ff6b18')
  ];
  const cores=["#47ff94","#2deba6","#45ffbf","#68caff","#bbffe6","#d1f2ff","#fffefd","#fff3bb","#ffbc54"];
  const levels=[.24,.46,.72,1];
  function stamp(sprite,x,y,r,a){
    ctx.globalAlpha=alpha(a);
    ctx.drawImage(sprite,x-r,y-r,r*2,r*2);
  }
  // Gradually obscure the landscape behind the densest part of the point cloud.
  const shade=tile(760,800,g=>{
    for(let i=0;i<14;i++){
      const r=45+22*i;
      g.save();g.translate(380,102+46*i);g.scale(r,78+i*2);
      const fog=g.createRadialGradient(0,0,0,0,0,1);
      fog.addColorStop(0,'#021436f5');fog.addColorStop(.52,'#032338e0');
      fog.addColorStop(.78,'#022540a5');fog.addColorStop(1,'#05245000');
      g.fillStyle=fog;g.fillRect(-1,-1,2,2);g.restore();
    }
    g.save();g.translate(380,709);g.scale(1,.13);
    const pool=g.createRadialGradient(0,0,10,0,0,359);
    pool.addColorStop(0,'#061639e0');pool.addColorStop(.67,'#0c246e8a');pool.addColorStop(1,'#05388b00');
    orb(g,0,0,360,pool);g.restore();
    const fade=g.createLinearGradient(0,676,0,741);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
    g.globalCompositeOperation='destination-in';
    g.fillStyle=fade;g.fillRect(0,0,760,800);
  });
  const points=[];
  function point(a,r,y,size,tint,power) {
    points.push({sx:sin(a),sz:cos(a),r,y,size,img:grains[tint],
      tint,power,phase:random()*tau,speed:1.1+random()*2.2});
  }
  // The tree has a deep core and nine whorls. Each spray bends up at its tip.
  for(let i=0;i<1650;i++){
    const f=Math.sqrt(random());
    point(random()*tau,(.12+.85*random())*f*265,37+f*606,
      2.2+3.7*random(),[1,2,3,3,4][i%5],.33+random()*.49);
  }
  for(let tier=0;tier<9;tier++){
    const radius=46+tier*32, end=100+tier*66, count=7+tier*2;
    for(let n=0;n<count;n++){
      const a=tau*(n+.23*noise())/count+2.4*tier;
      const len=radius*(1+.061*noise());
      const h=end+noise()*12;
      const drop=68+tier*4;
      const span=Math.min(len*.63,83+tier*7);
      const lean=noise()*.13;
      for(let j=0;j<69;j++){
        const frost=j>=60;
        const u=frost?.42+.58*Math.sqrt(random()):random();
        const width=1-.65*u;
        const dir=a+(1-u)*lean+noise()*tau/count*width*(frost?.53:1);
        const r=len-(1-u)*span+noise()*(frost?7:16);
        const y=h-drop*(1-u)**1.65+10*sin(u*PI)+(frost?-9:5)+noise()*(frost?8:22);
        const tint=frost?(j%2?5:6):[0,0,1,1,2,3,4][j%7];
        point(dir,r,y,(frost?3.1:2.2)+random()**2*(frost?5.2:5.9),tint,
          frost?.52+random()*.32:.54+random()*.45);
      }
    }
  }

  // Each snowcap follows the curve across a whorl, with a few grains
  // falling lower at the end of each spray.
  for(let tier=0;tier<9;tier++){
    const radius=46+tier*32, h=92+tier*66, count=6+tier*2;
    const total=170+tier*72;
    for(let j=0;j<total;j++){
      const a=j/total*tau, lobe=.5+.5*cos(a*count-2.4*tier);
      const tip=lobe**.68, edge=cos(a*3+tier)*.5+.5;
      const r=radius-(1-tip)*(13+2*tier)+noise()*8;
      const y=h-19*(1-tip)-edge*9+noise()*(4+tip*4)+random()**4*10;
      point(a,r,y,3+random()*3.6,j%3?5:6,.54+.28*tip+.17*edge);
    }
  }

  // Dotted ruby pendants and six-pointed snow crystals on alternate branches.
  const ruby=tile(128,128,g=>{
    const red=g.createRadialGradient(55,53,1,64,64,63);
    for(const [f,c] of [[0,'#ff9683'],[.35,'#fc183a'],[.47,'#a10029'],[.5,'#fa3434'],[.56,'#ff153b60'],[1,'#ff163000']])
      red.addColorStop(f,c);
    orb(g,64,64,64,red);
    for(let j=0;j<126;j++){
      const a=j*2.4, r=j<51?31:Math.sqrt(random())*28;
      orb(g,64+r*cos(a),64+r*sin(a),.9+random()*1.7,j<51?'#ffdb89':'#ffecb2a3');
    }
    orb(g,52,51,5,'#fff7e7');
  });
  const frost=tile(128,128,g=>{
    g.translate(64,64);g.lineCap='round';g.strokeStyle='#edffff';
    g.shadowColor='#52d6ff';g.shadowBlur=12;g.lineWidth=5;
    for(let i=0;i<6;i++){
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-49);
      g.moveTo(-12,-41);g.lineTo(0,-29);g.lineTo(12,-41);
      g.moveTo(0,-17);g.lineTo(14,-23);g.stroke();
      orb(g,0,-54,3,'#ffffff');g.rotate(PI/3);
    }
  });
  const loops=tau*4.75;
  const ornaments=[];
  for(let i=0;i<6;i++){
    const count=4+i*2;
    for(let n=0;n<count;n++){
      const a=tau*(n+noise()*.12)/count+2.38*i;
      let h=123+i*93+noise()*18;
      const pitch=561*tau/loops;
      const dy=(h-55)-(a-.48)*561/loops;
      const gap=dy-Math.round(dy/pitch)*pitch;
      const distance=gap<0?-32:36;
      if(Math.abs(gap)<Math.abs(distance))h+=distance-gap;
      ornaments.push({a,h,r:4+h*.44,ice:(i+n)%3===1,size:15+i*1.4+random()*4});
    }
  }

  // A double trail of stardust with a moving pulse along the golden spiral.
  const ribbon=Array.from({length:1650},(_,i)=>{
    const f=Math.sqrt((i+.5)/1650);
    return {f,r:25+f*274,h:55+f*561,a:f*loops+.48,
      dx:noise()*9,dy:noise()*14,tw:random()*tau,sz:2.7+random()*3.2};
  });
  function garland(time,turn,beat,wave,opacity,quality){
    const count=Math.round(ribbon.length*quality.ribbon), stride=ribbon.length/count;
    const thin=new Path2D(),goldDust=new Path2D();
    for(let j=0;j<count;j++){
      const i=Math.floor(j*stride),p=ribbon[i], a=p.a+turn, z=cos(a);
      if(z<-.42)continue;
      const x=p.r*sin(a), y=p.h+z*p.r*.161;
      const power=opacity*alpha((z+.42)*1.88)*alpha((1-p.f)*47);
      const flow=Math.max(0,cos(4*p.a-3.6*time))**6;
      const glimmer=.74+.21*sin(3*time+p.tw)+beat*.21+wave*.23;
      const v=power*glimmer;
      // Batch bright cores; add halo only to spaced lamps, not every grain.
      const r=(1.45+.55*flow)/Math.sqrt(quality.ribbon);
      thin.moveTo(x+r,y);thin.arc(x,y,r,0,tau);
      const d=(.5+p.sz*.13)/Math.sqrt(quality.ribbon);
      goldDust.rect(x+p.dx-d,y+p.dy-d,d*2,d*2);
      const lace=10*sin(p.a*2.4+time*.45);
      if(j%2===0)goldDust.rect(x+2*sin(a)-d,y+lace-d,d*2,d*2);
      if(j%Math.max(3,Math.round(14*quality.ribbon))!==1)continue;
      const size=10+2.6*z+beat*2+flow*3;
      light(x,y,size*2.4,v*.91);
      stamp(grains[7],x,y,size,v);
      if(j%Math.max(9,Math.round(60*quality.ribbon))===1||flow>.88)twinkle(x,y,size*(1.06+flow*.4),v);
    }
    ctx.globalAlpha=.92*opacity;ctx.fillStyle=cores[7];ctx.fill(thin);
    ctx.globalAlpha=.75*opacity;ctx.fillStyle=cores[8];ctx.fill(goldDust);
  }
  function draw(time,turn,beat,wave,opacity,falling,portrait,quality){
    ctx.save();
    ctx.globalAlpha=opacity;
    ctx.drawImage(shade,-380,-61);
    ctx.globalCompositeOperation='lighter';
    const c=cos(turn),s=sin(turn);
    const count=Math.round(points.length*quality.density),stride=points.length/count;
    const mag=(portrait?1.11:1)*Math.min(1.66,Math.pow(1/quality.density,.22));
    // One path per color and brightness band reduces thousands of canvas draws.
    const batches=Array.from({length:7*levels.length},()=>new Path2D());
    for(let j=0;j<count;j++){
      const i=Math.floor(j*stride),p=points[i];
      const z=p.sz*c-p.sx*s;
      if(z<-.32 && i%3)continue;
      const x=(p.sx*c+p.sz*s)*p.r;
      const y=p.y+z*p.r*.132;
      const shimmer=.72+.27*sin(time*p.speed+p.phase);
      const visibility=i%3?alpha((z+.32)*4):1;
      const brightness=p.power*opacity*(.61+.39*z)*(shimmer+beat*.16+wave*.26)*visibility;
      const r=p.size*mag*(.86+.14*z+.16*shimmer);
      if(brightness<.035)continue;
      const level=Math.min(3,Math.floor(brightness*4));
      const batch=batches[p.tint*4+level];
      const core=r*(p.tint>=5?.35:.31);
      batch.rect(x-core,y-core,core*2,core*2);
      if(j%quality.haloStride===0&&brightness>.14)stamp(p.img,x,y,r,brightness);
      if(j%71===0&&z>0&&shimmer>.66)twinkle(x,y,r*1.76,brightness);
    }
    for(let i=0;i<batches.length;i++){
      ctx.fillStyle=cores[i>>2];ctx.globalAlpha=levels[i%4]*opacity;ctx.fill(batches[i]);
    }
    ctx.globalCompositeOperation='source-over';
    for(const p of ornaments){
      const a=p.a+turn,z=cos(a);
      if(z<0)continue;
      const x=p.r*sin(a), y=p.h+z*p.r*.132;
      const v=opacity*alpha(z*5), r=p.size*(.87+.13*z);
      if(p.ice){
        ctx.save();ctx.translate(x,y);ctx.rotate(.28*sin(a+time));
        stamp(frost,0,0,r*1.12,v*(.86+.14*sin(time*2+a)));ctx.restore();
      }else{
        stamp(ruby,x,y,r*1.25,v);
        twinkle(x-.24*r,y-.25*r,7+3*cos(time*3+p.a),v);
      }
    }
    ctx.globalCompositeOperation='lighter';
    garland(time,turn,beat,wave,opacity,quality);
    if(falling){
      // Free crystals drift across the tips, independent of the turning boughs.
      for(let i=0;i<Math.round(110*quality.snow);i++){
        const f=(i*.618+time*(.042+.022*sin(i)))%1,a=i*2.39+.21*time;
        const x=(i%2?-1:1)*(40+f*281+26*sin(a)+13*cos(6*a));
        const y=f*668+10*sin(3*a);
        const v=opacity*sin(f*PI)*(.62+.34*sin(i+time*1.6));
        stamp(i%16===0?frost:grains[6],x,y,i%16===0?10:3.7+1.7*cos(i),v);
      }
    }
    ctx.restore();
  }
  const vertices=Array.from({length:10},(_,i)=>{
    const r=i%2?.42:.96;
    return [r*sin(i*PI/5),-r*cos(i*PI/5)];
  });
  const gold=tile(256,256,g=>{
    g.translate(128,128);
    const fill=g.createRadialGradient(0,0,8,0,0,123);
    fill.addColorStop(0,'#fffbe9');fill.addColorStop(.4,'#ffa124b8');fill.addColorStop(1,'#ff7e180f');
    g.beginPath();
    for(const [x,y] of vertices)g.lineTo(x*128,y*128);
    g.closePath();g.fillStyle=fill;g.fill();
    for(let i=0;i<10;i++){
      const [x,y]=vertices[i], [x1,y1]=vertices[(i+1)%10];
      for(let j=0;j<45;j++){
        const u=j/45, k=j%2?1:.69+.35*random();
        const px=(x+(x1-x)*u)*128*k, py=(y+(y1-y)*u)*128*k;
        orb(g,px,py,1+random()*2.2,j%2?'#fffce0':'#ffe18a');
      }
    }
  });
  function star(time,size,shine){
    stamp(gold,0,0,size,1);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<10;i+=2){
      const [x,y]=vertices[i];
      light(x*size,y*size,25,shine*.64);
      twinkle(x*size,y*size,9+6*sin(i+time*2.1),shine*.94);
    }
    for(let i=0;i<55;i++){
      const a=i*2.4+time*.12, r=28+37*(1+sin(4.1*i))*.5;
      stamp(grains[7],r*cos(a),r*sin(a),3+i%4,.43+.39*sin(i+time*1.8));
    }
    twinkle(0,0,32,shine*.8);
  }
  return {draw,star};
}
