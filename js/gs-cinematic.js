/* Scroll-driven original cinematic chapters. Manual controls work without animation. */
(function(){
  'use strict';
  var root=document.getElementById('gs-cinematic');if(!root)return;
  var track=root.querySelector('.gs-cin-track'),stage=root.querySelector('.gs-cin-stage'),images=[].slice.call(root.querySelectorAll('.gs-cin-image')),buttons=[].slice.call(root.querySelectorAll('[data-cin-index]'));
  var chapters=[
    {label:'01 / LIVING',title:'A home with warmth.',copy:'Custom seating, media walls and carefully layered wooden finishes.',link:'#interiors',cta:'Explore interiors'},
    {label:'02 / CRAFT',title:'Every detail, your way.',copy:'Choose proportions, wood, finishes and hardware in our interactive furniture studio.',link:'#configurator',cta:'Design in 3D'},
    {label:'03 / EXPERIENCE',title:'Step inside the design.',copy:'Enter ten furnished rooms, open named doors and discover each piece of furniture in three dimensions.',link:'tour.html?v=20261223-cinematic-v5',cta:'Enter the showroom'}
  ],active=-1,queued=false,reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function show(i){if(i===active)return;active=i;var c=chapters[i];images.forEach(function(im,n){im.classList.toggle('is-active',n===i)});buttons.forEach(function(b,n){b.setAttribute('aria-pressed',String(n===i))});root.querySelector('.gs-cin-kicker-live').textContent=c.label;root.querySelector('.gs-cin-title').textContent=c.title;root.querySelector('.gs-cin-description').textContent=c.copy;var a=root.querySelector('.gs-cin-cta');a.href=c.link;a.textContent=c.cta;root.querySelector('.gs-cin-count').textContent='0'+(i+1)+' / 03';root.querySelector('.gs-cin-progress i').style.width=((i+1)/3*100)+'%';}
  function update(){queued=false;if(reduce.matches)return;var rect=track.getBoundingClientRect(),travel=Math.max(1,track.offsetHeight-stage.offsetHeight),offset=Math.max(0,Math.min(travel,66-rect.top));show(Math.min(2,Math.floor(offset/travel*3)));}
  function schedule(){if(!queued){queued=true;requestAnimationFrame(update)}}
  buttons.forEach(function(b,i){b.addEventListener('click',function(){show(i);if(reduce.matches)return;var travel=Math.max(1,track.offsetHeight-stage.offsetHeight),top=scrollY+track.getBoundingClientRect().top-66;window.scrollTo({top:top+(i+.25)*travel/3,behavior:'instant'});});});
  window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);if(reduce.addEventListener)reduce.addEventListener('change',schedule);show(0);schedule();
})();
