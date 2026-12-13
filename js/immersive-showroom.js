(function(){
'use strict';
var canvas=document.getElementById('stage'),loading=document.getElementById('loading'),detail=document.getElementById('loadingDetail'),intro=document.getElementById('intro'),status=document.getElementById('assetStatus');
if(!window.THREE||!window.THREE.GLTFLoader){loading.textContent='3D ENGINE COULD NOT LOAD. Please refresh when the connection is available.';return;}
var THREE=window.THREE,scene=new THREE.Scene();scene.background=new THREE.Color(0xc9c5bc);scene.fog=new THREE.Fog(0xc9c5bc,28,58);
var camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.08,90);camera.position.set(-4.6,1.62,2.4);camera.rotation.order='YXZ';
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:devicePixelRatio<1.5,powerPreference:'low-power'});}catch(e){loading.textContent='3D GRAPHICS COULD NOT START ON THIS DEVICE';return;}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
if(renderer.physicallyCorrectLights!==undefined)renderer.physicallyCorrectLights=true;
scene.add(new THREE.HemisphereLight(0xf7f1e7,0x77736c,.95));
var sun=new THREE.DirectionalLight(0xffedcf,2.05);sun.position.set(-7,11,5);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-16;sun.shadow.camera.right=16;sun.shadow.camera.top=14;sun.shadow.camera.bottom=-20;sun.shadow.bias=-.00025;scene.add(sun);
var fill=new THREE.DirectionalLight(0xd9e5f0,.55);fill.position.set(7,5,-12);scene.add(fill);
function material(color,roughness,metalness){return new THREE.MeshStandardMaterial({color:color,roughness:roughness===undefined?.8:roughness,metalness:metalness||0});}
function textureCanvas(kind){
 var c=document.createElement('canvas');c.width=1024;c.height=1024;var x=c.getContext('2d');
 if(kind==='wood'){
  x.fillStyle='#a88968';x.fillRect(0,0,1024,1024);
  for(var p=0;p<13;p++){var yy=p*80;x.fillStyle=p%2?'#9e7b59':'#b3916e';x.fillRect(0,yy,1024,76);for(var n=0;n<90;n++){var y=yy+Math.random()*74;x.strokeStyle=Math.random()>.5?'rgba(60,39,23,.12)':'rgba(245,224,194,.13)';x.lineWidth=Math.random()*2+.3;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(260,y+(Math.random()-.5)*14,650,y+(Math.random()-.5)*18,1024,y+(Math.random()-.5)*12);x.stroke();}}
  for(var k=0;k<16000;k++){x.fillStyle='rgba(40,28,20,'+(Math.random()*.07)+')';x.fillRect(Math.random()*1024,Math.random()*1024,1,1);}
 }else{
  x.fillStyle='#d9d4ca';x.fillRect(0,0,1024,1024);
  for(var i=0;i<26000;i++){var v=Math.random()*.13;x.fillStyle='rgba(70,65,58,'+v+')';x.fillRect(Math.random()*1024,Math.random()*1024,1+Math.random()*2,1+Math.random()*2);}
  for(var j=0;j<28;j++){x.strokeStyle='rgba(255,255,255,.08)';x.lineWidth=2;x.beginPath();x.moveTo(Math.random()*1024,Math.random()*1024);x.lineTo(Math.random()*1024,Math.random()*1024);x.stroke();}
 }
 var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());t.encoding=THREE.sRGBEncoding;return t;
}
var woodTex=textureCanvas('wood'),plasterTex=textureCanvas('plaster');
var floorMat=material(0xffffff,.83);floorMat.map=woodTex;floorMat.map.repeat.set(5,8);floorMat.needsUpdate=true;
var wallMat=material(0xffffff,.95);wallMat.map=plasterTex;wallMat.map.repeat.set(2,2);wallMat.needsUpdate=true;
var ceilingMat=material(0xeeeae2,.92),trimMat=material(0xeee8dd,.68),darkMat=material(0x262a29,.28,.35),stoneMat=material(0xd0cbc1,.3);
function box(name,x,y,z,w,h,d,mat,shadow){
 var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.name=name;m.position.set(x,y,z);m.receiveShadow=true;m.castShadow=shadow!==false;scene.add(m);return m;
}
function plane(name,x,y,z,w,h,mat,rotX){
 var m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);m.name=name;m.position.set(x,y,z);if(rotX!==undefined)m.rotation.x=rotX;scene.add(m);return m;
}
function areaLight(x,y,z,color,intensity,distance){var l=new THREE.PointLight(color,intensity,distance,2);l.position.set(x,y,z);scene.add(l);return l;}
function buildRoom(){
 box('continuous oak floor',0,-.12,-6.2,16,.24,23,floorMat,false);
 box('back wall',0,1.65,-17.6,16,3.3,.22,wallMat,false);
 box('front wall left',-7.9,1.65,5.1,.22,3.3,.22,wallMat,false);
 box('front wall right',7.9,1.65,5.1,.22,3.3,.22,wallMat,false);
 box('left exterior wall',-7.9,1.65,-6.2,.22,3.3,23,wallMat,false);
 box('right exterior wall',7.9,1.65,-6.2,.22,3.3,23,wallMat,false);
 /* The central divider has a generous opening to keep the apartment genuinely walkable. */
 box('living kitchen divider north',.15,1.65,-13.2,.18,3.3,8.8,wallMat,false);
 box('living kitchen divider south',.15,1.65,2.7,.18,3.3,4.8,wallMat,false);
 box('bedroom divider left',.15,1.65,-8.1,3.6,3.3,.18,wallMat,false);
 box('bedroom divider right',6.2,1.65,-8.1,3.4,3.3,.18,wallMat,false);
 /* Wide interior openings, window glazing and architectural trim. */
 box('living window surround',-7.77,2.05,-3.1,.08,2.25,3.4,trimMat,false);
 var windowMat=new THREE.MeshPhysicalMaterial({color:0xc8d7dc,roughness:.08,metalness:.08,transparent:true,opacity:.22,side:THREE.DoubleSide});
 box('living window glass',-7.7,2.05,-3.1,.035,2.05,3.15,windowMat,false);
 box('window vertical mullion',-7.65,2.05,-3.1,.06,2.1,.055,darkMat,false);
 box('window horizontal mullion',-7.65,2.05,-3.1,.06,.055,3.2,darkMat,false);
 box('kitchen window frame',7.77,2.1,-3.0,.08,2.25,3.5,trimMat,false);
 box('kitchen window glass',7.7,2.1,-3.0,.035,2.05,3.25,windowMat,false);
 box('bedroom window frame',4.3,2.15,-17.45,3.6,2.25,.08,trimMat,false);
 box('bedroom window glass',4.3,2.15,-17.39,3.35,2.05,.035,windowMat,false);
 /* Ceiling is intentionally open in the walkthrough view, with a soft cove edge. */
 box('living ceiling edge',-4,3.18,-6.2,7.5,.08,10.5,ceilingMat,false);
 box('kitchen ceiling edge',4,3.18,-3.2,7.5,.08,4.8,ceilingMat,false);
 box('bedroom ceiling edge',4,3.18,-12.8,7.5,.08,9.4,ceilingMat,false);
 box('living rug',-4.2,.012,-3.5,5.7,.025,4.4,material(0xb9b1a5,.98),false);
 box('bedroom rug',4.3,.014,-12.6,4.8,.025,5.1,material(0xc6b9a7,.98),false);
 /* Wall baseboards and a restrained oak feature panel behind the television. */
 box('living skirting',-4, .09,-7.42,7.6,.18,.08,trimMat,false);
 for(var i=0;i<13;i++)box('TV feature slat',-7.1+i*.48,1.6,-7.43,.035,2.95,.055,material(0x9b7958,.86),false);
 /* recessed ceiling downlights */
 for(var q=0;q<3;q++){areaLight(-6+q*2,2.95,-1.2,0xffe5c4,2.2,7);areaLight(2.5+q*1.8,2.95,-2.5,0xffe8ce,2.1,7);areaLight(2.5+q*1.8,2.95,-11.7,0xffe5ca,2.0,7);}
}
buildRoom();
var loader=new THREE.GLTFLoader(),pickables=[],loadedCount=0,failedCount=0,totalAssets=8;
var assetSpecs=[
 {id:'sofa',title:'Beige three-seat sofa',desc:'A detailed upholstered three-seat sofa with fabric cushions and timber legs.',url:'https://cdn.mint.gg/owned-artifacts/d1d3217efc8735f9a2af1183b753145da02687d98370f3b348793dca1dc645bc',pos:[-4.3,0,-3.25],scale:1.45,rot:0},
 {id:'coffee',title:'Marble coffee table',desc:'A round marble-top coffee table with a dark metal base.',url:'https://mint.gg/examples/library-imports/round-marble-coffee-table.glb',pos:[-4.3,0,-5.0],scale:1.0,rot:0},
 {id:'tvunit',title:'TV media console',desc:'A low media console with wood finish, sliding doors and an open equipment shelf.',url:'https://cdn.mint.gg/owned-artifacts/04ed946850f026b85875e0471f30c01166f50aba193f84d3711348cf0841391a',pos:[-4.3,0,-7.05],scale:1.32,rot:0},
 {id:'kitchen',title:'Modular kitchen cabinet',desc:'A realistic cabinet module with shaker-style doors, drawer, metal handles and a stone counter. Several modules form the kitchen run.',url:'https://cdn.mint.gg/owned-artifacts/4fee1d8ad316fe68c8e2884a360590f4884278db11189fd7e29e669b66a50543',pos:[2.1,0,-6.75],scale:.72,rot:0},
 {id:'bed',title:'Double bed with upholstered headboard',desc:'A double bed with a timber platform, padded channel headboard, pillows and bedding.',url:'https://cdn.mint.gg/owned-artifacts/730c40081716b12f9a7766a5b7a90cb800f14b50db41fa583c8942bf9f780e98',pos:[4.0,0,-12.1],scale:1.28,rot:0},
 {id:'wardrobe',title:'Sliding-door wardrobe',desc:'A full-height wardrobe with wood grain, a contrasting panel and metal sliding tracks.',url:'https://cdn.mint.gg/owned-artifacts/1f22d971cf9c5bb55b55305665bbcd458d3ebb16399f93c171425a04c0e2db40',pos:[7.0,0,-14.65],scale:.95,rot:0}
 ,{id:'fridge',title:'Stainless-steel double-door refrigerator',desc:'A detailed French-door refrigerator with brushed steel surfaces and a lower freezer drawer.',url:'https://cdn.mint.gg/owned-artifacts/c4de297d8a1675e1ee0ab9d60712b210121e339e2a685880aec1f24ad54df822',pos:[6.95,0,-6.65],scale:1,rot:0}
 ,{id:'stove',title:'Freestanding kitchen gas range',desc:'A full-size freestanding cooker with cast-iron burner grates, controls and an oven door.',url:'https://cdn.mint.gg/owned-artifacts/2e9d77c6003817d6484fc637cd76914b0d6722f406f8295f8a94d8a862715a81',pos:[5.82,0,-6.65],scale:.72,rot:0}
];
function finishLoad(){
 loadedCount++;detail.textContent='Loaded '+loadedCount+' of '+totalAssets+' detailed furniture models';status.textContent='REAL 3D MODELS · '+loadedCount+'/'+totalAssets+' LOADED';
 if(loadedCount+failedCount>=totalAssets){loading.classList.add('done');setTimeout(function(){loading.remove();},650);if(failedCount)toast(failedCount+' model(s) could not load — check connection');}
}
function loadAsset(spec){
 var settled=false,timeout=setTimeout(function(){if(settled)return;settled=true;failedCount++;finishLoad();},30000);
 loader.load(spec.url,function(gltf){
  if(settled)return;settled=true;clearTimeout(timeout);
  var root=gltf.scene;root.scale.setScalar(spec.scale);root.rotation.y=spec.rot;root.position.set(spec.pos[0],spec.pos[1],spec.pos[2]);
  root.updateMatrixWorld(true);var bounds=new THREE.Box3().setFromObject(root);root.position.y-=bounds.min.y;root.userData.asset=spec;root.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.userData.assetRoot=root; if(o.material){o.material.side=THREE.FrontSide;o.material.needsUpdate=true;}}});
  scene.add(root);pickables.push(root);
  if(spec.id==='kitchen'){
   /* Reuse the same real cabinet model to build a coherent run and a compact island. */
   var second=root.clone(true);second.position.set(3.45,0,-6.75);second.position.y-=new THREE.Box3().setFromObject(second).min.y;second.userData.asset=spec;scene.add(second);pickables.push(second);
   var third=root.clone(true);third.position.set(4.8,0,-6.75);third.position.y-=new THREE.Box3().setFromObject(third).min.y;third.userData.asset=spec;scene.add(third);pickables.push(third);
   var island=root.clone(true);island.position.set(4.15,0,-2.4);island.rotation.y=Math.PI;island.scale.setScalar(.52);island.position.y-=new THREE.Box3().setFromObject(island).min.y;island.userData.asset=spec;scene.add(island);pickables.push(island);
  }
  finishLoad();
 },undefined,function(){if(settled)return;settled=true;clearTimeout(timeout);failedCount++;finishLoad();});
}
assetSpecs.forEach(loadAsset);
/* Thin architectural TV screen, mounted above the actual media console. */
var tvFrame=box('TV frame',-4.3,1.92,-7.36,2.75,1.58,.08,darkMat,false);
var tvScreenMat=new THREE.MeshStandardMaterial({color:0x172128,roughness:.16,metalness:.16,emissive:0x071015,emissiveIntensity:.2});
box('TV glass screen',-4.3,1.92,-7.30,2.61,1.44,.018,tvScreenMat,false);
/* Dining zone: real room scale, restrained table and chairs are architectural placeholders, not cartoon furniture. */
var tableMat=material(0x8b6b4d,.46),metal=material(0x282a28,.36,.5);
box('dining table top',2.25,.78,-1.4,2.1,.09,1.05,tableMat);
for(var a of [-.85,.85])for(var b of [-.39,.39])box('dining table leg',2.25+a,.37,-1.4+b,.055,.74,.055,metal);
/* Kitchen stone worktop and tap detail are kept simple and proportionate. */
box('kitchen island stone top',4.05,1.02,-2.4,2.35,.10,1.2,stoneMat);
var sink=box('kitchen sink inset',4.55,1.075,-2.4,.62,.035,.42,material(0x6d7777,.2,.5),false);
var tap=areaLight(4.55,1.45,-2.05,0xffffff,.35,1.2);
var hotspots=pickables;
var yaw=0,pitch=0,drag=null,keys={},cameraTween=null;
var roomSpots={living:new THREE.Vector3(-4.6,1.62,2.4),kitchen:new THREE.Vector3(4.3,1.62,1.6),bedroom:new THREE.Vector3(3.9,1.62,-9.1)};
function closePanel(){document.getElementById('panel').classList.remove('open');}
function toast(t){var el=document.getElementById('toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(function(){el.classList.remove('show');},1800);}
function openPanel(spec){if(!spec)return;document.getElementById('panelTitle').textContent=spec.title;document.getElementById('panelText').textContent=spec.desc;document.getElementById('quoteLink').href='https://wa.me/919324355955?text='+encodeURIComponent('Hello G S ENTERPRISES, I would like a quotation for '+spec.title+'.');document.getElementById('panel').classList.add('open');}
document.getElementById('closePanel').onclick=closePanel;
function goRoom(id){var to=roomSpots[id];if(!to)return;closePanel();var look=new THREE.Vector3(id==='living'?-4.3:id==='kitchen'?3.7:4.1,1.25,id==='living'?-3:id==='kitchen'?-3.5:-12);var dx=look.x-camera.position.x,dz=look.z-camera.position.z;var nextYaw=Math.atan2(-dx,-dz),nextPitch=Math.atan2(look.y-camera.position.y,Math.sqrt(dx*dx+dz*dz)),delta=nextYaw-yaw;while(delta>Math.PI)delta-=Math.PI*2;while(delta< -Math.PI)delta+=Math.PI*2;cameraTween={from:camera.position.clone(),to:to.clone(),fromYaw:yaw,toYaw:yaw+delta,fromPitch:pitch,toPitch:nextPitch,start:performance.now(),duration:1150};document.querySelectorAll('[data-room]').forEach(function(b){b.classList.toggle('active',b.dataset.room===id);});toast('Entering '+id+' room');}
document.querySelectorAll('[data-room]').forEach(function(b){b.onclick=function(){goRoom(b.dataset.room);};});
document.getElementById('resetView').onclick=function(){goRoom('living');};
document.getElementById('enter').onclick=function(){intro.classList.add('hidden');toast('Welcome — walk through the home');};
var ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
canvas.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse'&&e.button!==0)return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',function(e){if(!drag||drag.id!==e.pointerId)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true;yaw-=dx*.0037;pitch=Math.max(-.72,Math.min(.72,pitch-dy*.003));drag.x=e.clientX;drag.y=e.clientY;});
canvas.addEventListener('pointerup',function(e){if(!drag||drag.id!==e.pointerId)return;var moved=drag.moved;drag=null;if(moved)return;var r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);var hits=ray.intersectObjects(hotspots,true);if(hits.length){var o=hits[0].object;while(o&&!o.userData.asset)o=o.parent;if(o&&o.userData.asset)openPanel(o.userData.asset);}});
canvas.addEventListener('pointercancel',function(){drag=null;});
window.addEventListener('keydown',function(e){keys[e.key.toLowerCase()]=true;});window.addEventListener('keyup',function(e){keys[e.key.toLowerCase()]=false;});
['forward','back','left','right'].forEach(function(id){var b=document.getElementById(id);b.addEventListener('pointerdown',function(e){e.preventDefault();keys[id]=true;b.setPointerCapture(e.pointerId);});['pointerup','pointercancel','lostpointercapture'].forEach(function(ev){b.addEventListener(ev,function(){keys[id]=false;});});});
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.35));}addEventListener('resize',resize);
var clock=new THREE.Clock();
function frame(){requestAnimationFrame(frame);var dt=Math.min(clock.getDelta(),.04);
 if(cameraTween){var t=Math.min(1,(performance.now()-cameraTween.start)/cameraTween.duration),s=t*t*(3-2*t);camera.position.lerpVectors(cameraTween.from,cameraTween.to,s);yaw=cameraTween.fromYaw+(cameraTween.toYaw-cameraTween.fromYaw)*s;pitch=cameraTween.fromPitch+(cameraTween.toPitch-cameraTween.fromPitch)*s;if(t>=1)cameraTween=null;}
 else if(!document.getElementById('panel').classList.contains('open')&&intro.classList.contains('hidden')){
  var f=(keys.w||keys.arrowup||keys.forward?1:0)-(keys.s||keys.arrowdown||keys.back?1:0),side=(keys.d||keys.arrowright||keys.right?1:0)-(keys.a||keys.arrowleft||keys.left?1:0),speed=dt*2.1;
  var nx=camera.position.x+(-Math.sin(yaw)*f+Math.cos(yaw)*side)*speed,nz=camera.position.z+(-Math.cos(yaw)*f-Math.sin(yaw)*side)*speed;
  camera.position.x=THREE.MathUtils.clamp(nx,-7.25,7.25);camera.position.z=THREE.MathUtils.clamp(nz,-16.9,4.5);
 }
 camera.rotation.set(pitch,yaw,0,'YXZ');renderer.render(scene,camera);
}
frame();
setTimeout(function(){if(!loading.classList.contains('done')&&loadedCount+failedCount<totalAssets){detail.textContent='Some large models are still downloading. You can wait here or refresh if the connection is interrupted.';}},12000);
})();