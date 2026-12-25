/* One continuous thread: free left end -> left loop -> paper edge ->
 * hidden reverse side -> other edge -> right loop -> free right end.
 * A single-ended pull draws the bight out through its centre. The wrap
 * itself slides around the folded paper; its back is physically occluded
 * until it passes the top edge, never shortened or faded as a separate end.
 * Hand-authored cubic poses favour a soft, animated silk silhouette. */
function createCordPhysics(svg,onRelease,onFinish) {
  const left=svg.querySelector('#cordLeft'),right=svg.querySelector('#cordRight'),back=svg.querySelector('#cordBridge');
  const leftShadow=svg.querySelector('#cordShadowL'),rightShadow=svg.querySelector('#cordShadowR'),backShadow=svg.querySelector('#cordBridgeShadow');
  const grip=svg.querySelector('#cordGrip'),knot=svg.querySelector('#cordKnot');
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k;
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);},threshold=108,commitAt=.42,rest={x:252,y:76};
  const N=12;
  // The same four Bezier segments on each side at every pose. Notice the
  // right bight becoming narrow first, as its free end is drawn through.
  // Its other side remains connected to the right edge the entire time.
  const keys=[
    [0,
      [154,76,172,63,187,56,200,52,181,24,153,18,155,37,155,51,180,58,200,52,140,52,55,52,11.32,52],
      [388.68,52,345,52,257,52,200,52,220,24,247,18,245,37,245,51,220,58,200,52,214,59,233,69,252,76]],
    [.20,
      [151,77,171,64,189,56,202,52,183,26,153,20,156,39,158,52,181,58,202,52,140,53,55,52,11.32,52],
      [388.68,52,345,52,262,53,203,52,220,30,241,25,241,42,241,55,222,56,206,54,224,58,251,66,273.6,67]],
    [.42,
      [145,79,167,68,192,56,208,53,188,32,157,30,164,44,170,56,190,57,209,53,140,55,55,51,11.32,52],
      [388.68,52,345,55,275,50,211,52,225,42,238,39,238,48,239,57,225,55,211,54,244,58,272,64,297.36,59]],
    [.60,
      [130,83,155,74,184,58,211,53,193,41,174,38,177,48,180,59,191,60,211,54,135,68,50,54,11.32,52],
      [388.68,52,347,55,280,44,213,52,210,48,213,38,224,43,235,50,256,65,273,58,300,47,318,45,331,52]],
    [.78,
      [118,98,145,77,170,60,164,45,151,32,135,28,125,42,110,55,105,73,82,70,55,66,4,52,11.32,52],
      [388.68,52,398,52,310,40,270,54,260,58,270,68,284,71,312,77,335,51,355,45,375,39,386,45,395,42]],
    [1,
      [86,110,123,97,146,70,138,54,129,37,104,39,92,58,76,78,53,85,35,70,4,80,-20,52,11.32,52],
      [388.68,52,418,52,312,36,290,50,273,61,289,84,314,87,341,90,361,54,385,48,405,43,426,68,451,56]]
  ];
  function track(side){
    const poses=keys.map(k=>[k[0],k[side]]);
    const slopes=poses.map(([at,c],i)=>c.map((_,j)=>{
      const a=i?(c[j]-poses[i-1][1][j])/(at-poses[i-1][0]):0;
      const b=i<poses.length-1?(poses[i+1][1][j]-c[j])/(poses[i+1][0]-at):0;
      return i===0?b:i===poses.length-1?a:a*b<=0?0:2*a*b/(a+b);
    }));
    return t=>{
      let i=0;while(i<poses.length-2&&t>poses[i+1][0])i++;
      const [a,v]=poses[i],[b,w]=poses[i+1],h=b-a,u=clamp((t-a)/h),u2=u*u,u3=u2*u;
      return v.map((p,j)=>(2*u3-3*u2+1)*p+(u3-2*u2+u)*h*slopes[i][j]+(-2*u3+3*u2)*w[j]+(u3-u2)*h*slopes[i+1][j]);
    };
  }
  const lPose=track(1),rPose=track(2),ns='http://www.w3.org/2000/svg';
  // A real occlusion mask on the rear section only. No change to the
  // paper or the front strand. The hidden section will emerge around
  // the edge of the paper, joined to both visible sections.
  const el=(name,attrs)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
  const defs=el('defs',{}),mask=el('mask',{id:'cordPaperOcclusion',maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',x:-20,y:-180,width:440,height:340});
  const white=el('rect',{x:-20,y:-180,width:440,height:340,fill:'white'}),opaque=el('rect',{fill:'black'});
  mask.append(white,opaque);defs.append(mask);svg.prepend(defs);
  back.setAttribute('mask','url(#cordPaperOcclusion)');backShadow.setAttribute('mask','url(#cordPaperOcclusion)');
  const num=x=>x.toFixed(2),point=(a,i)=>({x:a[i*2],y:a[i*2+1]});
  function path(a,first=true){
    let d=first?'M'+num(a[0])+' '+num(a[1]):'';
    for(let i=2;i<a.length;i+=6)d+='C'+a.slice(i,i+6).map(num).join(' ');
    return d;
  }
  const setPath=(stroke,shadow,d)=>{stroke.setAttribute('d',d);shadow.setAttribute('d',d);};
  let bounds={left:11.32,right:388.68,top:-45,bottom:125};
  let mode='idle',progress=0,shape=0,frame=0,lastFrame=0,returnAt=0,returnFrom=null,bounce=0,autoAt=0,autoDuration=0,autoFrom=0,autoDelta={x:0,y:0},autoBounce=0,flyAt=0,flyPose=null;
  let target={...rest},tip={...rest},dragStart={...rest},painted=null;
  function measure(){
    const s=svg.getBoundingClientRect(),r=svg.parentElement.getBoundingClientRect();
    if(!s.width||!s.height||!r.width)return;
    bounds={left:(r.left-s.left)*400/s.width,right:(r.right-s.left)*400/s.width,top:(r.top-s.top)*106/s.height,bottom:(r.bottom-s.top)*106/s.height};
    updateMask();
  }
  function updateMask(){
    const region={x:bounds.left-10,y:Math.min(0,bounds.top-60),width:bounds.right-bounds.left+20};
    region.height=Math.max(bounds.bottom+50,110)-region.y;
    for(const [k,v] of Object.entries(region)){mask.setAttribute(k,num(v));white.setAttribute(k,num(v));}
    for(const [k,v] of Object.entries({x:bounds.left,y:bounds.top,width:bounds.right-bounds.left,height:bounds.bottom-bounds.top}))opaque.setAttribute(k,num(v));
  }
  function geometry(p,actualTip,rebounce=0){
    const l=lPose(p),r=rPose(p);
    // Both edges of the continuous wrapping path rise around the paper,
    // slightly offset in time, after the knots let go. The free ends
    // follow through more slowly, retaining a soft silk wave.
    const liftL=smooth((p-.40)/.39),liftR=liftL;
    const dyL=(bounds.top-18-52)*liftL,dyR=dyL-5*smooth((p-.63)/.16);
    for(let i=0;i<=N;i++){
      const ratio=i/N,le=smooth(ratio),re=smooth(1-ratio);
      l[i*2]+=(bounds.left-11.32)*le;
      l[i*2+1]+=dyL*(.72+.28*le);
      r[i*2]+=(bounds.right-388.68)*re;
      r[i*2+1]+=dyR*(.77+.23*re);
    }
    // A tiny elastic squash of the bow accompanies the free end's rebound.
    // Since the edge points have zero weight, the hidden wrap stays joined.
    if(rebounce<0){
      for(let i=1;i<N;i++){
        const w=Math.sin(Math.PI*i/N),a=-rebounce*10*w;
        l[i*2]-=a;l[i*2+1]+=a*.65*Math.cos(i*.58);
        r[i*2]+=a;r[i*2+1]-=a*.65*Math.cos(i*.58);
      }
    }
    // The rear arc is always joined to the two front arcs. Its middle
    // trails the edges, so it peels into view from the edge contacts
    // instead of popping into existence in the middle of the paper.
    const a=point(l,N),b=point(r,0),span=b.x-a.x;
    const lag=34*Math.sin(Math.PI*(liftL+liftR)/2);
    const curl=smooth((p-.76)/.24),rear=[a.x,a.y,a.x+span*.31,a.y+lag-25*curl,b.x-span*.33,b.y+lag+13*curl,b.x,b.y];
    if(actualTip){
      const end=point(r,N),dx=actualTip.x-end.x,dy=actualTip.y-end.y;
      for(let i=1;i<=N;i++){
        const w=smooth((i/N-.40)/.60);
        r[i*2]+=dx*w;r[i*2+1]+=dy*w;
      }
    }
    return {l,rear,r,full:l.concat(rear.slice(2),r.slice(2))};
  }
  function draw(g,opacity=1,detached=false){
    painted=g;
    if(detached){
      // Once it has cleared the paper, render the entire strand in one
      // uninterrupted path: exactly the three joined arcs from the last
      // visible frame, now free of the mask.
      setPath(left,leftShadow,path(g.full));setPath(right,rightShadow,'');setPath(back,backShadow,'');
    }else{
      setPath(left,leftShadow,path(g.l));setPath(right,rightShadow,path(g.r));setPath(back,backShadow,path(g.rear));
    }
    // The two crossing ropes form the knot themselves; no extra branch
    // or disappearing ornamental dot has to represent a knot.
    knot.style.opacity='0';
    const end=point(g.full,g.full.length/2-1);grip.setAttribute('cx',num(end.x));grip.setAttribute('cy',num(end.y));
    grip.style.opacity=detached?'0':String(.64*(1-smooth(shape/.65)));svg.style.opacity=String(opacity);
  }
  function cancel(){if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;mode='idle';}
  function reset(){cancel();progress=shape=bounce=0;target={...rest};tip={...rest};dragStart={...rest};flyPose=null;draw(geometry(0,rest));}
  function setTarget(x,y){target={x:clamp(x,rest.x-24,rest.x+threshold),y:clamp(y,3,130)};progress=Math.max(progress,clamp((target.x-rest.x)/threshold));}
  function startAuto(t){
    measure();
    autoFrom=shape;autoAt=t;autoDuration=Math.max(330,720*(1-autoFrom));
    const end=point(geometry(shape,null).r,N);
    autoDelta={x:tip.x-end.x,y:tip.y-end.y};
    autoBounce=bounce;mode='auto';ensureFrame();
  }
  function release(t,g){
    shape=progress=1;flyPose=g.full.slice();flyAt=t;mode='flying';draw(g,1,true);onRelease?.();
  }
  function flying(t){
    const k=clamp((t-flyAt)/600),a=flyPose.slice(),n=a.length/2-1,travel=520*k*(.50+.50*k);
    // A trailing wave travels down the one thread as the leading end
    // sweeps away. The first flight frame is exactly the last pull pose.
    const lift=1-Math.exp(-5*k),unfurl=smooth(k/.60);
    const x0=a[0]-16,x1=a.at(-2);
    for(let i=0;i<=n;i++){
      const u=i/n;
      // The long U-shaped thread relaxes into one fluid S as it streams
      // to the right. Both ends and every interior point stay connected.
      const sx=mix(x0,x1,u),sy=bounds.top+9+34*Math.sin(u*Math.PI*2.4+.4);
      a[2*i]=mix(a[2*i],sx,unfurl)+travel*(.78+.22*u);
      a[2*i+1]=mix(a[2*i+1],sy,unfurl)-66*k*(.55+.45*u)+30*lift*Math.sin(u*Math.PI*2.8-k*6.7)+13*lift*Math.sin(u*Math.PI*4-k*5)*Math.sin(Math.PI*u);
    }
    draw({full:a},1-smooth((k-.16)/.84),true);
    if(k>=1){mode='done';svg.style.opacity='0';lastFrame=0;onFinish?.();return false;}
    return true;
  }
  function tick(t){
    frame=0;const dt=lastFrame?clamp(t-lastFrame,1,52):16.7;lastFrame=t;
    if(mode==='auto'){
      const u=clamp((t-autoAt)/autoDuration);
      // Continuous acceleration into the flight, not ease-out to a stop.
      shape=progress=mix(autoFrom,1,u*(.58+.42*u));
      const g=geometry(shape,null),end=point(g.r,N),f=1-smooth(u);bounce=autoBounce*f;
      tip={x:end.x+autoDelta.x*f,y:end.y+autoDelta.y*f};
      const pose=geometry(shape,tip,bounce);draw(pose);
      if(u>=1){release(t,pose);ensureFrame();return;}
    }else if(mode==='flying'){if(flying(t))ensureFrame();return;}
    else if(mode==='returning'){
      const u=clamp((t-returnAt)/560);
      // Damped spring: reverse the same pose path, overshoot the rest
      // position once, then a smaller rebound. No abrupt state reset.
      const decay=Math.exp(-4.7*u),f=decay*(Math.cos(8.6*u)+4.7/8.6*Math.sin(8.6*u));
      const raw=returnFrom.shape*f;shape=progress=Math.max(0,raw);bounce=Math.min(0,raw);
      tip={x:rest.x+(returnFrom.tip.x-rest.x)*f,y:rest.y+(returnFrom.tip.y-rest.y)*f};
      draw(geometry(shape,tip,bounce));
      if(u>=1){shape=progress=bounce=0;tip={...rest};target={...rest};mode='idle';draw(geometry(0,rest));lastFrame=0;return;}
    }else{
      bounce*=Math.exp(-dt/48);
      tip.x=mix(tip.x,target.x,1-Math.exp(-dt/20));tip.y=mix(tip.y,target.y,1-Math.exp(-dt/20));shape=mix(shape,progress,1-Math.exp(-dt/58));
      draw(geometry(shape,tip,bounce));
    }
    if(mode==='auto'||mode==='drag'||mode==='returning')ensureFrame();else lastFrame=0;
  }
  function ensureFrame(){if(!frame)frame=requestAnimationFrame(tick);}
  function beginDrag(){
    if(['auto','flying','done'].includes(mode))return false;
    measure();progress=shape;dragStart={...tip};target={...tip};mode='drag';ensureFrame();return true;
  }
  function drag(dx,dy){
    if(mode!=='drag')return false;
    setTarget(dragStart.x+dx,dragStart.y+dy);
    if(progress>=commitAt){startAuto(performance.now());return true;}
    ensureFrame();return false;
  }
  function hold(){if(mode!=='drag')return;returnFrom={shape,tip:{...tip}};returnAt=performance.now();mode='returning';ensureFrame();}
  function auto(){if(['auto','flying','done'].includes(mode))return;startAuto(performance.now());}
  function layout(){measure();if(!['flying','done'].includes(mode))draw(geometry(shape,tip,bounce));}
  function hide(){cancel();mode='done';svg.style.opacity='0';grip.style.opacity='0';}
  function snapshot(){
    return {mode,progress,shapeProgress:shape,bounce,threshold:commitAt,end:point(painted.full,painted.full.length/2-1),controlPoints:painted.full.slice(),sections:painted.l?[painted.l.slice(),painted.rear.slice(),painted.r.slice()]:null,bounds:{...bounds},pointCount:painted.full.length/2};
  }
  // At creation the dialog is closed. Initialize the mask to safe nominal
  // values; each real interaction remeasures the visible folded sheet.
  updateMask();reset();
  return {reset,cancel,beginDrag,drag,hold,auto,layout,hide,snapshot};
}
