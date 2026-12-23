/* Scroll motion for efg-usa.com. No library, no tracking. Runs only when motion is allowed. */
(function(){
if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var $=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('seen');io.unobserve(e.target)}})},{rootMargin:'99999px 0px 15% 0px'});
var below=function(el){return el.getBoundingClientRect().top>innerHeight*.9};
/* blocks rise into place once; anything already on screen is left alone */
$('.band:not(.trip) h2.big,.band:not(.trip) .lead,.pts .pt,.eqc>a,.hts,.six li,.indc>a,.inds li,.hlim>div,.lbk li,.cal li,.gt tbody tr,.step,.qcard,.faq,.kv>div,.tpl,.next .pt').forEach(function(el){
  if(!below(el))return;var i=[].indexOf.call(el.parentNode.children,el);
  el.style.setProperty('--d',(innerWidth>820&&el.matches('.pt,.six li,.lbk li,.cal li,.inds li')?Math.min(i,5)*.07:0)+'s');el.classList.add('mo');io.observe(el)});
/* line drawings draw themselves */
$('.band.dark .rig,.vrig').forEach(function(f){
  if(f.matches('.rig')&&!below(f))return;
  $('path,rect,circle',f).forEach(function(s,i){
    if(s.getAttribute('stroke')&&s.getAttribute('stroke')!=='none'){s.setAttribute('pathLength','1');s.setAttribute('data-w','');s.style.setProperty('--d',(i*.012).toFixed(3)+'s')}else s.setAttribute('data-f','')});
  f.classList.add('dw');io.observe(f)});

/* scenes play while the page scrolls normally. Nothing is pinned and no section is stretched: draw(p) goes 0 to 1 once, in about three seconds */
var cl=function(x){return x<0?0:x>1?1:x},seg=function(p,a,b){return cl((p-a)/(b-a))},ez=function(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2},out=function(t){return 1-Math.pow(1-t,3)};
function scene(T,at,setup){
  var A=T.querySelector('.art')||T.querySelector('.st'),li=$('.st li',T),cur=0,tgt=0,on=false,raf=0,was=0,last=-2,phone=false;
  var draw=setup(A,function(){return phone});T.classList.add('live');
  function show(p){draw(p);var k=0;at.forEach(function(v){if(p>=v)k++});if(p<=0)k=-1;
    if(k!==last){li.forEach(function(e,i){e.classList.toggle('on',i<=k)});last=k}}
  /* it starts as the picture comes into view, finishes by itself once all of it shows, and never runs backwards */
  function read(){var r=A.getBoundingClientRect(),h=innerHeight,t=r.bottom<=h+20?1:.4*cl((h-r.top)/r.height);if(t>tgt)tgt=t}
  function tick(now){raf=0;var dt=Math.min(50,now-was||16);was=now;cur=Math.min(tgt,cur+dt/3400);show(cur);if(cur<tgt)raf=requestAnimationFrame(tick);else was=0}
  function kick(){if(!on)return;read();if(!raf&&cur<tgt)raf=requestAnimationFrame(tick)}
  function fit(){phone=innerWidth<=820;show(cur);kick()}
  new IntersectionObserver(function(e){on=e[e.length-1].isIntersecting;kick()}).observe(T);
  addEventListener('scroll',kick,{passive:true});addEventListener('resize',fit);
  phone=innerWidth<=820;if(A.getBoundingClientRect().bottom<0)cur=tgt=1;show(cur);
}
/* Home: one line runs through the five steps */
var H=document.querySelector('#home-how.trip');
if(H)scene(H,[.22,.44,.66,.88],function(A){return function(p){A.style.setProperty('--p',p.toFixed(4))}});

/* Vetting: four links. Each one that clears takes up slack, and the last one pulls the chain tight */
var V=document.querySelector('#vet-where.trip');
if(V)scene(V,V.querySelector('.chain')?[.2,.4,.6,.8]:[.1,.28,.46,.64,.86],function(A,phone){
  if(!A.matches('.chain'))return function(){};
  var parts=$('.lk,.br',A),lk=$('.lk',A),box=A.querySelector('.bx');
  return function(p){
    var sag=0;for(var i=0;i<4;i++)sag+=ez(seg(p,.06+i*.2,.2+i*.2));
    var t=seg(p,.84,1),y=20+60*(1-sag/4)-20*out(seg(p,.8,.87))+Math.sin(t*22)*5*Math.pow(1-t,2)*(t>0?1:0);
    parts.forEach(function(e){var x=+e.dataset.x,u=(x-56)/1184,a=Math.atan(4*y*(1-2*u)/1184)*57.3;
      e.setAttribute('transform','translate('+x+' '+(170+4*y*u*(1-u)).toFixed(1)+') rotate('+a.toFixed(2)+')')});
    lk.forEach(function(e,i){e.classList.toggle('ok',p>=.2+i*.2-.001)});
    $('.br',A).forEach(function(e,i){e.classList.toggle('ok',p>=(i<4?.2+i*.2:.84)-.001)});
    box.classList.toggle('ok',p>.86);
    var f=60+1240*p;A.setAttribute('viewBox',phone()?Math.max(0,Math.min(920,f-240)).toFixed(1)+' 40 480 270':'0 20 1400 300')
  }});
})();
