/* G S ENTERPRISES — scroll-scrubbed interior journey */
(()=>{
 const root=document.getElementById('gs-ride'); if(!root)return;
 const stage=root.querySelector('.gsr-stage'), layers=[...root.querySelectorAll('.gsr-layer')];
 const copy=root.querySelector('.gsr-copy'), finale=root.querySelector('.gsr-finale');
 const counter=root.querySelector('#gsr-counter'), caption=root.querySelector('#gsr-caption');
 const rail=root.querySelector('.gsr-rail'), timeline=root.querySelector('.gsr-timeline');
 const scrub=root.querySelector('.gsr-scrub'), now=root.querySelector('#gsr-now');
 const tags=[...root.querySelectorAll('.gsr-tag')], dashes=[...root.querySelectorAll('.gsr-dashes i')];
 const trace=root.querySelector('.gsr-trace'), reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scenes=[
  {a:0,b:1.55,label:'CRAFTED FIRST IMPRESSIONS',floor:'01',tag:'CUSTOM INTERIORS'},
  {a:1.25,b:2.75,label:'A WARM WELCOME',floor:'02',tag:'ENTRANCE & DETAIL'},
  {a:2.45,b:4.05,label:'LIVING, REIMAGINED',floor:'03',tag:'LIVING SPACES'},
  {a:3.8,b:5.55,label:'MADE TO FIT YOUR LIFE',floor:'04',tag:'CUSTOM CARPENTRY'},
  {a:5.25,b:7.1,label:'PRECISION IN EVERY CORNER',floor:'05',tag:'MODULAR KITCHENS'},
  {a:6.85,b:8.75,label:'A PLACE TO UNWIND',floor:'06',tag:'BEDROOMS & STORAGE'},
  {a:8.5,b:10,label:'CRAFTED TO FEEL LIKE HOME',floor:'07',tag:'G S ENTERPRISES'}
 ];
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
 let target=0,current=0,raf=0,active=false,lastY=-1;
 function getProgress(){const r=root.getBoundingClientRect(),span=root.offsetHeight-innerHeight;return clamp(-r.top/Math.max(1,span))*10;}
 function render(t){
  layers.forEach((el,i)=>{
   const s=scenes[i], fade=.18, opacity=clamp((t-(s.a-fade))/fade)*clamp(((s.b+fade)-t)/fade);
   const p=clamp((t-s.a)/(s.b-s.a)); const zoom=1.035+ease(p)*.105;
   const driftX=(i%2?1:-1)*p*1.3, driftY=(p-.5)*-1.4;
   el.style.opacity=opacity.toFixed(3);el.style.visibility=opacity>.002?'visible':'hidden';
   el.style.transform='translate('+driftX+'%, '+driftY+'%) scale('+zoom+')';
  });
  const index=scenes.findIndex((s,i)=>t>=s.a&&t<s.b);
  const scene=scenes[Math.max(0,index<0?6:index)];
  const heroFade=clamp((t-1.1)/.5);
  copy.style.opacity=(1-heroFade).toFixed(3);
  copy.style.filter='blur('+(heroFade*8)+'px)';
  copy.style.transform='translateY('+(-heroFade*28)+'px)';
  copy.style.pointerEvents=heroFade>.5?'none':'auto';
  counter.textContent=scene.floor+' / 07';
  caption.textContent=scene.label;
  rail.style.setProperty('--rail-p',(t/10*100)+'%');
  dashes.forEach((d,i)=>d.classList.toggle('on',i===Math.min(4,Math.floor(t/2))));
  tags.forEach(tag=>tag.classList.toggle('show',t>=+tag.dataset.in&&t<+tag.dataset.out));
  const f=clamp((t-5.2)/3.7);
  timeline.classList.toggle('show',t>=5.2&&t<9.35);
  scrub.style.left=(f*100)+'%';
  const mins=16*60+Math.round(f*270),hh=String(Math.floor(mins/60)).padStart(2,'0'),mm=String(mins%60).padStart(2,'0');
  now.textContent=hh+':'+mm+' · '+(t<7?'GOLDEN HOUR':t<8.4?'WARM LIGHT':'EVENING');
  finale.classList.toggle('on',t>=9.25);
  const tr=clamp((t-9.45)/.55);
  trace.style.height=(tr*62)+'vh';trace.style.opacity=clamp(tr*3);
  root.classList.toggle('at-end',t>=9.25);
 }
 function tick(){
  raf=0;target=getProgress();
  if(reduce)current=target;else{current+=(target-current)*.085;if(Math.abs(target-current)<.0005)current=target;}
  render(current);
  if(Math.abs(target-current)>.0005)raf=requestAnimationFrame(tick);
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(tick);}
 const io=new IntersectionObserver(entries=>{
  active=entries[0].isIntersecting;
  document.body.classList.toggle('gsr-active',active);
  if(active)schedule();
 },{threshold:0});
 io.observe(root);
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
 root.querySelectorAll('[data-gsr-scroll]').forEach(a=>a.addEventListener('click',e=>{
  const href=a.getAttribute('href');if(href&&href.startsWith('#')){const el=document.querySelector(href);if(el){e.preventDefault();el.scrollIntoView({behavior:reduce?'auto':'smooth'});}}
 }));
 const first=layers[0]?.querySelector('img');
 const ready=()=>{root.classList.add('ready');root.querySelectorAll('.gsr-top,.gsr-copy,.gsr-rail,.gsr-floor').forEach((el,i)=>{if(!reduce)el.animate([{opacity:0,transform:'translateY(18px)',filter:'blur(7px)'},{opacity:1,transform:'none',filter:'none'}],{duration:850,delay:i*100,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});});};
 if(first?.complete)ready();else if(first){first.addEventListener('load',ready,{once:true});first.addEventListener('error',ready,{once:true});}
 setTimeout(ready,2500);render(0);
})();
