/* Five independent glass touch cards, responsive pointer movement and useful selection. */
(function(){
'use strict';
const deck=document.getElementById('gs-glass-deck');if(!deck)return;
const cards=Array.from(deck.querySelectorAll('.gs-glass-shard')),label=document.getElementById('gs-touch-title'),copy=document.getElementById('gs-touch-copy'),link=document.getElementById('gs-touch-link'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const data=[
 ['Bespoke wardrobes','Full-height storage, tailored to the space.','services/wardrobes.html'],
 ['Living spaces','Layered wood, seating and thoughtful finishes.','services/living-rooms.html'],
 ['Modular kitchens','Cabinetry and work zones made to fit.','services/modular-kitchens.html'],
 ['Restful bedrooms','Headboards, storage and understated warmth.','services/bedrooms.html'],
 ['Media walls','Integrated TV units and custom panels.','services/tv-units.html']
];
let selected=0,active=null;
function select(i){selected=i;cards.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));label.textContent=data[i][0];copy.textContent=data[i][1];link.href=data[i][2];}
function lift(b){if(active&&active!==b)active.classList.remove('is-touched');active=b;if(b)b.classList.add('is-touched');}
function reset(){deck.style.removeProperty('--deck-x');deck.style.removeProperty('--deck-y');deck.style.removeProperty('--shine-x');deck.style.removeProperty('--shine-y');lift(null);}
function move(e){const r=deck.getBoundingClientRect(),x=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));if(!reduce.matches){deck.style.setProperty('--deck-x',((.5-y)*9)+'deg');deck.style.setProperty('--deck-y',((x-.5)*11)+'deg');}deck.style.setProperty('--shine-x',(x*100)+'%');deck.style.setProperty('--shine-y',(y*100)+'%');const b=e.target.closest('.gs-glass-shard');if(b)lift(b);}
cards.forEach((b,i)=>{b.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')lift(b)});b.addEventListener('pointerdown',e=>{lift(b);move(e)});b.addEventListener('click',()=>{select(i);lift(b)});b.addEventListener('focus',()=>lift(b));b.addEventListener('blur',()=>{if(active===b)lift(null)});});
deck.addEventListener('pointermove',move,{passive:true});deck.addEventListener('pointerleave',reset);deck.addEventListener('pointercancel',reset);window.addEventListener('blur',reset);if(reduce.addEventListener)reduce.addEventListener('change',reset);select(selected);
})();
