/* Native WebGL sprite renderer. All art is produced locally from the original
 * canvas tiles. Additive particles carry precomputed polar coordinates into one
 * indexed vertex-buffer draw; no per-particle canvas calls or external assets. */
function createTreeGPU(canvas) {
  let gl=null;
  try { gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'}); }
  catch (_) {}
  if(!gl)return null;
  const atlasSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  if(atlasSize<1024)return null;
  const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
  const vertHead='precision highp float;\nuniform vec4 u_crop;uniform vec2 u_scene;\nvarying vec2 v_uv,v_mask;varying vec4 v_color;\nvoid finishVertex(vec2 p,vec2 uv,vec4 color){v_uv=uv;v_mask=p/u_scene;v_color=color;vec2 q=(p-u_crop.xy)/u_crop.zw;gl_Position=vec4(q.x*2.0-1.0,1.0-q.y*2.0,0.,1.);}\n';
  const frag='precision '+precision+' float;\nuniform sampler2D u_atlas,u_mask;varying vec2 v_uv,v_mask;varying vec4 v_color;void main(){vec4 tex=texture2D(u_atlas,v_uv);float opacity=v_color.a*texture2D(u_mask,v_mask).a;gl_FragColor=tex*vec4(v_color.rgb*opacity,opacity);}',
  spriteVert=vertHead+'attribute vec2 a_pos,a_uv;attribute vec4 a_color;void main(){finishVertex(a_pos,a_uv,a_color);}',
  bulkHead=vertHead+'attribute vec4 a_cornerUV,a_d0,a_d1;attribute vec2 a_d2;uniform vec3 u_xformX,u_xformY;uniform vec4 u_anim;uniform vec2 u_extra;\nvoid emitSprite(vec2 center,float size,float opacity){vec2 p=center+size*a_cornerUV.xy;vec3 v=vec3(p,1.);finishVertex(vec2(dot(v,u_xformX),dot(v,u_xformY)),a_cornerUV.zw,vec4(1.,1.,1.,clamp(opacity,0.,1.)));if(opacity<=.001)gl_Position=vec4(2.,2.,0.,1.);}\n',
  cloudVert=bulkHead+'void main(){float t=u_anim.x, turn=u_anim.y, beat=u_anim.z, wave=u_anim.w;float c=cos(turn),s=sin(turn);float z=a_d0.y*c-a_d0.x*s;float x=(a_d0.x*c+a_d0.y*s)*a_d0.z;float y=a_d0.w+z*a_d0.z*.132;float shimmer=.72+.27*sin(t*a_d1.w+a_d1.z);float visibility=mix(1.,clamp((z+.32)*4.,0.,1.),a_d2.x);float brightness=a_d1.y*u_extra.x*(.61+.39*z)*(shimmer+beat*.16+wave*.26)*visibility;float r=a_d1.x*u_extra.y*(.86+.14*z+.16*shimmer);emitSprite(vec2(x,y),r,brightness);}',
  ribbonVert=bulkHead+'void main(){float t=u_anim.x,turn=u_anim.y,beat=u_anim.z,wave=u_anim.w;float a=a_d0.w+turn,z=cos(a);float x=a_d0.y*sin(a),y=a_d0.z+z*a_d0.y*.161;float power=u_extra.x*clamp((z+.42)*1.88,0.,1.)*clamp((1.-a_d0.x)*47.,0.,1.);float flow=pow(max(0.,cos(4.*a_d0.w-3.6*t)),6.);float v=power*(.74+.21*sin(3.*t+a_d1.z)+beat*.21+wave*.23);float size=4.2+flow*1.6,op=power*.78;if(a_d2.x>.5){size=a_d1.w;op=v;x+=a_d1.x;y+=a_d1.y;}if(a_d2.x>1.5){size=3.8;op=v*.85;x=a_d0.y*sin(a)+2.*sin(a);y=a_d0.z+z*a_d0.y*.161+10.*sin(a_d0.w*2.4+t*.45);}emitSprite(vec2(x,y),size,op);}\\n';
  function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source.replace(/\\n/g,'\n'));gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  function program(source,attrs){const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,source),f=shader(gl.FRAGMENT_SHADER,frag);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const a={},u={};for(const name of attrs)a[name]=gl.getAttribLocation(p,name);for(const name of ['u_crop','u_scene','u_atlas','u_mask','u_xformX','u_xformY','u_anim','u_extra'])u[name]=gl.getUniformLocation(p,name);return{p,a,u};}
  let sprite,cloud,ribbon;
  try{sprite=program(spriteVert,['a_pos','a_uv','a_color']);cloud=program(cloudVert,['a_cornerUV','a_d0','a_d1','a_d2']);ribbon=program(ribbonVert,['a_cornerUV','a_d0','a_d1','a_d2']);}
  catch(e){console.warn('Tree WebGL unavailable:',e.message);return null;}
  const atlas=gl.createTexture(),mask=gl.createTexture();
  const textureParams=()=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);};
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);textureParams();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,atlasSize,atlasSize,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);textureParams();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.activeTexture(gl.TEXTURE0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  const atlasMap=new WeakMap(),shelves=[];
  let shelfY=0;
  function register(img){
    let uv=atlasMap.get(img);if(uv)return uv;
    const w=img.width+2,h=img.height+2;let shelf=shelves.filter(x=>x.h>=h&&x.x+w<=atlasSize).sort((a,b)=>a.h-b.h)[0];
    if(!shelf){if(shelfY+h>atlasSize)throw Error('Tree texture atlas full');shelf={x:0,y:shelfY,h};shelves.push(shelf);shelfY+=h;}
    const x=shelf.x+1,y=shelf.y+1;shelf.x+=w;
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,img);
    uv=[(x+.5)/atlasSize,(y+.5)/atlasSize,(x+img.width-.5)/atlasSize,(y+img.height-.5)/atlasSize];atlasMap.set(img,uv);return uv;
  }
  function localTile(w,h,draw){const a=document.createElement('canvas');a.width=w;a.height=h;draw(a.getContext('2d'));return a;}
  const white=localTile(4,4,c=>{c.fillStyle='#fff';c.fillRect(0,0,4,4);});
  const circle=localTile(64,64,c=>{c.fillStyle='#fff';c.beginPath();c.arc(32,32,31,0,2*Math.PI);c.fill();});
  const cssColors=new Map();function color(s){if(cssColors.has(s))return cssColors.get(s);let c=s.slice(1);if(c.length===3)c=[...c].map(x=>x+x).join('');const a=[parseInt(c.slice(0,2),16)/255,parseInt(c.slice(2,4),16)/255,parseInt(c.slice(4,6),16)/255,c.length===8?parseInt(c.slice(6,8),16)/255:1];cssColors.set(s,a);return a;}
  const rgba=[1,1,1,1],buf=gl.createBuffer(),vertices=new Float32Array(8*6*8192);let offset=0;
  let crop=[0,0,1672,941],scene=[1672,941],matrix=[1,0,0,1,0,0],composite='source-over',alpha=1,fillStyle='#fff',strokeStyle='#fff',lineWidth=1,paths=[],subpath=null,arc=null,maskPath=null;
  const stack=[];
  function setBlend(mode){if(mode===composite)return;flush();composite=mode;gl.blendFunc(gl.ONE,mode==='lighter'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);}
  function use(prog){gl.useProgram(prog.p);gl.uniform4fv(prog.u.u_crop,crop);gl.uniform2fv(prog.u.u_scene,scene);gl.uniform1i(prog.u.u_atlas,0);gl.uniform1i(prog.u.u_mask,1);}
  const maxAttributes=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
  function attributes(prog,spec,stride){for(let i=0;i<maxAttributes;i++)gl.disableVertexAttribArray(i);for(const [name,size,off] of spec){const loc=prog.a[name];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride*4,off*4);}}
  function flush(){if(!offset||gl.isContextLost())return;use(sprite);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,offset),gl.STREAM_DRAW);attributes(sprite,[['a_pos',2,0],['a_uv',2,2],['a_color',4,4]],8);gl.drawArrays(gl.TRIANGLES,0,offset/8);offset=0;}
  function spriteQuad(img,x,y,w=img.width,h=img.height,tint=rgba){
    const uv=register(img),m=matrix,a=Math.max(0,Math.min(1,alpha*tint[3]));if(a===0)return;
    if(offset+48>vertices.length)flush();
    const x0=m[0]*x+m[2]*y+m[4],y0=m[1]*x+m[3]*y+m[5],xx=m[0]*w,yx=m[1]*w,xy=m[2]*h,yy=m[3]*h;
    function v(px,py,u,vv){vertices[offset++]=px;vertices[offset++]=py;vertices[offset++]=u;vertices[offset++]=vv;vertices[offset++]=tint[0];vertices[offset++]=tint[1];vertices[offset++]=tint[2];vertices[offset++]=a;}
    v(x0,y0,uv[0],uv[1]);v(x0+xx,y0+yx,uv[2],uv[1]);v(x0+xy,y0+yy,uv[0],uv[3]);v(x0+xy,y0+yy,uv[0],uv[3]);v(x0+xx,y0+yx,uv[2],uv[1]);v(x0+xx+xy,y0+yx+yy,uv[2],uv[3]);
  }
  function transform(a,b,c,d,e,f){const m=matrix;matrix=[m[0]*a+m[2]*b,m[1]*a+m[3]*b,m[0]*c+m[2]*d,m[1]*c+m[3]*d,m[0]*e+m[2]*f+m[4],m[1]*e+m[3]*f+m[5]];}
  function setScene(x,y,w,h,sw,sh){crop=[x,y,w,h];scene=[sw,sh];maskPath=null;}
  function clip(path){if(path===maskPath)return;maskPath=path;const a=localTile(scene[0],scene[1],c=>{c.fillStyle='#fff';c.fill(path,'evenodd');});gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.activeTexture(gl.TEXTURE0);}
  const bulkCache=new WeakMap();
  // Each source particle holds four vertices and six 16-bit indices. The full
  // original 15,087-point tree fits in one indexed draw on WebGL 1.
  function bulkData(key,items,coords){
    let data=bulkCache.get(key);if(data)return data;
    const a=new Float32Array(items.length*4*14),idx=new Uint16Array(items.length*6);let p=0,i=0;
    for(const item of items){const d=coords(item),uv=register(d.img);for(const [cx,cy,u,v] of [[-1,-1,uv[0],uv[1]],[1,-1,uv[2],uv[1]],[-1,1,uv[0],uv[3]],[1,1,uv[2],uv[3]]]){
      a[p++]=cx;a[p++]=cy;a[p++]=u;a[p++]=v;for(const k of d.a)a[p++]=k;for(const k of d.b)a[p++]=k;a[p++]=d.kind;a[p++]=0;
    }const n=i*4,j=i*6;idx.set([n,n+1,n+2,n+2,n+1,n+3],j);i++;}
    const vbo=gl.createBuffer(),ibo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
    data={vbo,ibo,count:idx.length};bulkCache.set(key,data);return data;
  }
  function bulkDraw(prog,data,time,turn,beat,wave,opacity,mag){
    flush();use(prog);const m=matrix;gl.uniform3f(prog.u.u_xformX,m[0],m[2],m[4]);gl.uniform3f(prog.u.u_xformY,m[1],m[3],m[5]);gl.uniform4f(prog.u.u_anim,time,turn,beat,wave);gl.uniform2f(prog.u.u_extra,opacity,mag);
    gl.bindBuffer(gl.ARRAY_BUFFER,data.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,data.ibo);attributes(prog,[['a_cornerUV',4,0],['a_d0',4,4],['a_d1',4,8],['a_d2',2,12]],14);
    gl.drawElements(gl.TRIANGLES,data.count,gl.UNSIGNED_SHORT,0);
  }
  const ctx={
    gpu:true,canvas,
    get globalAlpha(){return alpha;},set globalAlpha(v){alpha=Math.max(0,Math.min(1,v));},
    get globalCompositeOperation(){return composite;},set globalCompositeOperation(v){setBlend(v);},
    get fillStyle(){return fillStyle;},set fillStyle(v){fillStyle=v;},
    get strokeStyle(){return strokeStyle;},set strokeStyle(v){strokeStyle=v;},
    get lineWidth(){return lineWidth;},set lineWidth(v){lineWidth=v;},
    save(){stack.push({matrix,composite,alpha,fillStyle,strokeStyle,lineWidth});},
    restore(){const s=stack.pop();if(!s)return;setBlend(s.composite);matrix=s.matrix;alpha=s.alpha;fillStyle=s.fillStyle;strokeStyle=s.strokeStyle;lineWidth=s.lineWidth;},
    translate(x,y){transform(1,0,0,1,x,y);},scale(x,y){transform(x,0,0,y,0,0);},rotate(a){const c=Math.cos(a),s=Math.sin(a);transform(c,s,-s,c,0,0);},
    clearRect(){offset=0;matrix=[1,0,0,1,0,0];stack.length=0;alpha=1;setBlend('source-over');gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);},
    clip,drawImage:spriteQuad,
    fillRect(x,y,w,h){spriteQuad(white,x,y,w,h,color(fillStyle));},
    beginPath(){paths=[];subpath=null;arc=null;},moveTo(x,y){subpath=[[x,y]];paths.push(subpath);},lineTo(x,y){if(!subpath)this.moveTo(x,y);else subpath.push([x,y]);},
    arc(x,y,r){arc=[x,y,r];},fill(){if(arc){const [x,y,r]=arc;spriteQuad(circle,x-r,y-r,r*2,r*2,color(fillStyle));}},
    stroke(){for(const p of paths)for(let i=1;i<p.length;i++){const [x,y]=p[i-1],dx=p[i][0]-x,dy=p[i][1]-y,len=Math.hypot(dx,dy);this.save();this.translate(x,y);this.rotate(Math.atan2(dy,dx));spriteQuad(white,-.2,-lineWidth*.5,len+.4,lineWidth,color(strokeStyle));this.restore();}},
    uploadTiles(imgs){for(const a of [...imgs,white,circle].sort((x,y)=>y.height-x.height||y.width-x.width))register(a);},
    setScene,finish:flush,
    cloud(points,time,turn,beat,wave,opacity,mag){
      const data=bulkData(points,points,p=>({img:p.img,a:[p.sx,p.sz,p.r,p.y],b:[p.size,p.power,p.phase,p.speed],kind:p.back}));bulkDraw(cloud,data,time,turn,beat,wave,opacity,mag);
    },
    ribbon(points,grains,time,turn,beat,wave,opacity){
      let data=bulkCache.get(points);
      if(!data){const items=[];points.forEach((p,i)=>{items.push([p,0],[p,1]);if(i%2===0)items.push([p,2]);});data=bulkData(points,items,([p,k])=>({img:grains[k===1?8:7],a:[p.f,p.r,p.h,p.a],b:[p.dx,p.dy,p.tw,p.sz],kind:k}));}
      bulkDraw(ribbon,data,time,turn,beat,wave,opacity,1);
    }
  };
  return {ctx,renderer:()=>{const ext=gl.getExtension('WEBGL_debug_renderer_info');return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);},dispose(){if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}