import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root=document.querySelector('.fg-hero');
if(root){
 const stage=root.querySelector('.fg-stage'), canvas=stage.querySelector(':scope > .fg-canvas'), panel=root.querySelector('.fg-panel'), nav=root.querySelector('.fg-navslab');
 const paper=root.querySelector('.fg-paper'), defs=root.querySelector('.fg-definitions'), back=root.querySelector('.fg-back');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let renderer,scene,camera,pmrem,group,raycaster,mouse,shards=[],navMesh,hovered=null,raf=0,shattering=false;
 const pointer=new THREE.Vector2(9,9),clock=new THREE.Clock();
 const points=[[[0,0],[.22,0],[.385,.72],[.34,1],[0,1]],[[.22,0],[.515,0],[.48,.62],[.385,.72]],[[.515,0],[.84,0],[.716,.49],[.48,.62]],[[.385,.72],[.48,.62],[.716,.49],[.865,1],[.34,1]],[[.84,0],[1,0],[1,1],[.865,1],[.716,.49]]];
 const mat=new THREE.MeshPhysicalMaterial({color:0x17171b,roughness:.36,metalness:.12,clearcoat:.7,clearcoatRoughness:.12,iridescence:.55,iridescenceIOR:1.3,iridescenceThicknessRange:[250,650],specularIntensity:.7,envMapIntensity:1,transparent:false});
 const navMat=mat.clone();
 function makeShape(poly,w,h,depth){const s=new THREE.Shape();poly.forEach(([x,y],i)=>{const px=(x-.5)*w,py=(.5-y)*h;i?s.lineTo(px,py):s.moveTo(px,py)});s.closePath();return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:2.6,bevelThickness:2.6,curveSegments:5});}
 function init(){
  try{
   renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=THREE.SRGBColorSpace;
   scene=new THREE.Scene();scene.background=null;camera=new THREE.PerspectiveCamera(30,1,.1,10000);camera.position.set(0,0,1400);
   pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.42;
   scene.add(new THREE.AmbientLight(0x9ba4c7,.55));const key=new THREE.DirectionalLight(0xe7edff,2.2);key.position.set(-450,600,700);scene.add(key);
   group=new THREE.Group();scene.add(group);raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
   resize();build();window.addEventListener('resize',resize);window.addEventListener('pointermove',move,{passive:true});window.addEventListener('pointerleave',()=>{pointer.set(9,9);});
   if(!reduced){animate();}else{renderer.render(scene,camera)}
   root.classList.add('fg-ready');
   root.querySelectorAll('[data-fg-scroll]').forEach(a=>a.addEventListener('click',()=>{const id=a.getAttribute('href');if(id&&id.startsWith('#'))document.querySelector(id)?.scrollIntoView({behavior:reduced?'auto':'smooth'})}));
  }catch(e){root.classList.add('fg-static');canvas.hidden=true;const fallback=document.createElement('div');fallback.className='fg-no-webgl';panel.prepend(fallback);}
 }
 function resize(){
  if(!renderer)return;const r=panel.getBoundingClientRect(),nr=nav.getBoundingClientRect();const w=Math.max(320,r.width),h=Math.max(280,r.height);
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.z=(h/2)/Math.tan(THREE.MathUtils.degToRad(15));camera.updateProjectionMatrix();
  if(group){group.scale.setScalar(1);group.position.set(0,0,0)}
  build();
 }
 function build(){
  if(!group)return;while(group.children.length){const o=group.children[0];group.remove(o);o.geometry?.dispose()}
  shards=[];const r=panel.getBoundingClientRect(),sr=stage.getBoundingClientRect(),nr=nav.getBoundingClientRect(),w=r.width,h=r.height,depth=13,scale=w/1730;
  points.forEach((p,i)=>{const g=makeShape(p,w-14*scale,h-14*scale,depth*scale);const m=mat.clone();const mesh=new THREE.Mesh(g,m);mesh.position.z=i*.15;mesh.userData={index:i,baseZ:mesh.position.z,lift:0,rot:0,home:mesh.position.clone(),origin:new THREE.Vector3((p.reduce((a,v)=>a+v[0],0)/p.length-.5)*w,(.5-p.reduce((a,v)=>a+v[1],0)/p.length)*h,0),phase:i*1.3};group.add(mesh);shards.push(mesh)});
  group.position.y=-(nr.height+7*scale)/2;const ng=makeShape([[0,0],[1,0],[1,1],[0,1]],nr.width,nr.height,12*scale);navMesh=new THREE.Mesh(ng,navMat.clone());navMesh.position.set(0,h/2+nr.height/2+7*scale,0);navMesh.userData={index:-1,baseZ:0,lift:0,rot:0,home:navMesh.position.clone(),origin:new THREE.Vector3(0,navMesh.position.y,0)};group.add(navMesh);
 }
 function move(e){const r=stage.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1));}
 function animate(){
  raf=requestAnimationFrame(animate);const t=clock.getElapsedTime();
  raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects([...shards,navMesh].filter(Boolean),false)[0]?.object||null;hovered=hit;
  const targetX=pointer.x*-.096,targetY=pointer.y*.122;
  group.rotation.y+=(targetX-group.rotation.y)*.055;group.rotation.x+=(targetY-group.rotation.x)*.055;
  shards.forEach((s,i)=>{const active=s===hovered&&!shattering;s.userData.lift+=( (active?50:0)-s.userData.lift)*.14;s.userData.rot+=( (active?(pointer.x>0?-.12:.12):0)-s.userData.rot)*.12;s.position.z=s.userData.baseZ+s.userData.lift;s.rotation.y=s.userData.rot+Math.sin(t*.45+s.userData.phase)*.003;s.rotation.x=Math.sin(t*.37+s.userData.phase)*.003;s.material.iridescence=active?1:.55;s.material.envMapIntensity=active?1.9:1;});
  if(navMesh){const a=navMesh===hovered&&!shattering;navMesh.position.z+=( (a?32:0)-navMesh.position.z)*.14;navMesh.material.iridescence=a?.9:.35;}
  renderer.render(scene,camera);
 }
 function flyOut(){
  if(shattering)return;shattering=true;root.classList.add('is-shattering');if(reduced){defs.classList.add('is-open');return}const all=[navMesh,...shards],start=performance.now();
  all.forEach((o,i)=>{const delay=i*38;const from=o.position.clone(),rot=o.rotation.clone(),dir=new THREE.Vector3(o.userData.origin.x*.5+((i%2)?1:-1)*100,-Math.abs(o.userData.origin.y)*.35-120,520+Math.random()*260);const axis=new THREE.Vector3(Math.random(),Math.random(),Math.random()).normalize();const tick=now=>{const p=Math.min(1,Math.max(0,(now-start-delay)/720));const e=p*p*p;o.position.copy(from).addScaledVector(dir,e);o.rotation.set(rot.x+axis.x*2.7*e,rot.y+axis.y*2.7*e,rot.z+axis.z*2.7*e);if(p<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)});
  setTimeout(()=>defs.classList.add('is-open'),280);
 }
 function flyBack(){
  defs.classList.remove('is-open');const all=[navMesh,...shards],start=performance.now();all.forEach((o,i)=>{const from=o.position.clone(),rot=o.rotation.clone(),delay=i*30;const tick=now=>{const p=Math.min(1,Math.max(0,(now-start-delay)/720));const e=1-Math.pow(1-p,3)*(1+2.2*p);o.position.lerpVectors(from,o.userData.home,Math.max(0,Math.min(1,e)));o.rotation.set(rot.x*(1-e),rot.y*(1-e),rot.z*(1-e));if(p<1)requestAnimationFrame(tick)};requestAnimationFrame(tick)});
  setTimeout(()=>{shattering=false;root.classList.remove('is-shattering')},800);
 }
 paper?.addEventListener('click',e=>{e.preventDefault();flyOut()});back?.addEventListener('click',e=>{e.preventDefault();flyBack()});
 init();
}