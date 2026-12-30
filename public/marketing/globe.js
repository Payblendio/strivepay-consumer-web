/* Orthographic atlas with front-hemisphere clipping. Geography from World Atlas /
   Natural Earth. See assets/world-countries.LICENSE.txt. */
(() => {
  'use strict';
  const {sin,cos,atan2,acos,asin,min,max,abs,hypot,PI,round} = Math;
  const rad=PI/180, tau=2*PI;
  const clamp=(v,a,b)=>max(a,min(v,b));
  const wrap=a=>atan2(sin(a),cos(a));
  const vector=(lon,lat)=>[sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)];
  const iso=n=>String(n).padStart(3,'0');
  const ease=t=>t<.5 ? 4*t*t*t : 1-4*(1-t)**3;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let mapPromise, lighting;

  // Spherical interpolation stays on the shorter great-circle path even when
  // crossing the date line. Keep a deterministic axis for antipodal points.
  function flight(lng,lat,toLng,toLat) {
    const a=vector(lng,lat),b=vector(toLng,toLat);
    const dot=clamp(a[0]*b[0]+a[1]*b[1]+a[2]*b[2],-1,1);
    const angle=acos(dot), n=b.map((v,i)=>v-dot*a[i]);
    const length=hypot(...n);
    const tangent=length>1e-8 ? n.map(v=>v/length) : [cos(lng),0,-sin(lng)];
    return {
      angle,
      at(t) {
        if(t>=1) return [toLng,toLat];
        const x=cos(angle*t), y=sin(angle*t);
        const p=a.map((v,i)=>v*x+tangent[i]*y);
        return [atan2(p[0],p[2]),asin(clamp(p[1],-1,1))];
      }
    };
  }

  // Decode shared delta-encoded TopoJSON arcs once. Densify long straight
  // segments for polar and coastal edges at high zoom, then remove duplicates.
  function decode(data) {
    const {scale,translate}=data.transform;
    const arcs=data.arcs.map(arc=>{
      let x=0,y=0;
      return arc.map(([dx,dy])=>[(translate[0]+scale[0]*(x+=dx))*rad,(translate[1]+scale[1]*(y+=dy))*rad]);
    });
    function ring(refs) {
      const points=[];
      for (const ref of refs) {
        const arc=arcs[ref<0?~ref:ref];
        for(let i=0;i<arc.length-1;i++) {
          const [lng,lat]=arc[ref<0?arc.length-1-i:i];
          const [nextLng,nextLat]=arc[ref<0?arc.length-2-i:i+1];
          const dl=wrap(nextLng-lng),dt=nextLat-lat;
          const count=max(1,Math.ceil(max(abs(dl),abs(dt))/(1.75*rad)));
          for(let j=0;j<count;j++) points.push(...vector(lng+dl*j/count,lat+dt*j/count));
        }
      }
      return new Float64Array(points);
    }
    return data.objects.countries.geometries.map(g=>({
      id:g.id!=null ? iso(g.id) : {'Kosovo':'XK','N. Cyprus':'196','Somaliland':'706'}[g.properties?.name],
      rings:(g.type==='MultiPolygon'?g.arcs.flat():g.arcs).map(ring)
    }));
  }
  const grid=[];
  for(let i=0;i<24;i++)
    grid.push(Array.from({length:91},(_,j)=>vector(i*PI/12,(j-45)*rad*2)));
  for(let i=-5;i<=5;i++)
    grid.push(Array.from({length:181},(_,j)=>vector(j*rad*2,i*PI/12)));

  // A cached normal-based lighting pass keeps the highlight and the ambient
  // return light fixed while geography moves with the sphere.
  function shader() {
    if(lighting) return lighting;
    const size=512;
    lighting=document.createElement('canvas');
    lighting.width=lighting.height=size;
    const c=lighting.getContext('2d'), image=c.createImageData(size,size);
    for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
      const x=(i+.5)*2/size-1, y=(j+.5)*2/size-1;
      const z=Math.sqrt(max(0,1-x*x-y*y));
      const lambert=clamp(.79*z-.35*x-.5*y,-1,1);
      const reflection=max(0,.917*z-.23*x-.33*y)**24;
      const rim=(1-z)**4;
      const light=.15*max(0,lambert)**3+.075*reflection+.52*rim;
      const shade=.47*clamp((.64-lambert)/1.09,0,1)*(1-rim);
      const opacity=shade+light;
      const f=light/max(.0001,opacity);
      const k=(j*size+i)*4;
      image.data[k]=36+218*f;
      image.data[k+1]=19+236*f;
      image.data[k+2]=112+143*f;
      image.data[k+3]=255*opacity;
    }
    c.putImageData(image,0,0);
    return lighting;
  }

  window.makeAtlas=function makeAtlas(canvas,countries,{select=()=>{},pin=()=>{},hover=()=>{}}={}) {
    const ctx=canvas.getContext('2d');
    const root=document.documentElement;
    // A few geographic centroids lie between islands or overlap a nearby
    // microstate at this map resolution. Use land anchors for these pins.
    const anchors={IT:[42.6,13.1],BS:[24.57,-78],NC:[-21.36,165.5],NZ:[-39.75,175.6],PH:[14.55,121.3]};
    const items=countries.filter(c=>c.code && Number.isFinite(+c.lon) && Number.isFinite(+c.lat)).map(c=>{
      const [latitude,longitude]=anchors[c.code]||[+c.lat,+c.lon];
      const lng=longitude*rad,phi=latitude*rad;
      return {...c,lng,phi,point:vector(lng,phi)};
    });
    const byCode=new Map(items.map(c=>[c.code,c]));
    const byId=new Map(items.filter(c=>c.id!=null).map(c=>[iso(c.id),c]));
    if(byCode.has('XK')) byId.set('XK',byCode.get('XK'));
    const start=[8*rad,19*rad];
    let [lng,lat]=start, scale=1, selected=null, shapes=[], small=[];
    let width=0,height=0,cx,cy,r,cl,sl,ct,st,frame=0,move,zoomMove;
    let hovered=null,paths=[],markers=[],pointer=null,visible=true,disposed=false;
    const touches=new Map();
    const still=()=>reduce.matches || root.hasAttribute('data-paused');
    const ratio=()=>min(3,max(1,window.devicePixelRatio||1));
    const factor=t=>clamp(t,.78,3.8);

    function request() {
      if(!disposed && !frame && visible && !document.hidden) frame=requestAnimationFrame(update);
    }
    function resize() {
      const rect=canvas.getBoundingClientRect();
      if(!rect.width || !rect.height) return;
      width=rect.width;height=rect.height;
      const dpr=min(ratio(),2304/max(width,height));
      const w=round(width*dpr),h=round(height*dpr);
      if(canvas.width!==w || canvas.height!==h) {canvas.width=w;canvas.height=h;}
      ctx.setTransform(w/width,0,0,h/height,0,0);
      request();
    }
    function update(now) {
      frame=0;
      if(!width || !height || disposed || !visible || document.hidden) return;
      if(move) {
        const t=still()?1:clamp((now-move.time)/move.duration,0,1);
        [lng,lat]=move.path.at(ease(t));
        if(t===1) move=null;
      }
      if(zoomMove) {
        const t=still()?1:clamp((now-zoomMove.time)/340,0,1);
        scale=zoomMove.from+(zoomMove.to-zoomMove.from)*ease(t);
        if(t===1) zoomMove=null;
      }
      paint();
      if(move||zoomMove) request();
    }
    function fly(toLng,toLat) {
      const path=flight(lng,lat,toLng,toLat);
      if(still() || path.angle<.0001) {lng=toLng;lat=toLat;move=null;}
      else move={time:performance.now(),duration:420+path.angle*270,path};
      request();
    }
    function zoomTo(to) {
      clearHover();
      to=factor(to);
      if(still()) {scale=to;zoomMove=null;}
      else zoomMove={time:performance.now(),from:scale,to};
      request();
    }
    function focus(code) {
      clearHover();
      selected=byCode.get(code) || null;
      if(selected) fly(selected.lng,selected.phi);
      else request();
    }
    function rotate(deltaDegrees,vertical=0) {
      clearHover();
      move=null;
      lng=wrap(lng+deltaDegrees*rad);
      lat=clamp(lat+vertical*rad,-PI/2,PI/2);
      request();
    }
    function zoom(amount) {
      if(Number.isFinite(amount)&&amount>0) zoomTo((zoomMove?.to??scale)*amount);
    }
    function reset() {
      zoomTo(1);
      if(selected) focus(selected.code); else fly(...start);
    }
    function project([x,y,z]) {
      const w=x*sl+z*cl;
      return [cx+r*(x*cl-z*sl),cy+r*(w*st-y*ct),w*ct+y*st];
    }
    function circle(x,y,radius,color) {
      ctx.beginPath();ctx.arc(x,y,radius,0,tau);ctx.fillStyle=color;ctx.fill();
    }
    function halo(x,y,radius,stops) {
      const g=ctx.createRadialGradient(x,y,0,x,y,radius);
      for(const [pos,color] of stops) g.addColorStop(pos,color);
      circle(x,y,radius,g);
    }

    // Clip rings at the true spherical horizon. Hidden portions of a ring
    // follow the nearer edge of the limb instead of slicing through the ocean.
    function pathRing(path,ring) {
      const n=ring.length;
      let start=0;
      while(start<n && (ring[start]*sl+ring[start+2]*cl)*ct+ring[start+1]*st<0) start+=3;
      if(start===n) return false;
      let x0,y0,z0,exit;
      for(let offset=0;offset<=n;offset+=3) {
        const i=(start+offset)%n, a=ring[i],b=ring[i+1],d=ring[i+2];
        const w=a*sl+d*cl, x=a*cl-d*sl, y=w*st-b*ct, z=w*ct+b*st;
        if(!offset) path.moveTo(cx+r*x,cy+r*y);
        else {
          if((z0<0)!==(z<0)) {
            const t=z0/(z0-z);
            const angle=atan2(y0+(y-y0)*t,x0+(x-x0)*t);
            if(z<0) {
              path.lineTo(cx+r*cos(angle),cy+r*sin(angle));
              exit=angle;
            } else {
              const arc=wrap(angle-exit);
              path.arc(cx,cy,r,exit,exit+arc,arc<0);
            }
          }
          if(z>=0) path.lineTo(cx+r*x,cy+r*y);
        }
        x0=x;y0=y;z0=z;
      }
      path.closePath();
      return true;
    }

    function drawGrid() {
      ctx.beginPath();
      for(const line of grid) {
        let pen=false;
        for(const vertex of line) {
          const [x,y,z]=project(vertex);
          if(z<0) {pen=false;continue;}
          if(pen) ctx.lineTo(x,y); else ctx.moveTo(x,y);
          pen=true;
        }
      }
      ctx.strokeStyle='#7ab9c86b';ctx.lineWidth=.75;ctx.stroke();
    }
    function land() {
      const merged=[],active=[];
      paths=[];markers=[];
      for(const shape of shapes) {
        const path=new Path2D();
        let shown=false;
        for(const ring of shape.rings) if(pathRing(path,ring)) shown=true;
        if(!shown) continue;
        merged.push(path);
        if(shape.item) {
          paths.push({path,item:shape.item});
          if(shape.item===selected) active.push(path);
        }
      }
      ctx.lineJoin='round';ctx.lineCap='round';
      const landColour=ctx.createLinearGradient(cx-r*.6,cy-r,cx+r*.75,cy+r);
      landColour.addColorStop(0,'#64e2ed');landColour.addColorStop(.42,'#07b7ca');landColour.addColorStop(1,'#006484');
      ctx.fillStyle=landColour;for(const path of merged) ctx.fill(path);
      ctx.strokeStyle='#c9f5fc';ctx.lineWidth=clamp(r/305,.6,1.18);
      for(const path of merged) ctx.stroke(path);
      // Some microstates and small islands are below the resolution of the
      // source. Retain an addressable landmark at their real coordinates.
      for(const item of small) {
        const [x,y,z]=project(item.point);
        if(z<=0) continue;
        const size=clamp(r*.004,1.05,2.25);
        markers.push({x,y,item,size});
        if(selected===item) {const p=new Path2D();p.arc(x,y,size*1.85,0,tau);active.push(p);}
        else{circle(x,y,size,'#048eac');ctx.strokeStyle='#e0fbff';ctx.lineWidth=.5;ctx.stroke();}
      }
      const rim=Math.min(r,min(width,height)*.434);
      ctx.drawImage(shader(),cx-rim,cy-rim,2*rim,2*rim);
      if(hovered && hovered!==selected) {
        ctx.fillStyle='#40dce2';ctx.strokeStyle='#fff';ctx.lineWidth=1.4;
        for(const {item,path} of paths)if(item===hovered){ctx.fill(path);ctx.stroke(path);}
        for(const m of markers)if(m.item===hovered)circle(m.x,m.y,4,'#5dd3de');
      }
      if(selected) {
        ctx.fillStyle='#0e203f';for(const path of active) ctx.fill(path);
        ctx.strokeStyle='#f0ffff';ctx.lineWidth=clamp(r/180,1.15,2.35);for(const path of active) ctx.stroke(path);
      }
    }
    function drawPin() {
      if(!selected) {pin(50,50,false);return;}
      const [x,y,z]=project(selected.point);
      const head=y-clamp(min(width,height)*.049,16,30);
      if(hypot(x-cx,y-cy)>min(width,height)*.434 || z<0 || x<0 || x>width || head<0 || y>height) {pin(50,50,false);return;}
      const s=clamp(min(width,height)/530,.76,1.17);
      ctx.save();
      ctx.translate(x,y);ctx.scale(1,.62);
      halo(0,0,17*s,[[0,'#072a4788'],[1,'#072a4700']]);ctx.restore();
      circle(x,y,5.5*s,'#ffffff');circle(x,y,3.5*s,'#15273c');
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,head);
      ctx.lineWidth=4*s;ctx.strokeStyle='#ffffff';ctx.stroke();
      ctx.lineWidth=2.1*s;ctx.strokeStyle='#102140';ctx.stroke();
      halo(x,head,20*s,[[0,'#0e203fba'],[.45,'#0e203f80'],[1,'#0e203f00']]);
      circle(x,head,8*s,'#fff');circle(x,head,6.6*s,'#102140');circle(x,head,3.7*s,'#03edfa');
      pin(x*100/width,head*100/height,true);
    }
    function paint() {
      cx=width*.5;cy=height*.477;r=min(width,height)*.434*scale;
      cl=cos(lng);sl=sin(lng);ct=cos(lat);st=sin(lat);
      const rim=Math.min(r,min(width,height)*.434);
      ctx.clearRect(0,0,width,height);
      ctx.save();
      ctx.translate(cx+rim*.048,cy+rim*1.06);ctx.scale(1,.137);
      halo(0,0,rim*.91,[[0,'#003d6359'],[.32,'#00567c33'],[.74,'#0088aa11'],[1,'#00749f00']]);
      ctx.restore();
      ctx.save();
      const sea=ctx.createRadialGradient(cx-rim*.46,cy-rim*.61,0,cx,cy,rim);
      sea.addColorStop(0,'#ffffff');sea.addColorStop(.67,'#d9f5fb');sea.addColorStop(1,'#a9d9ed');
      circle(cx,cy,rim,sea);ctx.clip();
      drawGrid();land();
      const shade=ctx.createRadialGradient(cx-rim*.22,cy-rim*.26,rim*.36,cx,cy,rim);
      shade.addColorStop(0,'#ffffff00');shade.addColorStop(.65,'#08628b04');shade.addColorStop(.945,'#02285635');shade.addColorStop(1,'#e3fbff3a');
      circle(cx,cy,rim,shade);
      const edge=ctx.createLinearGradient(cx-rim*.5,cy-rim,cx+rim*.5,cy+rim);
      edge.addColorStop(0,'#ffffffee');edge.addColorStop(.46,'#ffffffe6');edge.addColorStop(1,'#11819e77');
      ctx.beginPath();ctx.arc(cx,cy,rim,0,tau);ctx.lineWidth=clamp(rim*.012,2.4,5);ctx.strokeStyle=edge;ctx.stroke();
      ctx.restore();
      drawPin();
    }
    function hit(x,y) {
      if(hypot(x-cx,y-cy)>Math.min(r,min(width,height)*.434)) return;
      if(selected) {
        const [px,py,pz]=project(selected.point);
        if(pz>=0 && hypot(x-px,y-py)<3) return selected;
      }
      // Hit-test the exact same paths that were drawn, in logical pixels.
      ctx.save();ctx.resetTransform();
      let found,nearest=Infinity;
      for(const m of markers) {
        const d=hypot(m.x-x,m.y-y);
        if(d<=m.size+.55 && d<nearest) {nearest=d;found=m.item;}
      }
      if(!found) {
        for(const {path,item} of paths) {
          if(ctx.isPointInPath(path,x,y)) {found=item; break;}
        }
      }
      ctx.restore();
      if(!found) {
        for(const m of markers) {
          const d=hypot(m.x-x,m.y-y);
          if(d<=6 && d<nearest) {nearest=d;found=m.item;}
        }
      }
      return found;
    }
    function pick(x,y) {
      const found=hit(x,y);
      if(found){focus(found.code);select(found.code);}
    }
    function clearHover(){
      if(!hovered)return;
      hovered=null;hover(null);canvas.style.cursor='grab';request();
    }
    const point=e=>({x:e.clientX,y:e.clientY});
    const distance=()=>{const [a,b]=touches.values();return hypot(a.x-b.x,a.y-b.y);};
    const controller=new AbortController(),options={signal:controller.signal};
    const on=(event,fn)=>canvas.addEventListener(event,fn,options);
    canvas.style.touchAction='none';
    canvas.style.cursor='grab';
    if(!canvas.hasAttribute('tabindex')) canvas.tabIndex=0;
    on('pointerleave',clearHover);
    on('blur',clearHover);
    on('pointerdown',e=>{
      clearHover();
      if(e.button!==0 || !r) return;
      touches.set(e.pointerId,point(e));
      canvas.setPointerCapture(e.pointerId);
      if(touches.size===1) pointer={x:e.clientX,y:e.clientY,dragged:false};
      else if(pointer) pointer.dragged=true;
      canvas.style.cursor='grabbing';
    });
    on('pointermove',e=>{
      if(!pointer && e.pointerType==='mouse' && !move && !zoomMove){
        const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
        const item=hit(x,y);
        if(item && item!==selected) {
          if(item!==hovered){hovered=item;canvas.style.cursor='pointer';request();}
          hover(item.code,100*x/width,100*y/height);
        }else clearHover();
        return;
      }
      if(!pointer || !touches.has(e.pointerId)) return;
      const p=touches.get(e.pointerId);
      if(touches.size>=2) {
        const before=distance();touches.set(e.pointerId,point(e));zoomMove=null;
        if(before>10) scale=factor(scale*distance()/before);
        request();return;
      }
      if(!pointer.dragged && hypot(pointer.x-e.clientX,pointer.y-e.clientY)<4) return;
      pointer.dragged=true;move=null;
      lng=wrap(lng-(e.clientX-p.x)/(r*max(.5,cos(lat))));
      lat=clamp(lat+(e.clientY-p.y)/r,-PI/2,PI/2);
      touches.set(e.pointerId,point(e));request();
    });
    function release(e) {
      if(!touches.delete(e.pointerId) || touches.size) return;
      if(e.type==='pointerup' && pointer && !pointer.dragged && hypot(e.clientX-pointer.x,e.clientY-pointer.y)<5) {
        const rect=canvas.getBoundingClientRect();
        pick(e.clientX-rect.left,e.clientY-rect.top);
      }
      pointer=null;canvas.style.cursor='grab';
    }
    on('pointerup',release);on('pointercancel',release);on('lostpointercapture',release);
    on('keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey) return;
      const step=(e.shiftKey?28:10)/scale;
      const commands={
        ArrowLeft:()=>rotate(-step),ArrowRight:()=>rotate(step),
        ArrowUp:()=>rotate(0,step),ArrowDown:()=>rotate(0,-step),
        '+':()=>zoom(1.25),'=':()=>zoom(1.25),'-':()=>zoom(.8),'_':()=>zoom(.8),
        Home:reset,'0':reset,Enter:()=>pick(cx,cy)
      };
      if(Object.hasOwn(commands,e.key)) {e.preventDefault();commands[e.key]();}
    });

    const ro=new ResizeObserver(resize);ro.observe(canvas);
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)request();});
    observer.observe(canvas);
    document.addEventListener('visibilitychange',request,options);
    reduce.addEventListener('change',request,options);
    resize();
    if(!mapPromise) mapPromise=fetch('/marketing/assets/world-countries.json').then(response=>{
      if(!response.ok) throw new Error('Unable to load geography');
      return response.json();
    }).then(decode);
    const ready=mapPromise.then(data=>{
      if(disposed) return;
      shapes=data.map(shape=>({...shape,item:byId.get(shape.id)}));
      const drawn=new Set(shapes.map(s=>s.item));
      small=items.filter(c=>!drawn.has(c));
      request();
    }).catch(error=>{mapPromise=null;console.warn('Atlas unavailable',error);});
    function destroy() {
      disposed=true;cancelAnimationFrame(frame);observer.disconnect();ro.disconnect();controller.abort();
    }
    return {focus,zoom,reset,rotate,ready,destroy};
  };
})();
