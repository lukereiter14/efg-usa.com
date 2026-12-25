/* The line and the gate: scripts for the dark pages. Each part leaves quietly when its panel is not on the page. */
/* Every dark page moves with the scroll: tech.css holds it all. Browsers with view timelines need nothing more; for the others this hands each watched block its place on the screen, 0 to 1 */
(function(){
  var D=document,R=D.documentElement,dm=D.querySelector('.dm'),still=matchMedia('(prefers-reduced-motion:reduce)');
  if(!D.querySelector('.tk')||!R.closest)return;
  R.classList.add('vgjs');
  if(dm)dm.addEventListener('change',function(){dm.classList.add('used')});
  if(!('IntersectionObserver' in window)||still.matches)return;
  var sv=[].slice.call(D.querySelectorAll('.sv'));
  if(window.CSS&&CSS.supports&&CSS.supports('view-timeline: --s block')&&CSS.supports('animation-range: cover 1% cover 2%')){R.classList.add('vgnt');return}
  var live=[],q=0;
  /* browsers count the screen as starting below the header, so this does too */
  function draw(){q=0;var h=innerHeight,top=parseFloat(getComputedStyle(R).scrollPaddingTop)||0,m=live.map(function(e){return e.getBoundingClientRect()});
    live.forEach(function(e,i){e.style.setProperty('--p',Math.max(0,Math.min(1,(h-m[i].top)/(h-top+m[i].height))).toFixed(4))})}
  function ask(){if(!q)q=requestAnimationFrame(draw)}
  sv.forEach(function(e){e.style.setProperty('--p',e.getBoundingClientRect().top<innerHeight?1:0)});
  R.classList.add('vgfb');
  var o=new IntersectionObserver(function(es){es.forEach(function(e){var i=live.indexOf(e.target);
    if(e.isIntersecting){if(i<0)live.push(e.target)}else{if(i>-1)live.splice(i,1);e.target.style.setProperty('--p',e.boundingClientRect.top<0?1:0)}});ask()},{rootMargin:'5% 0px'});
  sv.forEach(function(e){o.observe(e)});
  addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);
})();

/* Carrier vetting, the gate. Picking works without this file: it only says the answer aloud for a screen reader */
(function(){
var G=document.getElementById('vet-gate'),say=document.getElementById('gt-say');if(!G||!say)return;
G.addEventListener('change',function(e){var o=G.querySelector('.vt .o'+e.target.id.slice(2));if(o)say.textContent=[].map.call(o.children,function(c){return c.textContent.replace(/\.$/,'')}).join('. ')+'.'});
})();
