(function(){
'use strict';
var canvas=document.getElementById('stage'),loading=document.getElementById('loading'),intro=document.getElementById('intro');
if(!window.THREE){loading.textContent='3D IS NOT AVAILABLE ON THIS DEVICE';return;}
var THREE=window.THREE,scene=new THREE.Scene();scene.background=new THREE.Color(0xaaa99e);scene.fog=new THREE.Fog(0xaaa99e,24,58);
var camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,100);camera.position.set(-5,1.65,2.8);camera.rotation.order='YXZ';
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:false,powerPreference:'low-power'});}catch(e){loading.textContent='3D GRAPHICS COULD NOT START';return;}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
scene.add(new THREE.HemisphereLight(0xf4ead9,0x69645a,1.25));
var sun=new THREE.DirectionalLight(0xffe4bd,2.15);sun.position.set(-5,11,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-18;sun.shadow.camera.right=18;sun.shadow.camera.top=16;sun.shadow.camera.bottom=-16;scene.add(sun);
var warm=new THREE.PointLight(0xffc98e,38,15,2);warm.position.set(-7,3,-1);scene.add(warm);
var warm2=new THREE.PointLight(0xffd7aa,30,14,2);warm2.position.set(5,3,-2);scene.add(warm2);
function mat(color,roughness,metalness){return new THREE.MeshStandardMaterial({color:color,roughness:roughness===undefined?.78:roughness,metalness:metalness||0});}
var plaster=mat(0xe7e0d3),darkWall=mat(0x77756a),oak=mat(0x98704c),oakLight=mat(0xc29b70),stone=mat(0xc9c4b8,.34),black=mat(0x282a27,.32),fabric=mat(0xaaa397),green=mat(0x566452),glass=new THREE.MeshStandardMaterial({color:0xa9c2c4,roughness:.12,metalness:.15,transparent:true,opacity:.38});
function box(name,x,y,z,w,h,d,material,opts){var g=new THREE.BoxGeometry(w,h,d),m=new THREE.Mesh(g,material);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;if(opts&&opts.hot){m.userData.hot=opts.hot;hotspots.push(m);}scene.add(m);return m;}
function cyl(name,x,y,z,r1,r2,h,material,segments){var m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments||24),material);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
function group(){var g=new THREE.Group();scene.add(g);return g;}
function grainTexture(base,lines,repeatX,repeatY){
 var c=document.createElement('canvas');c.width=512;c.height=512;var x=c.getContext('2d');
 x.fillStyle=base;x.fillRect(0,0,512,512);
 for(var i=0;i<lines;i++){var y=Math.random()*512;x.strokeStyle=i%3===0?'rgba(55,35,20,.12)':'rgba(255,245,225,.10)';x.lineWidth=Math.random()*2+.35;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(150,y+(Math.random()-0.5)*22,350,y+(Math.random()-0.5)*22,512,y+(Math.random()-0.5)*18);x.stroke();}
 var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX||2,repeatY||2);t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.encoding=THREE.sRGBEncoding;return t;
}
var woodMap=grainTexture('#a77e57',150,3,2),oakMap=grainTexture('#98704c',110,1,1);
oak.map=oakMap;oak.color.set(0xffffff);oakLight.map=woodMap;oakLight.color.set(0xffffff);
var hotspots=[],editable={};
function hot(mesh,id,title,desc,colors){mesh.userData.hot=id;hotspots.push(mesh);editable[id]={title:title,desc:desc,colors:colors,meshes:[mesh]};return mesh;}
function addHotMesh(mesh,id){mesh.userData.hot=id;hotspots.push(mesh);editable[id].meshes.push(mesh);return mesh;}
function room(){
box('floor',0,-.13,-5,30,.25,18,oakLight);box('rear wall',0,2.1,-14,30,4.2,.25,plaster);box('left wall',-15,2.1,-5,.25,4.2,18,plaster);box('right wall',15,2.1,-5,.25,4.2,18,plaster);
box('ceiling',0,4.3,-5,30,.18,18,mat(0xf1ede5));
/* warm oak feature wall panels */for(var i=-13;i<14;i+=.42)box('wall slat',i,2.05,-13.78,.055,3.7,.08,oak);
box('window frame',-10,2.2,-13.72,4.2,2.6,.12,black);box('window glass',-10,2.2,-13.64,3.95,2.38,.04,glass);
box('window mullion',-10,2.2,-13.58,.055,2.4,.08,plaster);box('window mullion',-10,2.2,-13.58,4,.055,.08,plaster);
/* area rugs */box('living rug',-8,.015,-5,7,.035,5.2,mat(0xd9d1c2));box('bed rug',9,.02,-5,5.5,.04,5,mat(0xc8bca9));
/* partitions */box('low partition',0,1.05,-8.8,.16,2.1,8,plaster);box('kitchen return',3.9,1.4,-3.5,.14,2.8,4,plaster);
}
function sofa(){
var id='sofa';editable[id]={title:'Living room sofa',desc:'Preview upholstery colours on this illustrative sofa design.',colors:[['Linen',0xc7bfb0],['Olive',0x68715b],['Charcoal',0x555653],['Clay',0xa36f58]],meshes:[]};
var x=-8,z=-5;
var base=box('sofa base',x,.48,z,4.2,.55,1.65,fabric);addHotMesh(base,id);
var back=box('sofa back',x,.98,z-.68,4.2,1.15,.34,fabric);addHotMesh(back,id);
for(var j=-1;j<=1;j++){var cushion=box('seat cushion',x+j*1.25,.82,z,1.2,.18,1.3,fabric);addHotMesh(cushion,id);}
for(var s of [-1,1])box('sofa arm',x+s*2,.83,z, .34,.72,1.65,oakLight);
box('coffee table top',-8,.63,-1.8,2.6,.16,1.35,stone);for(var s of [-1,1])for(var t of [-1,1])box('coffee table leg',-8+s*1,-.02,-1.8+t*.45,.09,1.2,.09,black);
}
function tv(){
box('tv console',-12,.55,-8.4,3.8,.9,.75,oak);box('console top',-12,1.03,-8.4,4,.12,.85,stone);
box('television',-12,2.25,-13.45,3.3,1.8,.12,black);box('screen',-12,2.25,-13.36,3.08,1.58,.025,mat(0x202c31,.12));
for(var i=0;i<11;i++)box('slat',-14.3+i*.43,2.1,-13.55,.045,3.7,.06,oakLight);
}
function kitchen(){
var id='kitchen';editable[id]={title:'Kitchen cabinetry',desc:'Try different cabinet finishes. The preview updates immediately.',colors:[['Natural oak',0xa77c53],['Walnut',0x65462f],['Ivory',0xe2dbce],['Graphite',0x414440]],meshes:[]};
for(var i=0;i<5;i++){var cab=box('kitchen base cabinet',2.4+i*1.25,.62,-10.5,1.18,1.2,1.25,oak);addHotMesh(cab,id);var upper=box('upper cabinet',2.4+i*1.25,2.65,-12.7,1.18,1.25,.75,oak);addHotMesh(upper,id);}
box('kitchen counter',4.9,1.28,-10.5,6.6,.16,1.45,stone);
box('island base',5.1,.62,-5.2,4.2,1.2,1.45,oak);var islandTop=box('island stone top',5.1,1.28,-5.2,4.45,.16,1.62,stone);hot(islandTop,'kitchen','Kitchen island','Explore the island surface and cabinet finish.',[['Quartz',0xc9c4b8],['Dark stone',0x484b49],['Warm marble',0xd6cbb9]]);
for(var i=0;i<3;i++){cyl('pendant cord',3.8+i*1.3,3.2,-5.2,.025,.025,.8,black);cyl('pendant shade',3.8+i*1.3,2.75,-5.2,.22,.34,.3,oakLight);}
}
function bedroom(){
var id='bed';editable[id]={title:'Bedroom headboard & bed',desc:'Preview fabric and wood tones for this bedroom concept.',colors:[['Sand',0xc9bca9],['Sage',0x737e69],['Deep taupe',0x74675d],['Ivory',0xe7e0d3]],meshes:[]};
var bed=box('bed base',9,.35,-5,4.3,.55,3.1,oak);addHotMesh(bed,id);
var head=box('upholstered headboard',9,1.2,-6.65,4.4,1.8,.25,fabric);addHotMesh(head,id);
var mattress=box('mattress',9,.76,-5,4.05,.42,2.9,mat(0xf0ece4));addHotMesh(mattress,id);
for(var i=-1;i<=1;i+=2){var pillow=box('pillow',9+i*.8,1.05,-5.9,1.2,.25,.65,mat(0xf6f1e8));}
var wardrobe=box('wardrobe',13,1.6,-9.5,2.2,3.2,1.3,oak);hot(wardrobe,'wardrobe','Custom wardrobe','Change the wardrobe finish live.',[['Oak',0xa77c53],['Walnut',0x65462f],['Ivory',0xe2dbce],['Graphite',0x414440]]);
}
function decor(){
/* plants */for(var p of [[-13,0,-3],[1,0,-2],[13,0,-2]]){cyl('planter',p[0],.35,p[2],.42,.48,.7,mat(0x514b40));for(var i=0;i<6;i++){var leaf=new THREE.Mesh(new THREE.ConeGeometry(.16,1.25,7),green);leaf.position.set(p[0]+Math.sin(i)*.28,1.05,p[2]+Math.cos(i)*.28);leaf.rotation.z=Math.sin(i)*.35;leaf.castShadow=true;scene.add(leaf);}}
/* ceiling beams */for(var i=-13;i<=13;i+=4)box('ceiling beam',i,4.1,-5,.12,.15,17,oak);
/* dining */box('dining table',1,.85,-1.2,2.7,.15,1.2,oak);for(var i=-1;i<=1;i+=2)for(var j=-1;j<=1;j+=2)box('dining leg',1+i*1,-.05,-1.2+j*.4,.1,1.7,.1,black);
}
room();sofa();tv();kitchen();bedroom();decor();
var ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),yaw=0,pitch=0,drag=null,keys={},targetRoom='living',cameraTween=null;
var spots={living:new THREE.Vector3(-6,1.65,2.8),kitchen:new THREE.Vector3(4,1.65,1.6),bedroom:new THREE.Vector3(10,1.65,1.8)};
function lookAtPoint(v){var dx=v.x-camera.position.x,dz=v.z-camera.position.z;yaw=Math.atan2(-dx,-dz);pitch=Math.atan2(v.y-camera.position.y,Math.sqrt(dx*dx+dz*dz));}
function goRoom(id){targetRoom=id;var point=new THREE.Vector3(id==='living'?-8:id==='kitchen'?5:9,1.5,-5);var dx=point.x-camera.position.x,dz=point.z-camera.position.z;var nextYaw=Math.atan2(-dx,-dz),nextPitch=Math.atan2(point.y-camera.position.y,Math.sqrt(dx*dx+dz*dz));var delta=nextYaw-yaw;while(delta>Math.PI)delta-=Math.PI*2;while(delta< -Math.PI)delta+=Math.PI*2;cameraTween={from:camera.position.clone(),to:spots[id].clone(),fromYaw:yaw,toYaw:yaw+delta,fromPitch:pitch,toPitch:nextPitch,start:performance.now(),duration:1250};document.querySelectorAll('[data-room]').forEach(function(b){b.classList.toggle('active',b.dataset.room===id);});closePanel();toast('Entering '+id+' space');}
function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(function(){el.classList.remove('show');},1700);}
function openPanel(id){var d=editable[id];if(!d)return;document.getElementById('panelTitle').textContent=d.title;document.getElementById('panelText').textContent=d.desc;var box=document.getElementById('swatches');box.innerHTML='';d.colors.forEach(function(c,i){var b=document.createElement('button');b.className='swatch';b.title=c[0];b.setAttribute('aria-label',c[0]);b.setAttribute('aria-pressed',i===0?'true':'false');b.style.background='#'+c[1].toString(16).padStart(6,'0');b.onclick=function(){d.meshes.forEach(function(m){m.material.color.setHex(c[1]);});box.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed','false');});b.setAttribute('aria-pressed','true');toast(c[0]+' finish applied');};box.appendChild(b);});document.getElementById('quoteLink').href='https://wa.me/919324355955?text='+encodeURIComponent('Hello G S ENTERPRISES, I would like a quotation for '+d.title+'.');document.getElementById('panel').classList.add('open');}
function closePanel(){document.getElementById('panel').classList.remove('open');}
document.getElementById('closePanel').onclick=closePanel;
document.querySelectorAll('[data-room]').forEach(function(b){b.onclick=function(){goRoom(b.dataset.room);};});
document.getElementById('resetView').onclick=function(){goRoom('living');};
document.getElementById('enter').onclick=function(){intro.classList.add('hidden');toast('Welcome — explore the showroom');};
var touch=matchMedia('(pointer:coarse)').matches;
canvas.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse'&&e.button!==0)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',function(e){if(!drag||drag.id!==e.pointerId)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;yaw-=dx*.004;pitch=Math.max(-.65,Math.min(.65,pitch-dy*.003));drag.x=e.clientX;drag.y=e.clientY;});
canvas.addEventListener('pointerup',function(e){if(!drag||drag.id!==e.pointerId)return;var moved=drag.moved;drag=null;if(moved)return;var r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);var hits=ray.intersectObjects(hotspots,false);if(hits.length){openPanel(hits[0].object.userData.hot);}});
canvas.addEventListener('pointercancel',function(){drag=null;});
window.addEventListener('keydown',function(e){keys[e.key.toLowerCase()]=true;});window.addEventListener('keyup',function(e){keys[e.key.toLowerCase()]=false;});
var moveButtons=['forward','back','left','right'];moveButtons.forEach(function(id){var b=document.getElementById(id);b.addEventListener('pointerdown',function(e){e.preventDefault();keys[id]=true;b.setPointerCapture(e.pointerId);});['pointerup','pointercancel','lostpointercapture'].forEach(function(ev){b.addEventListener(ev,function(){keys[id]=false;});});});
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));}addEventListener('resize',resize);
var clock=new THREE.Clock(),ready=false;
function frame(){requestAnimationFrame(frame);var dt=Math.min(clock.getDelta(),.04);
if(cameraTween){var t=Math.min(1,(performance.now()-cameraTween.start)/cameraTween.duration),s=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,s);yaw=cameraTween.fromYaw+(cameraTween.toYaw-cameraTween.fromYaw)*s;pitch=cameraTween.fromPitch+(cameraTween.toPitch-cameraTween.fromPitch)*s;if(t>=1)cameraTween=null;}
else if(!document.getElementById('panel').classList.contains('open')&&intro.classList.contains('hidden')){var forward=(keys.w||keys.arrowup||keys.forward?1:0)-(keys.s||keys.arrowdown||keys.back?1:0),side=(keys.d||keys.arrowright||keys.right?1:0)-(keys.a||keys.arrowleft||keys.left?1:0);var speed=dt*2.4,dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed;camera.position.x=THREE.MathUtils.clamp(camera.position.x+dx,-13.8,13.8);camera.position.z=THREE.MathUtils.clamp(camera.position.z+dz,-12.8,4.8);}
camera.rotation.set(pitch,yaw,0,'YXZ');renderer.render(scene,camera);}
loading.classList.add('done');setTimeout(function(){loading.remove();},600);frame();
})();