/* The line and the gate: scripts for the dark pages. Each part leaves quietly when its panel is not on the page. */
/* Every dark page moves with the scroll: tech.css holds it all. Browsers with view timelines need nothing more; for the others this hands each watched block its place on the screen, 0 to 1 */
(function(){
  var D=document,R=D.documentElement,dm=D.querySelector('.dm'),still=matchMedia('(prefers-reduced-motion:reduce)');
  if(!D.querySelector('.tk')||!R.closest)return;
  R.classList.add('vgjs');
  if(dm)dm.addEventListener('change',function(){dm.classList.add('used')});
  if(!('IntersectionObserver' in window)||still.matches)return;
  /* lying down, the four carrier columns move with their record, standing up each has its own place */
  var sv=[].slice.call(D.querySelectorAll(innerWidth>760?'.sv:not(.cx li)':'.sv'));
  if(window.CSS&&CSS.supports&&CSS.supports('view-timeline: --s block')&&CSS.supports('animation-range: cover 1% cover 2%')){R.classList.add('vgnt');return}
  var live=[],q=0;
  /* browsers count the screen as starting below the header, so this does too */
  function draw(){q=0;var h=innerHeight,top=parseFloat(getComputedStyle(R).scrollPaddingTop)||0,m=live.map(function(e){return e.getBoundingClientRect()});
    live.forEach(function(e,i){
      /* every part has landed by .85, so past that there is nothing left to redraw */
      var p=Math.max(0,Math.min(.85,(h-m[i].top)/(h-top+m[i].height))).toFixed(3);if(e.vp!==p){e.vp=p;e.style.setProperty('--p',p)}})}
  function ask(){if(!q)q=requestAnimationFrame(draw)}
  sv.forEach(function(e){e.style.setProperty('--p',e.getBoundingClientRect().top<innerHeight?1:0)});
  R.classList.add('vgfb');
  var o=new IntersectionObserver(function(es){es.forEach(function(e){var i=live.indexOf(e.target);
    if(e.isIntersecting){if(i<0)live.push(e.target)}else{if(i>-1)live.splice(i,1);e.target.vp='';e.target.style.setProperty('--p',e.boundingClientRect.top<0?1:0)}});ask()},{rootMargin:'5% 0px'});
  sv.forEach(function(e){o.observe(e)});
  addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);
})();

/* Carrier vetting, the gate. Picking works without this file: it only says the answer aloud for a screen reader */
(function(){
var G=document.getElementById('vet-gate'),say=document.getElementById('gt-say');if(!G||!say)return;
G.addEventListener('change',function(e){var o=G.querySelector('.vt .o'+e.target.id.slice(2));if(o)say.textContent=[].map.call(o.children,function(c){return c.textContent.replace(/\.$/,'')}).join('. ')+'.'});
})();

/* Technology, the sample load. The six points are plain radio buttons, so picking works without this file.
   It adds one run along the line, a spoken line for each pick, and keeps a picked point under the thumb on a phone. Nothing is fetched */
(function(){
var D=document,C=D.getElementById('tech-load');if(!C)return;
var I=[].slice.call(C.querySelectorAll('.tc-g>input')),L=I.map(function(i){return i.nextElementSibling}),V=[].slice.call(C.querySelectorAll('.tc-r .v')),say=D.getElementById('tc-say'),again=C.querySelector('.again');
var tall=matchMedia('(max-width:900px)'),still=matchMedia('(prefers-reduced-motion:reduce)'),T=[],io=null,END=3;
function at(ms,f){T.push(setTimeout(f,ms))}
function wipe(){C.classList.remove('play');L.forEach(function(l){l.classList.remove('go','hit');l.style.removeProperty('--d')})}
function stop(){T.forEach(clearTimeout);T=[];if(io){io.disconnect();io=null}wipe()}
function words(k){return L[k].querySelector('b').textContent+'. '+V[k].querySelector('.ver p').textContent}
function point(k,ms,d,show){
  at(ms,function(){L[k].style.setProperty('--d',d+'ms');L[k].classList.add('go')});
  at(ms+d,function(){L[k].classList.add('hit');if(show){C.classList.add('mv');I[k].checked=true}else if(L.slice(0,END+1).every(function(l){return l.classList.contains('hit')}))at(700,wipe)});
}
function run(asked){
  if(tall.matches){
    /* standing up, each point fills as it comes into view */
    io=new IntersectionObserver(function(es){var n=0;es.forEach(function(e){var k=L.indexOf(e.target);if(e.isIntersecting||e.boundingClientRect.bottom<0){io.unobserve(e.target);if(k<=END)point(k,60+240*n++,240)}});},{threshold:.6});
    L.slice(0,END+1).forEach(function(l){io.observe(l)});return}
  /* the first record is already open: hold on it, then the line moves on */
  var t=850;[420,400,400].forEach(function(d,k){point(k+1,t,d,true);t+=d+[760,620,0][k]});
  at(t+900,function(){wipe();if(asked)say.textContent=words(END)});
}
function arm(){C.classList.remove('mv');C.classList.add('play');if(!tall.matches){I[0].checked=true;L[0].classList.add('go','hit')}else if(!I.some(function(i){return i.checked}))I[END].checked=true}
/* a pick ends the run, also when it is the point already open */
I.forEach(function(i,k){i.addEventListener('click',function(e){if(e.isTrusted||e.detail)stop()});i.addEventListener('change',function(e){stop();C.classList.add('mv');say.textContent=words(k);if(e.isTrusted&&tall.matches)L[k].scrollIntoView({block:'nearest'})})});
/* standing up, a pick closes the record above it: the picked point stays where the thumb is */
L.forEach(function(l,k){l.addEventListener('click',function(e){
  if(!tall.matches)return;e.preventDefault();if(I[k].checked)return;
  var was=l.getBoundingClientRect().top;I[k].checked=true;I[k].focus({preventScroll:true});I[k].dispatchEvent(new Event('change'));
  var d=l.getBoundingClientRect().top-was;if(Math.abs(d)>1)scrollBy({top:d,behavior:'instant'})})});
again.addEventListener('click',function(){stop();if(still.matches)return;I[END].checked=true;arm();void C.offsetWidth;run(true)});
tall.addEventListener('change',function(){stop();if(!I.some(function(i){return i.checked}))I[END].checked=true});
window.addEventListener('beforeprint',stop);
if(!('IntersectionObserver' in window)||still.matches){stop();I[END].checked=true;return}
arm();
/* lying down it waits until most of the record is on the screen */
var seen=new IntersectionObserver(function(es){var e=es[es.length-1];if(tall.matches?e.isIntersecting:e.intersectionRatio>=.6||e.intersectionRect.height>innerHeight*.55){seen.disconnect();run()}else if(e.boundingClientRect.bottom<0){seen.disconnect();stop();I[END].checked=true}},{threshold:tall.matches?.01:[0,.2,.4,.6,.8]});
seen.observe(C.querySelector(tall.matches?'.tc-g':'.tc-r'));
})();

/* Technology, the portal record: the scroll carries the load from Booked to In transit, once. The page as written is where it ends */
(function(){
var Q=document.getElementById('tech-rec');if(!Q||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
var S=[].slice.call(Q.querySelectorAll('ol li')),W=Q.querySelector('.big b'),P=Q.querySelector('.big p'),END=3,cur=END,q=0,AT=[.6,.44,.28];
function set(k){if(k===cur)return;cur=k;
  S.forEach(function(li,i){li.className=i<k?'d':i===k?'n':'x';li.querySelector('em').textContent=i<k?'Done':i===k?'Now':'Not yet'});
  W.textContent=S[k].querySelector('b').textContent;P.textContent=S[k].querySelector('span').textContent;
  Q.classList.remove('st');void Q.offsetWidth;Q.classList.add('st')}
function look(){q=0;var y=Q.getBoundingClientRect().top/innerHeight,k=AT.filter(function(a){return y<a}).length;if(k>cur)set(k);if(cur===END)off()}
function ask(){if(!q)q=requestAnimationFrame(look)}
function off(){removeEventListener('scroll',ask);io.disconnect()}
if(Q.getBoundingClientRect().top<innerHeight*AT[2])return;
set(0);
var io=new IntersectionObserver(function(es){var e=es[es.length-1];if(e.isIntersecting||e.boundingClientRect.top<0){addEventListener('scroll',ask,{passive:true});ask()}else removeEventListener('scroll',ask)});
io.observe(Q);
addEventListener('beforeprint',function(){set(END);off()});
})();
