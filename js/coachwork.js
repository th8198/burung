// Detailed body shells for the showroom and driver's car. Traffic keeps the
// simpler fleet mesh. Metres from the front bumper, +Z aft.
(() => {
const T=THREE, G=window.G, PI=Math.PI;
const lerp=(a,b,t)=>a+(b-a)*t;
const sat=t=>Math.max(0,Math.min(1,t));
const ease=t=>sat(t)**2*(3-2*sat(t));
const fullShells=new WeakMap(),streetShells=new WeakMap();
// Nose and tail heights, front corner radius, roof taper, belt rise and door layout.
const shapes={
  jpntaxi:  [.955,1.105,.172,.074,.027,2.36,3.86],
  hiace:    [1.067,1.203,.134,.048,.013,1.56,3.4],
  nbox:     [.953,1.11,.150,.047,.025,1.72,2.85],
  jimny:    [1.01,1.11,.115,.060,.012,2.26],
  yaris:    [.795,1.04,.24,.139,.063,2.19,3.29],
  sienta:   [.935,1.09,.21,.080,.035,2.10,3.35],
  prius:    [.746,1.04,.28,.152,.068,2.54,3.71],
  roadster: [.685,.854,.275,.15,.035,2.86],
  alphard:  [1.167,1.31,.21,.09,.025,2.24,3.65]
};
G.touringBody=(id,s,base,street=false)=>{
  const cache=street?streetShells:fullShells;
  if(!shapes[id]) return base;
  if(cache.has(s)) return cache.get(s);
  const [nose,tail,rad,taper,rise,door,door2]=shapes[id];
  const {L,W,H,fo,wb,tr}=s, h=L/2, w=W/2, rear=fo+wb, sport=id==='roadster', suv=id==='jimny';
  const [a,b]=s.belt, r=s.roof, sill=s.sill-.092;
  const fast=sport||id==='prius', van=['alphard','sienta','nbox','hiace','jpntaxi'].includes(id);
  const bell=(v,centre,radius)=>Math.exp(-(((v-centre)/radius)**2));
  const parts={};
  function add(key,geo) {
    (parts[key] ||= []).push(geo);
  }
  // Each panel has its own smooth normals, with sharp edges between panels.
  function patch(key,n,m,normal,point) {
    // Trim the tessellation of parked and passing vehicles. Retain every
    // longitudinal side sample so the arch endpoints always meet the skirt.
    if(street){
      if(n>5&&n<64)n=Math.ceil(n/2);
      if(m>4)m=Math.ceil(m/2);
    }
    const xyz=[], uv=[], idx=[];
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){
      xyz.push(...point(i/n,j/m)); uv.push(i/n,j/m);
      if(i<n && j<m) {
        const k=j*(n+1)+i,l=k+n+1;
        idx.push(k,k+1,l,k+1,l+1,l);
      }
    }
    const pos=i=>new T.Vector3().fromArray(xyz,3*i);
    const p=pos(0), q=pos(n), t=pos(m*(n+1)+Math.floor(n/2));
    if(q.sub(p).cross(t.sub(p)).dot(new T.Vector3(...normal))<0) idx.reverse();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    add(key,g);
  }
  function box(key,x,y,f,width,height,depth,rx=0){
    const geo=new T.BoxGeometry(width,height,depth);
    geo.rotateX(rx);geo.translate(x,y,f-h);add(key,geo);
  }
  const bead=(key,pts,radius,n=12)=>add(key,new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),n,radius,5,false));
  const belt=f=>lerp(a[1],b[1],sat((f-a[0])/(b[0]-a[0])));
  const height=f=>f<a[0] ? lerp(nose,a[1],Math.pow(sat(f/a[0]),.72)) :
    f>b[0] ? lerp(b[1],tail,sat((f-b[0])/(L-b[0]))) : belt(f);
  const shoulder=f=>height(f)-.029+(fast?.035:.013)*bell(f,fo,.47)
    +(sport?.053:fast?.026:.011)*bell(f,rear,.55);
  const track=f=>w-.016-.043*(1-ease(f/.53))-.026*(1-ease((L-f)/.44));
  // The short kei overhang barely clears the tyre. Round the corners only
  // where the bumper still extends beyond the tread, including its inset.
  const aftRadius=Math.min(.135,Math.max(.005,L-rear-tr-.035));
  const bend=f=>rad*(1-sat(f/.65))**2 - aftRadius*(1-sat((L-f)/.5))**2;
  const arch=f=>Math.min(Math.abs(f-fo),Math.abs(f-rear));
  function side(f,y,sd,extra=0) {
    const k=sat((y-sill)/(shoulder(f)-sill));
    const sweep=sat((f-fo)/wb);
    const ridge=van?.78:lerp(.704,.84,sweep);
    const line=Math.min(.029,rise)*bell(k,ridge,.078);
    const scoop=(fast?.046:van?.016:.028)*bell(k,.34+.19*sweep,.22)*Math.sin(PI*sweep)**2;
    const waist=.031*Math.sin(k*PI)-.042*(1-ease(k/.26))
      -.014*Math.sin(sat((k-.12)/.64)*PI)*Math.sin(PI*sat((f-fo)/wb));
    const flare=(sport?.051:.036)*(1-ease(arch(f)/.66));
    const x=track(f)-.042+waist+line+flare-.01*ease((k-.89)/.11)-scoop
      +.017*bell(k,.12,.062)+.018*bell(k,ridge-.035,.18)*bell(f,rear,.53);
    return [sd*(Math.min(w-.006,x)+extra),y,f-h+bend(f)];
  }
  const edge=(f,sd=1)=>side(f,shoulder(f),sd);
  function deck(f,t) {
    const x=edge(f)[0], u=Math.abs(t);
    const crown=(fast?.048:.036)*(1-u*u);
    const crease=(sport?.026:.013)*Math.exp(-((u-.56)**2)/.004)*Math.sin(PI*sat(f/a[0]));
    const wing=bell(f,fo,.65)+bell(f,rear,.58);
    const peak=(fast?.052:.025)*bell(u,.776,.151)*(1-u**8)*wing;
    const fillet=(.036*(1-ease(f/.16))-.022*(1-ease((L-f)/.135)))*(1-u**4);
    return [x*t,shoulder(f)+crown+peak+crease,f-h+bend(f)*t*t+fillet];
  }
  const R=tr+.044;
  const cuts=[0];
  function to(f,n){
    const start=cuts[cuts.length-1];
    for(let i=1;i<=n;i++)cuts.push(lerp(start,f,i/n));
  }
  for(const axle of [fo,rear]){
    // End the arch at the bumper, even with the short rear overhang of a kei car.
    const ar=Math.min(R,axle-.02,L-axle-.018);
    to(axle-ar-.012,axle===fo?9:22);
    for(let k=0;k<=24;k++)cuts.push(axle-Math.cos(k*PI/24)*ar);
    cuts.push(axle+ar+.012);
  }
  to(L,6);
  const archFloor=f=>{
    const axle=f<(fo+rear)*.5?fo:rear, d=Math.abs(f-axle), ar=Math.min(R,axle-.02,L-axle-.018);
    return d>ar+.0001?sill:Math.max(sill,tr+Math.sqrt(Math.max(0,1-(d/ar)**2))*R);
  };
  for(const sd of [-1,1]) {
    const N=[sd,0,0], levels=[0,.045,.095,.15,.19,.29,.42,.52,.61,.675,.722,.764,.796,.828,.86,.89,.935,.976,1];
    patch('body',cuts.length-1,levels.length-1,N,(u,v)=>{
      const f=cuts[Math.round(u*(cuts.length-1))], low=archFloor(f);
      const y=lerp(sill,shoulder(f),levels[Math.round(v*(levels.length-1))]);
      return side(f,Math.max(low,y),sd);
    });
    for(const axle of [fo,rear]){
      const ar=Math.min(R,axle-.02,L-axle-.018);
      const lip=(u,v)=>{
        const f=axle-Math.cos(PI*u)*(ar+v), y=tr+Math.sin(PI*u)*(R+v);
        return side(f,y,sd,.006);
      };
      const band=suv ? .059:.023;
      patch(suv?'trim':'body',24,4,N,(u,v)=>{
        const p=lip(u,v*band);
        p[0]=sd*Math.min(w+.002,Math.abs(p[0])+(suv?.017:.009)*Math.sin(v*PI));return p;
      });
      patch('trim',24,1,[0,-1,0],(u,v)=>{
        const p=lip(u,0);p[0]-=sd*.23*v;return p;
      });
      patch('trim',24,1,N,(u,v)=>{
        const p=lip(u,0);p[0]=sd*(w-.23);p[1]=lerp(sill,p[1],v);return p;
      });
    }
    const start=fo+R+.052, end=rear-R-.045;
    patch('trim',14,2,N,(u,v)=>side(lerp(start-.034,end+.034,u),sill+v*(suv ? .109:.05),sd,.01));
    patch('chrome',14,1,N,(u,v)=>side(lerp(start,end,u),sill+.056+v*.011,sd,.013));
    // A folded rocker and a rising character line catch the long box lights.
    const rocker=fast?.095:.076;
    patch(suv?'trim':'body',24,5,N,(u,v)=>{
      const f=lerp(start,end,u);
      return side(f,sill+.031+v*rocker,sd,(.003+.029*Math.sin(PI*v))*(.3+.7*Math.sin(PI*u)));
    });
    if(fast){
      // Recessed gills just behind the front arch.
      for(const [key,offset,scale] of [['trim',.006,1],['slat',.01,.52]]){
        patch(key,9,3,N,(u,v)=>{
          const f=start+.011+.235*u;
          return side(f,sill+.215+.065*u+(v-.5)*scale*(.075-.064*u),sd,offset);
        });
      }
    }
    if(s.taxi){
      for(const [key,dy,thick] of [['chrome',.24,.023],['trim',.265,.028]]){
        patch(key,36,1,N,(u,v)=>{
          const f=lerp(fo+.12,L-.25,u);
          return side(f,belt(f)-dy+v*thick,sd,.008);
        });
      }
    }
    if(van&&door2){
      for(const [key,y0,hgt] of [['trim',.218,.024],['slat',.235,.007]]){
        patch(key,18,1,N,(u,v)=>{
          const f=lerp(door2-.14,L-.18,u);
          return side(f,belt(f)-y0+v*hgt,sd,.007);
        });
      }
    }
    const first=Math.max(a[0]+.045,start), last=door2||door;
    for(const f of [first,door,...(door2?[door2]:[])]) {
      const stop=Math.min(end,f), y0=sill+.09;
      const at=t=>lerp(f,stop,1-ease(t*1.7));
      patch('seam',1,24,N,(u,v)=>{
        const z=at(v)+.006*u;
        return side(z,lerp(y0,shoulder(z),v),sd,.0028);
      });
    }
    patch('seam',12,1,N,(u,v)=>side(lerp(first,Math.min(end,last),u),sill+.09+v*.006,sd,.003));
    for(const f of (door2?[door,door2]:[door])) {
      const loc=side(f-.145,belt(f)-.144,sd);
      for(const [key,off,k] of [['trim',.006,1],['chrome',.014,.74]]){
        const g=new T.SphereGeometry(1,12,7);
        g.scale(.012,.028*k,.089*k);g.translate(sd*Math.min(w-.012,Math.abs(loc[0])+off-.006),loc[1],loc[2]);add(key,g);
      }
    }
  }
  // Bonnet and boot. Leave the passenger compartment open to the cockpit.
  for(const [lo,hi] of [[0,a[0]],[b[0],L]]) {
    patch('body',32,14,[0,1,0],(u,v)=>deck(lerp(lo,hi,v),2*u-1));
    for(const sd of [-1,1]) patch('seam',1,14,[0,1,0],(u,v)=>{
      const p=deck(lerp(lo,hi,v),sd*(.842+.115*v+.008*u));p[1]+=.0018;return p;
    });
  }
  box('trim',0,sill+.017,h,W-.42,.055,L-.42);

  // The four glass surfaces and roof share the same boundary curves.
  const roof=(u,v)=>[(w-taper-.062-.026*(2*v-1)**2)*u,
    H-(fast?.067:.041)*u*u-(fast?.069:.032)*(2*v-1)**2-.02*u**8,
    lerp(r[0],r[1],v)-h+.055*u*u*(1-2*v)];
  function screen(back,u,v){
    const p=deck(back?b[0]:a[0],u),q=roof(u,back?1:0);
    const c=Math.sin(v*PI);
    return [lerp(p[0],q[0],v)+.016*c*u,lerp(p[1],q[1],v)+.036*c,
      lerp(p[2],q[2],v)+(back?1:-1)*c*(.036+.05*(1-u*u))];
  }
  for(const back of [false,true]){
    const N=[0,.2,back?1:-1];
    for(const [k,x1,x2,y1,y2] of [
      ['glass',-.94,.94,.049,.945],['trim',-1,1,0,.049],['trim',-1,1,.945,1],
      ['trim',-.963,-.94,.049,.945],['trim',.94,.963,.049,.945],
      ['body',-1,-.963,.049,.945],['body',.963,1,.049,.945]]){
      patch(k,x2-x1>.4?24:2,y2-y1>.2?10:1,N,(u,v)=>screen(back,lerp(x1,x2,u),lerp(y1,y2,v)));
    }
    if(!back || H>1.43){
      for(const sd of (back?[1]:[-1,1])) {
        const x=back?-.5:sd*.42-.27;
        bead(back?'trim':'mirror',[0,.25,.5,.75,1].map(t=>screen(back,x+t*(back ? .92:.64),.063+.032*t)),.011);
      }
    }
  }
  patch(sport?'trim':'body',24,16,[0,1,0],(u,v)=>roof(2*u-1,v));
  for(const sd of [-1,1]){
    const N=[sd,0,0];
    function pane(u,v,out=0){
      const p=screen(false,sd,v),q=screen(true,sd,v);
      const f=lerp(a[0],b[0],u);
      const lower=edge(f,sd),left=edge(a[0],sd),right=edge(b[0],sd);
      const pt=p.map((c,i)=>lerp(c,q[i],u)+(1-v)*(lower[i]-lerp(left[i],right[i],u)));
      pt[0]+=sd*(out+.016*Math.sin(u*PI)*Math.sin(v*PI));return pt;
    }
    const span=b[0]-a[0];
    const posts=[0,(sport?.093:.078)/span];
    for(const f of s.pillars) posts.push((f-a[0]-.056)/span,(f-a[0]+.056)/span);
    posts.push(1-(sport?.232:fast?.303:.153)/span,1);
    for(let j=1;j<posts.length;j++){
      const key=j===1 || j===posts.length-1 ? (sport?'trim':'body') : j%2?'trim':'glass';
      patch(key, key==='glass'?12:3,10,N,(u,v)=>{
        const t=lerp(posts[j-1],posts[j],u);
        // Keep the B pillar over the door latch instead of leaning with the windscreen.
        const target=(a[0]+t*span-r[0])/(r[1]-r[0]);
        return pane(lerp(t,lerp(t,sat(target),.75),v),lerp(.048,.938,v));
      });
    }
    for(const [key,lo,hi] of [['trim',0,.048],['trim',.938,.963],[sport?'trim':'body',.963,1]]) {
      patch(key,36,2,N,(u,v)=>pane(u,lerp(lo,hi,v)));
    }
    bead('chrome',Array.from({length:19},(_,i)=>pane(i/18,.014,.004)),.007,30);
    if(fast||id==='yaris'){
      bead('trim',Array.from({length:19},(_,i)=>pane(i/18,.96,.003)),.014,26);
    }
    if((id==='nbox'||suv||id==='sienta') && r[1]-r[0]>1.2) {
      bead('trim',[.08,.12,.32,.7,.87,.92].map(v=>{
        const p=roof(.79*sd,v);p[1]+=v===.08||v===.92?0:.042;return p;
      }),.019,24);
    }
    // Outside mirrors belong only to the showroom. The driver's live mirrors are built in car.js.
    const mf=a[0]+.18;
    box('mirror',sd*(w-.012),a[1]+.058,mf,.169,.038,.054);
    const cap=new T.SphereGeometry(1,18,10);
    cap.scale(.126,.071,.082);cap.translate(sd*(w+.099),a[1]+.116,mf-h);add('mirrorCap',cap);
    const lens=new T.SphereGeometry(1,16,8);
    lens.scale(.108,.06,.031);lens.translate(sd*(w+.099),a[1]+.116,mf-h+.054);add('mirror',lens);
  }
  // Material panels follow the same bumper surface, including the curved corners.
  const face=(front,x,y,out=0)=>{
    const f=front?0:L, sd=front?-1:1;
    const width=side(f,y,1)[0],t=Math.min(1,Math.abs(x)/width);
    const depth=(front? .018:.029)*bell(y,sill+.28,.165)*bell(t,.69,.22)
      -(front?.043:.033)*bell(y,sill+.16,.072)*bell(t,.78,.15);
    return [x,y,f-h+bend(f)*(x/width)**2+sd*(out+depth*ease((shoulder(f)-y)/.12)*(1-t**6)-.023*(1-ease((y-sill)/.12)))];
  };
  // Reserve 35 mm at each end for lamps and plate brackets. Taper only the
  // extremities, keeping the axle centres and door reference points unchanged.
  function bumperZ(z){
    if(z>0&&L-rear<tr+.05){
      // Fit the short tail without flattening the lens, grille and plate onto
      // one depth plane. Stop the lower lamp stack short of the outer plate.
      return z>h ? h-.017+(z-h)*(.017/.035) : z-.017*ease((z-h+.15)/.15);
    }
    return z-Math.sign(z)*.035*ease((Math.abs(z)-h+.24)/.24);
  }
  const onFace=(x,y,front)=>{
    const p=face(front,x,y,.004),q=face(front,x+.01,y,.004);
    const ang=Math.atan2(bumperZ(q[2])-bumperZ(p[2]),.01);
    p[2]=bumperZ(p[2]);
    return {p,ang};
  };
  const lamps={
    front:{x:w*(suv ? .69:.655),y:nose-((sport||id==='prius') ? .136:.167)},
    rear:{x:w*.665,y:tail-.147}
  };
  for(const front of [false,true]){
    const f=front?0:L, sd=front?-1:1,N=[0,0,sd], top=shoulder(f);
    patch('body',32,20,N,(u,v)=>{
      const t=2*u-1,y=lerp(sill,top,v);
      return face(front,t*side(f,y,1)[0],y);
    });
    patch('body',32,5,N,(u,v)=>{
      const p=deck(f,2*u-1);p[1]=lerp(top,p[1],Math.sin(v*PI*.5));
      p[2]-=sd*(1-Math.cos(v*PI*.5))*(front?.036:.022)*(1-(2*u-1)**4);return p;
    });
    function panel(k,x,y,width,ht,out,round=.22,slant=0) {
      patch(k,Math.max(6,Math.round(width*22)),10,N,(u,v)=>{
        const t=2*v-1, corner=1-Math.sqrt(Math.max(0,1-t*t));
        const dx=(u-.5)*(width-Math.min(width*.97,ht*round*2)*corner);
        return face(front,x+dx,y+t*ht*.5+dx*slant,out);
      });
    }
    panel('trim',0,sill+.062,W*.79,.112,.007);
    panel('chrome',0,sill+.036,W*.69,.012,.011);
    if(!front){
      // Lower valance, diffuser fins and a recessed garnish between the two light clusters.
      panel('grille',0,sill+.078,W*.61,.095,.016,.35);
      for(const pos of [-.19,-.095,0,.095,.19])panel('slat',W*pos,sill+.071,.016,.112,.024,.1);
      if(!suv)panel('trim',0,lamps.rear.y+.007,W*.56,.094,.009,.45);
    }
    if(front){
      const big=id==='alphard'||id==='hiace', grilleW=big?W*.71:suv?W*.43:sport?W*.54:W*.56;
      const gh=big ? .54:suv ? .145:sport ? .19:.215;
      const gy=big ? .65:suv ? .817:sill+.188;
      panel('trim',0,gy,grilleW+.043,gh+.03,.009,.41);
      panel('grille',0,gy,grilleW,gh,.014,.41);
      const bars=big?9:suv?6:4;
      for(let i=0;i<bars;i++) {
        const t=(i+.5)/bars-.5;
        panel(big||suv?'chrome':'slat',suv?t*grilleW:0,gy+(suv?0:t*gh),suv ? .028:grilleW*(.96-.44*t*t),suv ? .104:big ? .023:.009,.019);
      }
      if(!suv&&!big){
        // Recessed metal ribs follow the curved fascia, with a split lower lip.
        for(let i=-10;i<=10;i++){
          const x=i*grilleW*.043;
          panel('slat',x,gy,.006,gh*(.91-.002*i*i),.021,.05,.13);
        }
        patch('trim',40,3,N,(u,v)=>{
          const t=2*u-1;
          return face(true,w*.872*t,sill+.006+.042*v+.018*t*t,.026-.008*v);
        });
      }
      if(!sport && !suv && !big) {
        panel('trim',0,nose-.173,W*.49,.095,.016);
        panel('chrome',0,nose-.158,W*.48,.019,.019);
      }
      panel('chrome',0,suv?gy:big ? .875:nose-.162,.092,.059,.026,.5);
      panel('trim',0,suv?gy:big ? .875:nose-.162,.065,.035,.029,.5);
      for(const d of [-1,1]) {
        const round=suv||id==='sienta', wide=sport||id==='prius', y=lamps.front.y;
        const x=d*lamps.front.x, width=round ? .214:w*(wide?.497:.448), ht=round ? .214:wide ? .117:.148;
        const sl=round?0:d*(wide ? .196:.063), radius=round ? .5:.25;
        if(wide){
          // Swept projector housings, asymmetric DRLs and dark wing intakes.
          const lid=(k,dy1,dy2,scale,z)=>patch(k,24,4,N,(u,v)=>{
            const t=(u-.5)*scale, arch=1-.91*Math.pow(Math.abs(t*2),2);
            return face(true,x+d*t*width,y+ht*(.7*t+.082*Math.sin(PI*u)+arch*lerp(dy1,dy2,v)),z);
          });
          lid('chrome',-.57,.57,1,.017);
          lid('grille',-.51,.51,.983,.021);
          lid('head',.246,.354,.946,.027);
          for(const offset of [-.138,.115]){
            panel('chrome',x+d*offset*width,y+offset*.081,.068,.068,.026,.5);
            panel('grille',x+d*offset*width,y+offset*.081,.056,.056,.028,.5);
            panel('head',x+d*offset*width,y+offset*.081,.034,.034,.031,.5);
          }
        }else{
        panel('trim',x,y,width+.024,ht+.022,.018,radius,sl);
        panel('chrome',x,y,width,ht,.021,radius,sl);
        panel('grille',x,y,width-.016,ht-.016,.024,radius,sl);
        if(round) {
          panel('head',x,y,.164,.164,.027,.5);
          panel('grille',x,y,.136,.136,.030,.5);
          panel('head',x,y,.087,.087,.033,.5);
        } else {
          panel('head',x,y+ht*.292,width*.88,.016,.029,.34,sl);
          for(const i of [-1,1]) {
            const dx=i*width*.186, cy=y+dx*sl-ht*.09;
            panel('chrome',x+dx,cy,ht*.56,ht*.56,.029,.5);
            panel('head',x+dx,cy,ht*.4,ht*.4,.033,.5);
          }
        }
        }
        panel(d<0?'blL':'blR',x+d*.033,y-ht*.57-.015,.106,.017,.021,.35,sl);
        if(!big) {
          const x=d*w*.716;
          const duct=fast?.206:.161;
          panel('trim',x,sill+.169,duct,.147,.016,.35,d*.085);
          for(let i=-1;i<=1;i++)panel(i===1?'chrome':'slat',x,sill+.168+i*.035,duct*.8,.011,.022,.15,d*.085);
          if(!fast)panel('head',x,sill+.166,.05,.05,.026,.5);
        }
      }
    } else {
      const y=lamps.rear.y, bar=id==='prius'||id==='alphard';
      if(bar)panel('tail',0,y+.026,W*.7,.026,.017);
      // Sculpt the bumper shoulders and separate the painted hatch from its valance.
      patch('seam',32,1,N,(u,v)=>face(false,w*(2*u-1)*.895,sill+.202+v*.007+.027*(2*u-1)**4,.006));
      if(!suv){
        panel('trim',0,s.plateR-.048,.443,.215,.009,.37);
        for(let i=-1;i<=1;i++)panel('chrome',.023*i,y+.015,.011,.044,.029,.13,.58);
      }
      for(const d of [-1,1]){
        const x=d*lamps.rear.x, sw=suv ? .181:W*.207, ht=sport ? .117:.166;
        if(sport){
          panel('trim',x,y,.216,.142,.015,.5);
          panel('tail',x,y,.196,.121,.019,.5);
          panel('grille',x,y,.143,.078,.022,.5);
          panel('tail',x,y,.101,.042,.026,.5);
          panel('tail',x-d*.122,y+.036,.17,.024,.021,.4,d*.12);
          panel(d<0?'blL':'blR',x-d*.135,y-.005,.079,.017,.025);
        }else{
        panel('trim',x,y,sw+.021,ht+.023,.012,.38);
        panel('tail',x,y,sw,ht,.018,.34);
        panel('grille',x,y,sw*.84,ht*.59,.022,.37);
        for(let j=-1;j<=1;j++)panel('tail',x+j*sw*.23,y+ht*.19,sw*.196,.019,.026,.22);
        panel('tail',x-d*sw*.54,y+.024,sw*.31,.022,.024,.36);
        panel('head',x-d*sw*.16,y,.084,.025,.025);
        panel(d<0?'blL':'blR',x+d*sw*.19,y,.082,.031,.025);
        }
        if(van){
          // Trail down the rear corner; different heights for the three box silhouettes.
          const length=id==='nbox'?.37:id==='alphard'?.205:.288;
          panel('trim',d*w*.823,y-length*.51,.083,length,.018,.45);
          panel('tail',d*w*.823,y-length*.51,.045,length*.94,.022,.44);
          panel('tail',d*w*.787,y-length+.018,.084,.018,.026,.25);
        }else if(!suv&&!sport){
          panel('tail',d*w*.733,y-.094,.113,.035,.027,.31,d*.36);
        }
        panel('tail',d*W*.337,sill+.102,.144,.029,.021);
        if(sport || id==='alphard') {
          panel('chrome',d*W*.29,sill+.053,.126,.072,.029,.5);
          panel('grille',d*W*.29,sill+.053,.104,.057,.033,.5);
        }
      }
      if(!suv)panel('chrome',0,y+.003,.104,.024,.021,.47);
    }
    const py=front?(suv ? .59:Math.max(sill+.174,nose-.395)):suv ? .498:s.plateR-.041;
    const z=f-h+sd*.014;
    box('trim',0,py,z+h,.374,.197,.038);
    const pl=new T.PlaneGeometry(.33,.165);
    if(front)pl.rotateY(PI);
    pl.translate(0,py,z+sd*.021);add('plate',pl);
  }

  // The recessed hatch panel is visible in the chase camera.
  if(!suv) {
    const y=s.plateR-.041;
    box('trim',0,y+.121,L+.006,.486,.021,.027);
    box('chrome',0,y+.132,L+.011,.472,.013,.026);
    for(const sd of [-1,1]) {
      const path=[[.72,.028],[.76,.049],[.785,.15],[.785,.74],[.76,.92],[.66,.97]];
      bead('seam',path.map(([x,v])=>face(false,x*w*sd,lerp(sill+.155,tail-.04,v),.004)),.003);
    }
  }
  if(suv) {
    for (const [k,rad,depth,dz] of [['trim',.33,.231,.119],['body',.252,.038,.226],['chrome',.055,.012,.249]]) {
      add(k,new T.CylinderGeometry(rad,rad,depth,36).rotateX(PI/2).translate(0,.984,h+dz));
    }
  }
  if(!sport && !suv) {
    const p=roof(0,1);
    box('trim',0,p[1]-.018,p[2]+h+.084,W*.72,.048,.182);
    box('tail',0,p[1]-.018,p[2]+h+.178,.33,.015,.009);
  }
  // A low integrated lip on the two fastbacks. Its end points stay inside the bumper.
  if(fast){
    patch('body',36,6,[0,1,0],(u,v)=>{
      const t=(u*2-1)*.922,p=deck(L-.109+.102*v,t);
      p[1]+=(.003+.042*ease(v))*(1-(t/.922)**4);return p;
    });
    patch('body',36,1,[0,0,1],(u,v)=>{
      const t=(u*2-1)*.922,p=deck(L-.007,t);
      p[1]+=.045*v*(1-(t/.922)**4);return p;
    });
  }
  // Street and preview cars show headrests through the tinted glass.
  box('cabin',0,a[1]-.105,a[0]+.26,W-.2,.201,.55);
  for(const d of [-1,1]){
    const [x,y,f]=s.eye||[.36,H-.34,a[0]+.89];
    box('cabin',d*x,y-.35,f+.29,.411,.56,.121,-.135);
    const head=new T.SphereGeometry(1,12,8);
    head.scale(.148,.11,.068);head.translate(d*x,y+.014,f+.355-h);add('cabin',head);
  }
  const out=Object.create(base);
  for(const [name,geos] of Object.entries(parts)) {
    out[name]=T.BufferGeometryUtils.mergeBufferGeometries(geos.map(g=>{
      const raw=g.index?g.toNonIndexed():g;
      const pos=raw.attributes.position;
      for(let i=0;i<pos.count;i++) pos.setZ(i,bumperZ(pos.getZ(i)));
      if(name!=='plate')raw.deleteAttribute('uv');
      return raw;
    }));
  }
  out.onFace=onFace;
  out.lamps=lamps;
  out.windshield=[r[0],H-.077];
  out.roofHalf=w-taper-.062;
  out.paint=out.paintOpen=out.body;
  out.roof=null;
  out.trimCab=out.trim;
  cache.set(s,out);
  return out;
};
// The chosen wheel changes spoke layout as well as finish. Build only the
// selected pattern, share it across axles and keep the original rolling radius.
const wheels=new WeakMap();
G.touringWheel=(o,s,design)=>{
  design=design||0;
  if(!wheels.has(o)) wheels.set(o,[]);
  const set=wheels.get(o);
  if(set[design]) return set[design];
  const R=s.tr, count=[s.spare?6:s.L===G.CARS.roadster.L?7:6,9,5,5][design], split=design===3||(!design&&!s.spare);
  const pieces=[
    new T.TorusGeometry(R*.643,.009,6,54).translate(0,0,.027),
    new T.TorusGeometry(R*.609,.005,5,48).translate(0,0,.026),
    new T.CylinderGeometry(R*.203,R*.237,.044,22).rotateX(PI/2).translate(0,0,.021),
    new T.TorusGeometry(.036,.006,5,24).translate(0,0,.044)];
  for(let i=0;i<5;i++)pieces.push(new T.CylinderGeometry(.0065,.007,.012,7).rotateX(PI/2).translate(0,.041,.043).rotateZ(i*PI*.4));
  for(let i=0;i<count;i++){
    const a=2*PI*i/count;
    for(const side of split?[-1,1]:[0]){
      const outer=side*(!design?.039:.052)+(design===1?.024:0), inner=side*.007;
      const half=design===2?.026:split?.008:.012;
      const spoke=new T.Shape();
      spoke.moveTo(inner-half,R*.167); spoke.lineTo(outer-half,R*.636);
      spoke.lineTo(outer+half,R*.636); spoke.lineTo(inner+half,R*.167);spoke.closePath();
      const g=new T.ExtrudeGeometry(spoke,{depth:.022,bevelSegments:1,bevelSize:.003,bevelThickness:.004});
      g.translate(0,0,.013);g.rotateZ(a);pieces.push(g);
    }
  }
  return set[design]=T.BufferGeometryUtils.mergeBufferGeometries(pieces.map(g=>g.index?g.toNonIndexed():g));
};
})();
