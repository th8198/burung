// The circuit borrows the main renderer and cached car meshes. Dispose only track assets.
{
const T=THREE,pi=Math.PI;
G.rallyView=function(a,car,pb){
 const {track:t,index:k,type}=a,L=t.L,night=k===2;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(64,innerWidth/innerHeight,.18,1450);
 scene.environment=G.scene.environment;
 const haze=G.C([0xbed4df,0xc7927a,0x222645][k]);
 scene.background=haze;scene.fog=new T.FogExp2(haze,[.0033,.0048,.0037][k]);
 const assets=new Set(),keep=x=>(assets.add(x),x);
 function mesh(geo,mat){
   const m=new T.Mesh(keep(geo),keep(mat));scene.add(m);return m;
 }
 const horizon=G.T.horizons ||= G.photo('horizons.webp','#547192',null,{wrap:false});
 // Cylindrical projection. The tiny overlap hides the seam in the three atlas bands.
 const air=`
 uniform sampler2D vista;
 vec3 envColor(vec3 d){
   float u=fract(atan(d.x,-d.z)*.159155+.5);
   float row=clamp(${[.81,.77,.78][k]}-d.y*1.22,.034,.966);
   vec2 uv=vec2(.07+.93*u,1.-(row+${k}.0)/3.);
   vec3 col=texture2D(vista,uv).rgb;
   if(u>.925)col=mix(col,texture2D(vista,vec2(uv.x-.93,uv.y)).rgb,smoothstep(.925,1.,u));
   return pow(col,vec3(2.2));
 }`;
 const sky=mesh(new T.SphereGeometry(900,48,24),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{vista:{value:horizon}},
   vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:air+`varying vec3 p;
   void main(){
     vec3 d=normalize(p);
     gl_FragColor=vec4(envColor(d),1.);
     #include <encodings_fragment>
   }`}));
 const ambient=new T.HemisphereLight(0xe9f4ff,0x514d62,night?.57:.85);
 const sun=new T.DirectionalLight(night?0x89c9ff:k?0xffc68c:0xffefd5,night?.88:2.25);
 sun.position.set(-50,74,40);scene.add(ambient,sun);
 const dynamicShadows=G.env.renderer.shadowMap.enabled&&G.profile().shadow>0;
 if(dynamicShadows){
   sun.castShadow=true;sun.shadow.mapSize.set(512,512);
   Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:36});
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.012;
   scene.add(sun.target);
 }
 const water=mesh(new T.PlaneGeometry(1500,1500),new T.ShaderMaterial({
   uniforms:{vista:{value:horizon},time:{value:0}},
   vertexShader:'varying vec3 wPos;void main(){wPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wPos,1.);}',
   fragmentShader:air+`varying vec3 wPos;uniform float time;
   void main(){
     vec3 v=normalize(wPos-cameraPosition);
     vec2 p=wPos.xz;
     float a=sin(p.x*.7+p.y*3.+time)*.012+sin(p.x*1.9-p.y*5.+time*2.)*.011+sin(p.y*6.+sin(p.x*4.))*.013;
     v.y=-v.y+a*(1.-smoothstep(8.,65.,length(wPos-cameraPosition)));
     vec3 reflection=envColor(normalize(v));
     vec3 col=mix(${night?'vec3(.005,.016,.046)':'vec3(.006,.12,.22)'},reflection,.49);
     gl_FragColor=vec4(col,1.);
     #include <encodings_fragment>
   }`}));
 water.rotation.x=-pi/2;water.position.y=-2;
 water.visible=k!==1;
 // Shared pieces are instanced by shape and material.
 const rotors=[],batches=new Map(),dummy=new T.Object3D();
 function put(shape,color,x,y,z,w,h,d,yaw=0,glow=false,tilt=0){
   const key=[shape,color,glow].join('/');
   if(!batches.has(key))batches.set(key,{shape,color,glow,items:[]});
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix();
   batches.get(key).items.push(dummy.matrix.clone());
 }
 const box=(...args)=>put('box',...args);
 let seed=2331;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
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
   if(flat){mesh(g,G.basic(0xffffff,{vertexColors:true,side:T.DoubleSide}));return;}
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   const mat=G.std(0xffffff,{map:G.T.asphalt,bumpMap:G.T.asphalt.bump,bumpScale:.012,vertexColors:true,side:T.DoubleSide,envMapIntensity:night?.07:.23,roughness:night?.43:.85});
   mat.onBeforeCompile=sh=>{
     sh.uniforms.vista={value:horizon};
     sh.fragmentShader=air+'\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`
       #include <emissivemap_fragment>
       float x=vUv.x*4.,s=vUv.y*4.;
       float edge=smoothstep(3.95,6.38,abs(x));
       float grooves=abs(fract(x*.47)-.5);
       float grit=texture2D(map,vUv*.28).r;
       diffuseColor.rgb*=vec3(.82,.88,.95)*(.59+grit*.71-.24*edge-.18*(1.-smoothstep(.035,.18,grooves)));
       ${k===1?'diffuseColor.rgb*=.72+.28*smoothstep(.26,.53,grit+sin(s*.34+x*.7)*.17);':''}
       ${night?`
       vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
       ray.y=ray.y*.16+(grit-.35)*.12;
       float lamp=pow(.5+.5*cos(s*.262+x*.23),4.);
       float wet=texture2D(map,vUv*.62).r;
       totalEmissiveRadiance+=envColor(ray)*(.035+wet*.14)+mix(vec3(.022,.12,.29),vec3(.23,.022,.07),step(0.,x))*(.14+lamp)*(.22+edge)*wet*2.;
       `:''}
     `);
   };
   mesh(g,mat).receiveShadow=true;
 }
 ribbon(-6.6,6.6,0,night?0x898fa3:0xccccd1);
 for(let i=0;i<L;i+=8){
   const p=t.at(i);box(0xdbe4eb,p.x,p.y+.03,p.z,.13,.025,2,p.yaw,true);
 }
 // Verges, guard rails and vegetation follow the bank height, including the seam.
 const leaves=[], lamps=[];
 function plant(p,h,angle,kind){
   const [u,v,u1,v1,ratio]=G.TREE_ATLAS[kind];
   const tint=[0xffab50,0xffd991,0xb9a55b,0xff773b][Math.floor(rand()*4)];
   for(let j=0;j<2;j++)leaves.push({p,h,angle:angle+j*pi/2,u,v,u1,v1,ratio,tint});
 }
 for(const side of [-1,1]){
   ribbon(side*5.36,side*5.5,.03,0xf0eee1,true);
   ribbon(side*5.6,side*6.2,.035,night?0x35708f:0xc6322d,true,3,night?0xc4d2da:0xe1ded3);
   if(k===1){
     const ground=[],uv=[],ix=[];
     for(let j=0;j<=L;j++){
       for(const off of [6.15,10,18,30]){
         const p=t.at(j,side*off);
         ground.push(p.x,p.y-(off-6)*.18-.12,p.z);uv.push(j/6,off/6);
       }
       if(j)for(let h=0;h<3;h++){const b=j*4-4+h;ix.push(b,b+1,b+4,b+1,b+5,b+4);}
     }
     const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ground,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
     mesh(g,G.std(0x9f8548,{map:G.T.grass,side:T.DoubleSide}));
     for(let i=0;i<L;i+=3){
       const dist=10+rand()*15,p=t.at(i,side*dist);p.y-=(dist-6)*.18+.4;
       if(!t.samples.some((q,j)=>!(j%4)&&Math.hypot(q.x-p.x,q.z-p.z)<9))plant(p,7+rand()*11,p.yaw+.55,i%2?'keyaki_1':'kusunoki');
       const low=t.at(i,side*8);low.y-=.62;
       plant(low,1+rand()*1.6,low.yaw+.95,'tsutsuji');
     }
   }
   for(let i=0;i<L;i+=3){
     const p=t.at(i,6.46*side);
     box(0x333b45,p.x,p.y-.11,p.z,.45,.56,3.16,p.yaw);
     box(0x545c65,p.x,p.y+.38,p.z,.14,.86,.16,p.yaw);
     for(const h of [.38,.65])box(night?0x79818d:0xbcc1c5,p.x,p.y+h,p.z,.15,.16,3.14,p.yaw);
     box(i%12===0?0xffbe66:night?0x56deff:0xeeeeee,p.x,p.y+.78,p.z,.17,.056,i%12===0?.35:3.16,p.yaw,true);
     if(i%9===0&&Math.abs(p.bend)>.012&&Math.sign(p.bend)===side){
       const b=t.at(i,side*6.18);
       box(0x14181d,b.x,b.y+1.58,b.z,1.31,1.5,.12,b.yaw);
       for(const sign of [1,-1])box(0xffc447,b.x+.1*Math.sin(b.yaw),b.y+1.58+.25*sign,b.z+.1*Math.cos(b.yaw),.9,.21,.07,b.yaw,true,sign*side*.66);
     }
     if(i%24===0&&k!==1){
       const pole=t.at(i,side*6.82),arm=t.at(i,side*5.95);
       box(0x424953,pole.x,pole.y+3.15,pole.z,.14,7.1,.14,pole.yaw);
       box(0x434a58,arm.x,arm.y+6.64,arm.z,2,.15,.29,arm.yaw);
       box(0xffefd6,arm.x,arm.y+6.54,arm.z,1.45,.1,.26,arm.yaw,true);
       if(night)lamps.push([arm.x,arm.y+6.5,arm.z]);
     }
   }
 }
 if(leaves.length){
   const xyz=[],uv=[],rgb=[],faces=[];
   for(const {p,h,angle,u,v,u1,v1,ratio,tint} of leaves){
     const start=xyz.length/3,dx=Math.cos(angle)*h*ratio*.5,dz=Math.sin(angle)*h*ratio*.5;
     const c=G.C(tint);
     for(const y of [0,1])for(const side of [-1,1]){
       xyz.push(p.x+dx*side,p.y+y*h,p.z+dz*side);uv.push(side<0?u:u1,y?v1:v);
       const f=y?1.6:.39;rgb.push(c.r*f,c.g*f,c.b*f);
     }
     faces.push(start,start+1,start+2,start+1,start+3,start+2);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(faces);
   const mat=G.basic(0xffffff,{map:G.T.trees,vertexColors:true,alphaTest:.46,side:T.DoubleSide});
   mat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),.78);');};
   mesh(geo,mat);
 }
 if(lamps.length){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lamps.flat(),3));
   const halo=keep(G.tex(128,128,ctx=>{
      const grad=ctx.createRadialGradient(64,64,0,64,64,64);
      grad.addColorStop(0,'#ffffff');grad.addColorStop(.1,'#b4dfff88');grad.addColorStop(.55,'#5d99fb24');grad.addColorStop(1,'#1e57d600');
      ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
   },false));
   scene.add(new T.Points(keep(g),keep(new T.PointsMaterial({size:7,map:halo,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))));
 }
 for(let i=0;i<L;i+=7){
   const side=i%2?1:-1,p=t.at(i,side*(12+rand()*12)),h=5+rand()*7;
   if(t.samples.some((q,j)=>!(j%5)&&Math.hypot(q.x-p.x,q.z-p.z)<9))continue;
   if(k===1)continue;
   if(night){
     if(i%4!==0)continue;
     const pad=t.at(i,side*21);
     box(0x2b3847,pad.x,-1.42,pad.z,12,1.7,14,p.yaw);
     for(let j=0;j<1+i%3;j++){
       put('cargo',0xffffff,pad.x,j*2.65+.78,pad.z,3,2.62,10,p.yaw);
     }
   }else{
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
   const p=t.at(s,x),height=s?4.9:4.03;
   for(const sign of [-1,1]){
     const q=t.at(s,x+sign*w);
     box(0x282d38,q.x,q.y+height/2,q.z,.36,height,.46,p.yaw);
     box(color,q.x+.25*Math.sin(p.yaw),q.y+height/2,q.z+.25*Math.cos(p.yaw),.21,height,.04,p.yaw,true);
   }
   box(0x18212b,p.x,p.y+height,p.z,w*2+.35,s?.42:1.26,.54,p.yaw);
   box(color,p.x,p.y+height-(s?.23:.65),p.z,w*2+.35,.084,.56,p.yaw,true);
   if(!s){
     const map=keep(G.tex(1024,96,g=>{
       g.fillStyle='#101720';g.fillRect(0,0,1024,96);
       g.fillStyle='#f43442';g.fillRect(0,0,240,96);g.fillRect(784,0,240,96);
       g.fillStyle='#ffffff';g.font='italic 1000 58px Arial';g.textAlign='center';
       g.fillText('FUCHU  /  DRIVE',512,68);
       for(const x of [23,809])for(let i=0;i<7;i++)for(let j=0;j<3;j++)if((i+j)%2===0)g.fillRect(x+27*i,8+27*j,27,27);
     },false));
     const sign=mesh(new T.PlaneGeometry(11.5,1.18),G.basic(0xffffff,{map,toneMapped:false}));
     sign.position.set(p.x+.31*Math.sin(p.yaw),p.y+height,p.z+.31*Math.cos(p.yaw));sign.rotation.y=p.yaw;
   }
 }
 arch(0,0,5.7,0xf4474a);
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
   const geo=new T.BoxGeometry();
   const mat=glow?G.basic(color,{toneMapped:false}):G.std(color,{envMapIntensity:night?.2:.55});
   if(shape==='cargo'){
     mat.map=keep(G.tex(512,128,g=>{
       g.fillStyle='#465772';g.fillRect(0,0,512,128);
       for(let x=4;x<512;x+=14){g.fillStyle='#273c55';g.fillRect(x,3,7,123);g.fillStyle='#728199';g.fillRect(x,3,2,123);}
       g.fillStyle='#cad9e9';g.font='italic 900 37px Arial';g.fillText('FD  /  LOGISTICS',38,64);
       g.fillStyle='#f06443';g.fillRect(38,77,145,9);
     }));
   }
   const instances=new T.InstancedMesh(keep(geo),keep(mat),items.length);
   items.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));scene.add(keep(instances));
 }
 const model=G.buildCar(car.id,car.color,{noAdd:true,showroom:true,circuit:true,rim:car.rim});
 scene.add(model.g);
 // Match paint and glass reflections to the active course, independent of city weather.
 const chrome=keep(new T.MeshBasicMaterial({color:G.C(0xff2414),toneMapped:false}));
 const lit=new Map();
 model.g.traverse(m=>{
   if(!m.isMesh)return;
   if(m.material===G.carMat.tailOff&&night){m.material=chrome;return;}
   const old=m.material;
   if(!old.isMeshPhysicalMaterial||old===G.carMat.tailOff)return;
   if(!lit.has(old)){
     const mat=keep(old.clone());
     mat.envMapIntensity=night?.32:1.05;
     mat.onBeforeCompile=sh=>{
       old.onBeforeCompile(sh);
       sh.uniforms.vista={value:horizon};
       sh.fragmentShader=air+'\n'+sh.fragmentShader
         .replace('#include <tonemapping_fragment>',`
           vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
           float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.);
           vec3 mirror=envColor(normalize(vec3(ray.x,ray.y*.56,ray.z)));
           gl_FragColor.rgb=gl_FragColor.rgb*${night?'.52':'.83'}+mirror*(.13+edge*.38)*smoothstep(-.19,.05,ray.y);
           #include <tonemapping_fragment>`);
     };
     mat.customProgramCacheKey=()=> 'vista-'+k+'-'+old.id;
     lit.set(old,mat);
   }
   m.material=lit.get(old);
 });
 const glow=keep(G.tex(128,128,ctx=>{
   const grad=ctx.createRadialGradient(64,64,0,64,64,64);
   grad.addColorStop(0,'#ff361bd9');grad.addColorStop(.38,'#ff160953');grad.addColorStop(1,'#ff220000');
   ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
 },false));
 const red=keep(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 for(const side of [-1,1]){
   const sprite=new T.Sprite(red);sprite.position.set(side*model.lamps.rear.x,model.lamps.rear.y,model.len*.5+.04);
   sprite.scale.set(1.1,.68,1);model.g.add(sprite);
 }
 const rival=a.gp?G.buildCar(a.gp.opponent,[0xe64737,0x1ba9ec,0xfbbd19][a.gp.tier],{noAdd:true,street:true,noGlow:true,circuit:true}):null;
 let rivalLast=0;
 if(rival)scene.add(rival.g);
 const ghost=pb?.trace?.length?G.buildCar(pb.car,0x7dfcff,{noAdd:true,noShadowDecal:true}).g:null;
 if(ghost){
   const mat=keep(G.basic(0x82faff,{transparent:true,opacity:.23,depthWrite:false}));
   ghost.traverse(m=>{if(m.isMesh)m.material=mat;});scene.add(ghost);
 }
 let last=0;
 function draw(){
   for(const rotor of rotors)rotor.rotation.z=a.t*.85;
   const p=t.at(a.s,a.x),q=t.at(a.s+10,a.x*.65),back=t.at(a.s-7.1-(model.len-3.4)*.54,a.x*.88);
   water.material.uniforms.time.value=a.t;
   model.g.position.set(p.x,p.y+.016,p.z);
   model.g.rotation.set(Math.atan(p.slope),p.yaw-Math.atan2(a.lateral,Math.max(a.v,4)),a.steer*.025,'YXZ');
   model.roll(a.s-last,-a.steer*.23);model.setLights(a.braking,0,false);if(night&&!a.braking&&model.stop)model.stop.material=chrome;
   red.opacity=a.braking?.86:night?.39:0;last=a.s;
   if(rival){
     // Non-contact pace car. Integrate a launch ramp, then vary the pace by sector.
     const duration=a.gp.goal/100,u=a.t;
     const s=G.league.distance(a.gp.goal,u,t.L),lane=2.6+Math.sin(s/t.L*Math.PI*6)*.55;
     const g=t.at(s,lane);
     rival.g.position.set(g.x,g.y+.035,g.z);
     rival.g.rotation.set(Math.atan(g.slope),g.yaw,0,'YXZ');
     rival.g.visible=u<duration&&(Math.abs(s-a.s)>4.7||Math.abs(a.x-lane)>2.05);
     rival.roll(s-rivalLast,0);rivalLast=s;
   }
   if(ghost){
     const i=Math.floor(a.t/.15),b=pb.trace[i],c=pb.trace[i+1],f=a.t/.15-i;
     ghost.visible=!!c&&Math.abs(b[0]/10-a.s)>3;
     if(c){const g=t.at((b[0]+(c[0]-b[0])*f)/10,(b[1]+(c[1]-b[1])*f)/10);ghost.position.set(g.x,g.y+.06,g.z);ghost.rotation.set(Math.atan(g.slope),g.yaw,0,'YXZ');}
   }
   cam.fov=53+Math.min(6,a.v*.2);
   cam.position.set(back.x,back.y+2.58+.31*model.s.H,back.z);cam.lookAt(q.x,q.y+.22,q.z);sky.position.copy(cam.position);
   cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
   const renderer=G.env.renderer;
   if(dynamicShadows){
     sun.target.position.copy(model.g.position);
     sun.position.copy(sun.target.position).add(new T.Vector3(-8,12,-6));
     renderer.shadowMap.needsUpdate=true;
   }
   const exposure=renderer.toneMappingExposure;
   renderer.toneMappingExposure=night?.9:.87;
   try{renderer.setRenderTarget(null);renderer.render(scene,cam);}finally{renderer.toneMappingExposure=exposure;}
 }
 return {draw,dispose(){sun.shadow.map?.dispose();G.env.renderer.shadowMap.needsUpdate=true;for(const x of assets)x.dispose?.();assets.clear();}};
};
}
