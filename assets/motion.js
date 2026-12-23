/* Scroll motion for efg-usa.com. No library, no tracking. Runs only when motion is allowed. */
(function(){
if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var $=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('seen');io.unobserve(e.target)}})},{rootMargin:'99999px 0px -10% 0px'});
var below=function(el){return el.getBoundingClientRect().top>innerHeight*.9};
/* blocks rise into place once; anything already on screen is left alone */
$('.band:not(.trip) h2.big,.band:not(.trip) .lead,.pts .pt,.eqc>a,.hts,.six li,.indc>a,.inds li,.hlim>div,.lbk li,.cal li,.gt tbody tr,.step,.qcard,.faq,.kv>div,.tpl,.next .pt').forEach(function(el){
  if(!below(el))return;var i=[].indexOf.call(el.parentNode.children,el);
  el.style.setProperty('--d',(el.matches('.pt,.six li,.lbk li,.cal li,.inds li')?Math.min(i,5)*.07:0)+'s');el.classList.add('mo');io.observe(el)});
/* line drawings draw themselves */
$('.band.dark .rig,.vrig').forEach(function(f){
  if(f.matches('.rig')&&!below(f))return;
  $('path,rect,circle',f).forEach(function(s,i){
    if(s.getAttribute('stroke')&&s.getAttribute('stroke')!=='none'){s.setAttribute('pathLength','1');s.setAttribute('data-w','');s.style.setProperty('--d',(i*.012).toFixed(3)+'s')}else s.setAttribute('data-f','')});
  f.classList.add('dw');io.observe(f)});

/* scenes play while the page scrolls normally. Nothing is pinned and no section is stretched: draw(p) goes 0 to 1 once, in about three seconds */
var cl=function(x){return x<0?0:x>1?1:x},seg=function(p,a,b){return cl((p-a)/(b-a))},ez=function(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2},out=function(t){return 1-Math.pow(1-t,3)};
function scene(T,at,setup){
  var A=T.querySelector('.art'),li=$('.st li',T),cur=0,tgt=0,on=false,raf=0,was=0,last=-2,phone=false;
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
var tr=function(e,x,y){e.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')')};
var spin=function(ws,a){ws.forEach(function(w){w.setAttribute('transform','rotate('+(-a%360).toFixed(1)+' '+w.dataset.c+')')})};

/* Home: one load, start to finish */
var H=document.querySelector('#home-how.trip');
if(H)scene(H,[.18,.4,.64,.82],function(A,phone){
  var q=function(s){return A.querySelector(s)},all=function(s){return $(s,A)};
  var truck=q('.tk'),world=q('.wd'),hill=q('.hl'),wheels=all('.wh'),coils=all('.co'),ch=all('.cn'),lum=all('.lb'),hook=q('.hk'),hl=q('.hk path'),dim=q('.dm'),pin=q('.pn'),S=3,TX=225,ROAD=2700;
  return function(p){
    A.setAttribute('viewBox',phone()?'195 10 800 380':'0 0 1200 390');
    var roll=out(seg(p,0,.12)),go=ez(seg(p,.42,.66)),x=TX-1000*(1-roll),dist=ROAD*go,h=null;
    tr(truck,x,130.5);tr(world,-dist,0);tr(hill,-dist*.22,0);spin(wheels,(x-TX+dist)/(6*S)*57.3);
    function hang(c,y,d){c.setAttribute('transform','translate(0 '+y.toFixed(1)+')');if(d>0&&d<1)h=[TX+S*(250-c.dataset.x),130.5+S*(+c.dataset.y+y)]}
    coils.forEach(function(c,i){var d=out(seg(p,.19+i*.033,.235+i*.033)),u=ez(seg(p,.685+i*.018,.75+i*.018));hang(c,-60*(1-d)-60*u,d);c.style.opacity=u>0?1-u:cl(d*4)});
    lum.forEach(function(c,i){var d=out(seg(p,.86+i*.03,.91+i*.03));hang(c,-60*(1-d),d);c.style.opacity=cl(d*4)});
    var cn=seg(p,.37,.41)*(1-seg(p,.665,.69));ch.forEach(function(c){c.style.strokeDashoffset=1-cn;c.style.opacity=cn?1:0});
    hook.style.opacity=h?1:0;if(h){tr(hook,h[0],h[1]);hl.setAttribute('d','M0 '+(48-h[1]).toFixed(1)+'V-14M-14 0L0 -14L14 0')}
    dim.style.opacity=seg(p,.11,.15)*(1-seg(p,.4,.43));
    pin.style.opacity=seg(p,.62,.66)*(1-seg(p,.84,.88));tr(pin,phone()?935:1010,(phone()?110:135)-30*(1-out(seg(p,.62,.67))));
  }});

/* Carrier page: the truck passes under each check, then gets the load */
var V=document.querySelector('#vet-where.trip');
if(V)scene(V,[.2,.34,.48,.66],function(A,phone){
  var truck=A.querySelector('.tk'),wheels=$('.wh',A),coils=$('.co',A),ch=$('.cn',A),sg=$('.sg',A),beam=A.querySelector('.bm'),hook=A.querySelector('.hk'),hl=A.querySelector('.hk path'),S=1.9,Y=330-66.5*S;
  return function(p){
    var f=90+1233*seg(p,0,.76),x=f-246*S,h=null,far=112;
    tr(truck,x,Y);spin(wheels,x/(6*S)*57.3);
    sg.forEach(function(s,i){var c=i<4?f>+s.dataset.x+70:p>.93;s.classList.toggle('ok',c);if(c&&i<4)far=+s.dataset.x});
    beam.setAttribute('d','M112 84H'+far);
    coils.slice().reverse().forEach(function(c,i){var d=out(seg(p,.77+i*.028,.81+i*.028)),y=-30*(1-d);c.setAttribute('transform','translate(0 '+y.toFixed(1)+')');c.style.opacity=cl(d*4);if(d>0&&d<1)h=[x+S*(250-c.dataset.x),Y+S*(+c.dataset.y+y)]});
    var cn=seg(p,.92,.96);ch.forEach(function(c){c.style.strokeDashoffset=1-cn;c.style.opacity=cn?1:0});
    hook.style.opacity=h?1:0;if(h){tr(hook,h[0],h[1]);hl.setAttribute('d','M0 '+(168-h[1]).toFixed(1)+'V-7M-7 0L0 -7L7 0')}
    A.setAttribute('viewBox',phone()?Math.max(0,Math.min(880,f-505)).toFixed(1)+' 50 520 330':'0 20 1400 350');
  }});
})();
