/* Cursor-driven depth, magnetic links and touch feedback. */
(function(){
'use strict';
var reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(pointer:fine) and (hover:hover)');
var surfaceSelector='.gs-cinematic-hero,.gs-cin-stage',cardSelector='.sp>div,#col>div[data-c],#gl>div[data-i]',magSelector='.fg-actions a,.gs-tour-link,.gs-cin-cta';
var activeSurface=null,activeCard=null,activeMag=null,pending=null,raf=0,cursorRAF=0,cx=0,cy=0,tx=0,ty=0;
var ring=document.createElement('div');ring.id='gs-cursor-ring';ring.setAttribute('aria-hidden','true');document.body.appendChild(ring);
function clamp(n,a,b){return Math.max(a,Math.min(b,n));}
function glow(el){if(!el.querySelector(':scope > .gs-motion-glow')){var g=document.createElement('span');g.className='gs-motion-glow';g.setAttribute('aria-hidden','true');el.appendChild(g);}}
function reset(el){if(!el)return;el.classList.remove('gs-motion-active');['--gs-x','--gs-y','--gs-tx','--gs-ty','--gs-lx','--gs-ly','--gs-rx','--gs-ry','--gs-z','--gs-mx','--gs-my'].forEach(function(k){el.style.removeProperty(k)});}
function position(el,x,y){var b=el.getBoundingClientRect();if(!b.width||!b.height)return [0,0,50,50];var u=clamp((x-b.left)/b.width,0,1),v=clamp((y-b.top)/b.height,0,1);return [u*2-1,v*2-1,u*100,v*100];}
function write(el,vars){Object.keys(vars).forEach(function(k){el.style.setProperty(k,vars[k]);});}
function apply(e){if(reduced.matches)return;var target=e.target;if(!(target instanceof Element))return;var surf=target.closest(surfaceSelector),card=target.closest(cardSelector),mag=fine.matches&&e.pointerType==='mouse'?target.closest(magSelector):null;
 if(activeSurface!==surf){reset(activeSurface);activeSurface=surf;}
 if(activeCard!==card){reset(activeCard);activeCard=card;}
 if(activeMag!==mag){reset(activeMag);activeMag=mag;}
 if(surf){surf.classList.add('gs-motion-surface','gs-motion-active');glow(surf);var p=position(surf,e.clientX,e.clientY);write(surf,{'--gs-x':(p[0]*25)+'px','--gs-y':(p[1]*18)+'px','--gs-tx':(-p[0]*7)+'px','--gs-ty':(-p[1]*5)+'px','--gs-lx':p[2]+'%','--gs-ly':p[3]+'%'});}
 if(card){card.classList.add('gs-motion-card','gs-motion-active');glow(card);var q=position(card,e.clientX,e.clientY);write(card,{'--gs-rx':(-q[1]*4.5)+'deg','--gs-ry':(q[0]*5.5)+'deg','--gs-z':'8px','--gs-lx':q[2]+'%','--gs-ly':q[3]+'%'});}
 if(mag){mag.classList.add('gs-magnetic','gs-motion-active');var m=position(mag,e.clientX,e.clientY);write(mag,{'--gs-mx':(m[0]*7)+'px','--gs-my':(m[1]*5)+'px'});}
}
function flush(){raf=0;if(pending){apply(pending);pending=null;}}
function cursor(){cursorRAF=0;if(!fine.matches||reduced.matches||!ring.classList.contains('visible'))return;cx+=(tx-cx)*.21;cy+=(ty-cy)*.21;ring.style.transform='translate3d('+cx+'px,'+cy+'px,0) translate(-50%,-50%)';if(Math.abs(tx-cx)+Math.abs(ty-cy)>.5)cursorRAF=requestAnimationFrame(cursor);}
function move(e){if(reduced.matches)return;if(e.pointerType==='touch'&&!e.buttons)return;pending=e;if(!raf)raf=requestAnimationFrame(flush);if(e.pointerType==='mouse'&&fine.matches){if(!ring.classList.contains('visible')){cx=e.clientX;cy=e.clientY;}tx=e.clientX;ty=e.clientY;ring.classList.add('visible');ring.classList.toggle('over-link',!!e.target.closest('a,button,[data-c],[data-i]'));if(!cursorRAF)cursorRAF=requestAnimationFrame(cursor);}}
function clear(){pending=null;reset(activeSurface);reset(activeCard);reset(activeMag);activeSurface=activeCard=activeMag=null;ring.classList.remove('visible','over-link');}
document.querySelectorAll(surfaceSelector).forEach(function(el){el.classList.add('gs-motion-surface');glow(el);});
document.querySelectorAll(magSelector).forEach(function(el){el.classList.add('gs-magnetic');});
document.addEventListener('pointermove',move,{passive:true});
document.addEventListener('pointerdown',function(e){if(reduced.matches||!(e.target instanceof Element))return;var el=e.target.closest(surfaceSelector+','+cardSelector);if(!el)return;apply(e);var b=el.getBoundingClientRect(),r=document.createElement('span');r.className='gs-motion-ripple';r.setAttribute('aria-hidden','true');r.style.left=(e.clientX-b.left)+'px';r.style.top=(e.clientY-b.top)+'px';el.appendChild(r);setTimeout(function(){r.remove();},750);},{passive:true});
document.addEventListener('pointerup',function(e){if(e.pointerType!=='mouse')clear();},{passive:true});document.addEventListener('pointercancel',clear,{passive:true});
document.documentElement.addEventListener('pointerleave',clear);window.addEventListener('blur',clear);window.addEventListener('scroll',clear,{passive:true});document.addEventListener('visibilitychange',function(){if(document.hidden)clear();});if(reduced.addEventListener)reduced.addEventListener('change',clear);
})();
