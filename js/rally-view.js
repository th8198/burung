// The circuit borrows the main renderer and cached car meshes. Dispose only track assets.
{
const T=THREE,pi=Math.PI;
G.rallyView=function(a,car,pb){
 const {track:t,index:k,type}=a,L=t.L,night=k===2;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,innerWidth/innerHeight,.18,1450);
 scene.environment=G.scene.environment;
 const haze=G.C([0xacf0ff,0xffba8b,0x49298c][k]);
 scene.background=haze;scene.fog=new T.FogExp2(haze,night?.0027:.0033);
 const assets=new Set(),keep=x=>(assets.add(x),x);
 function mesh(geo,mat){
   const m=new T.Mesh(keep(geo),keep(mat));scene.add(m);return m;
 }
 const sky=mesh(new T.SphereGeometry(900,40,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{top:{value:G.C([0x0860cd,0x60559f,0x03092a][k])},base:{value:haze}},
   vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 p;uniform vec3 top,base;
   void main(){vec3 d=normalize(p);float sun=distance(d,normalize(vec3(.36,.18,-1.)));
     vec3 col=mix(base,top,pow(clamp(d.y*3.2,0.,1.),.55));
     col+=vec3(1.,.7,.4)*(${night?'.004':'.032'}/(sun+.06)+1.-smoothstep(.042,.044,sun));
     gl_FragColor=vec4(col,1.);
     #include <tonemapping_fragment>
     #include <encodings_fragment>
   }`}));
 const ambient=new T.HemisphereLight(0xfffaff,0x827896,night?.95:1.32);
 const sun=new T.DirectionalLight(night?0x95ccff:0xffebcd,night?.85:1.65);sun.position.set(-50,84,42);scene.add(ambient,sun);
 const water=mesh(new T.PlaneGeometry(1850,1850),G.std([0x178eb7,0x61733e,0x121e45][k]));
 water.rotation.x=-pi/2;water.position.y=-2;
 // Shared pieces are instanced by shape and material.
 const rotors=[],batches=new Map(),dummy=new T.Object3D();
 function put(shape,color,x,y,z,w,h,d,yaw=0,glow=false,tilt=0){
   const key=[shape,color,glow].join('/');
   if(!batches.has(key))batches.set(key,{shape,color,glow,items:[]});
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix();
   batches.get(key).items.push(dummy.matrix.clone());
 }
 const box=(...args)=>put('box',...args);
 const colors=[0x06e4d1,0xff9614,0xef51ff],accent=colors[k];
 let seed=2331;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<68;i++){
   const r=(night?295:325)+rand()*110,x=145+Math.sin(i*2.4)*r,z=-98+Math.cos(i*2.4)*r,h=28+rand()*95;
   if(night){
     box(0x192648,x,h/2-2,z,28,h,28);
     for(let j=1;j<h/5;j++)box(i%2?0x47c8ee:0xff8dc5,x,j*5-2,z,28.2,.95,28.2,0,true);
   }else put('peak',k?0x755467:0x538896,x,h*.25-5,z,150,h,145,i);
 }
 function ribbon(left,right,height,col,flat=false,period=0,alt=0){
   const verts=[],rgb=[],uv=[],faces=[],p1=G.C(col),p2=G.C(alt);
   for(let i=0;i<L;i++){
     const j=i*4,b=((i+1)%L);
     for(const s of [i,b])for(const off of [left,right]){
       const p=t.at(s,off);verts.push(p.x,p.y+height,p.z);
       uv.push(off/4,s/4);
       const c=period&&Math.floor(i/period)%2?p2:p1;rgb.push(c.r,c.g,c.b);
     }
     faces.push(j,j+1,j+2,j+2,j+1,j+3);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(faces);g.computeVertexNormals();
   let map=null;
   if(!flat){
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
     map=keep(G.tex(256,256,ctx=>{
       ctx.fillStyle='#c6c9cf';ctx.fillRect(0,0,256,256);
       for(let i=0;i<26000;i++){
         ctx.fillStyle=rand()>.5?'#18202837':'#ffffff63';
         ctx.fillRect(256*rand(),256*rand(),rand()*2,rand()*3);
       }
       for(const x of [48,208]){
         const gr=ctx.createLinearGradient(x-17,0,x+17,0);
         gr.addColorStop(0,'#0b111d00');gr.addColorStop(.5,'#12172628');gr.addColorStop(1,'#0b111d00');
         ctx.fillStyle=gr;ctx.fillRect(x-17,0,34,256);
       }
     }));
   }
   mesh(g,flat?G.basic(0xffffff,{vertexColors:true,side:T.DoubleSide}):G.std(0xffffff,{map,vertexColors:true,side:T.DoubleSide,envMapIntensity:.16}));
 }
 ribbon(-6.6,6.6,0,night?0x232744:0x434954);
 for(let i=0;i<L;i+=8){
   const p=t.at(i);box(0xdbe4eb,p.x,p.y+.03,p.z,.13,.025,2,p.yaw,true);
 }
 for(const side of [-1,1]){
   ribbon(side*5.45,side*5.6,.03,0xffffff,true);
   ribbon(side*5.65,side*6.3,.035,night?accent:0xe74639,true,3,0xf5f5fa);
   for(let i=0;i<L;i+=4){
     const p=t.at(i,6.45*side);
     box(0x3a4554,p.x,p.y+.12,p.z,.42,1.2,4.35,p.yaw);
     box(i%16===0?0xffffff:accent,p.x,p.y+.76,p.z,.48,.13,4.35,p.yaw,true);
     if(i%12===0 && Math.abs(p.bend)>.012 && Math.sign(p.bend)===side){
       const b=t.at(i,side*6.1);
       for(const sign of [1,-1])box(0xffdb43,b.x,b.y+1.65+.27*sign,b.z,.94,.27,.18,b.yaw,true,sign*side*.62);
     }
   }
 }
 for(let i=0;i<L;i+=7){
   const side=i%2?1:-1,p=t.at(i,side*(12+rand()*12)),h=5+rand()*7;
   if(t.samples.some((q,j)=>!(j%5)&&Math.hypot(q.x-p.x,q.z-p.z)<9))continue;
   if(k===1){
     put('peak',0x647047,p.x,p.y*.45-5,p.z,13,p.y+11,13);
     box(0x593d2a,p.x,p.y+h*.3-2,p.z,.58,h+4,.58);
     put('tree',[0xf96724,0xb72d2b,0xffb631,0x7b952e][i%4],p.x,p.y+h*.78,p.z,4,h*.45,4,i);
   }else if(night){
     for(let j=0;j<1+i%3;j++){
       box([0x214461,0x8f365d,0x393376][(i+j)%3],p.x,j*3-.5,p.z,4,2.95,7,p.yaw);
       box(0x68d7ff,p.x,j*3+.86,p.z,4.06,.09,7.04,p.yaw,true);
     }
   }else{
     box(0x97e8f7,p.x,-1.95,p.z,rand()*10,.05,.27,0,true);
     if(i%5===0){
       box(0xf8fcff,p.x,7,p.z,.6,19,.6);
       const rotor=new T.Group();scene.add(rotor);rotors.push(rotor);
       rotor.position.set(p.x,16,p.z+.55);
       for(let j=0;j<3;j++){
         const ang=i+j*2*pi/3;
         const blade=new T.Mesh(keep(new T.BoxGeometry(.48,6.6,.42)),keep(G.std(0xfff9e9)));
         blade.position.set(3*Math.sin(ang),3*Math.cos(ang),0);blade.rotation.z=-ang;rotor.add(blade);
       }
     }
   }
 }
 function arch(s,x,w,color){
   const p=t.at(s,x);
   for(const sign of [-1,1]){
     const q=t.at(s,x+sign*w);
     box(color,q.x,q.y+2.45,q.z,.24,4.9,.33,p.yaw,true);
   }
   box(color,p.x,p.y+4.9,p.z,w*2+.25,.26,.34,p.yaw,true);
 }
 arch(0,0,5.7,0xffdf62);
 for(let j=0;j<24;j++)for(let row=0;row<3;row++){
   const p=t.at(row*.5,j*.5-5.75);box((j+row)%2?0xffffff:0x111121,p.x,p.y+.045,p.z,.51,.03,.5,p.yaw,true);
 }
 for(const m of a.marks){
   if(type===1)arch(m.s,m.x,1.9,0x3cffe5);
   else for(let j=-7;j<=7;j++){
     const p=t.at(m.s+j);
     box(Math.abs(j)===7?0xfff69c:0xb45322,p.x,p.y+.04,p.z,10.8,.03,1.09,p.yaw,true);
   }
 }
 for(const {shape,color,items,glow} of batches.values()){
   const geo=shape==='box'?new T.BoxGeometry():shape==='peak'?new T.ConeGeometry(1,1,7):new T.DodecahedronGeometry(1);
   const mat=glow?G.basic(color,{toneMapped:false}):G.std(color);
   const instances=new T.InstancedMesh(keep(geo),keep(mat),items.length);
   items.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));scene.add(keep(instances));
 }
 const model=G.buildCar(car.id,car.color,{noAdd:true,showroom:true,rim:car.rim});
 scene.add(model.g);
 const ghost=pb?.trace?.length?G.buildCar(pb.car,0x7dfcff,{noAdd:true,noShadowDecal:true}).g:null;
 if(ghost){
   const mat=keep(G.basic(0x82faff,{transparent:true,opacity:.23,depthWrite:false}));
   ghost.traverse(m=>{if(m.isMesh)m.material=mat;});scene.add(ghost);
 }
 let last=0;
 function draw(){
   for(const rotor of rotors)rotor.rotation.z=a.t*.85;
   const p=t.at(a.s,a.x),q=t.at(a.s+12,a.x*.65),back=t.at(a.s-7.2,a.x*.87);
   model.g.position.set(p.x,p.y+.055,p.z);
   model.g.rotation.set(Math.atan(p.slope),p.yaw-Math.atan2(a.lateral,Math.max(a.v,4)),a.steer*.025,'YXZ');
   model.roll(a.s-last,-a.steer*.23);model.setLights(a.braking,0,false);last=a.s;
   if(ghost){
     const i=Math.floor(a.t/.15),b=pb.trace[i],c=pb.trace[i+1],f=a.t/.15-i;
     ghost.visible=!!c&&Math.abs(b[0]/10-a.s)>3;
     if(c){const g=t.at((b[0]+(c[0]-b[0])*f)/10,(b[1]+(c[1]-b[1])*f)/10);ghost.position.set(g.x,g.y+.06,g.z);ghost.rotation.set(Math.atan(g.slope),g.yaw,0,'YXZ');}
   }
   cam.position.set(back.x,back.y+3.75,back.z);cam.lookAt(q.x,q.y+.4,q.z);sky.position.copy(cam.position);
   cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
   const renderer=G.env.renderer;
   renderer.setRenderTarget(null);renderer.render(scene,cam);
 }
 return {draw,dispose(){for(const x of assets)x.dispose?.();assets.clear();}};
};
}
