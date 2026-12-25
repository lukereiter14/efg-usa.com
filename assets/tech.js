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
      /* every part has landed by .7, so past that there is nothing left to redraw */
      var p=Math.max(0,Math.min(.7,(h-m[i].top)/(h-top+m[i].height))).toFixed(3);if(e.vp!==p){e.vp=p;e.style.setProperty('--p',p)}})}
  function ask(){if(!q)q=requestAnimationFrame(draw)}
  sv.forEach(function(e){e.style.setProperty('--p',e.getBoundingClientRect().top<innerHeight?1:0)});
  R.classList.add('vgfb');
  var o=new IntersectionObserver(function(es){es.forEach(function(e){var i=live.indexOf(e.target);
    if(e.isIntersecting){if(i<0)live.push(e.target)}else{if(i>-1)live.splice(i,1);e.target.vp='';e.target.style.setProperty('--p',e.boundingClientRect.top<0?1:0)}});ask()},{rootMargin:'5% 0px'});
  sv.forEach(function(e){o.observe(e)});
  addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);
})();

/* Carrier vetting, the sample board. The page is whole without this file: it adds picking and one run of the board.
   Nothing is fetched. Every record is made up and tagged Sample. */
(function(){
var B=document.getElementById('vet-board');if(!B||!B.closest)return;
var D=document,P=D.getElementById('vb-p'),say=D.getElementById('vb-say'),G=B.querySelector('.vb-g'),table=B.querySelector('table');
var $=function(s,r){return [].slice.call((r||B).querySelectorAll(s))},rows=$('tbody tr'),narrow=matchMedia('(max-width:1139px)'),still=matchMedia('(prefers-reduced-motion:reduce)');
/* el('div','class','words' or [children], {attributes}) */
function el(t,c,x,a){var e=D.createElement(t);if(c)e.className=c;if(typeof x==='string')e.textContent=x;else if(x)x.forEach(function(k){if(k)e.appendChild(typeof k==='string'?D.createTextNode(k):k)});for(var k in a||{})e.setAttribute(k,a[k]);return e}

/* the five sample files. stop: the check that turns the carrier away. proof: the evidence the file opens on */
var FILES={
 'S-01':{fx:'Lumber, truck 214',proof:'truck',truck:'214',on:['211','214','218']},
 'S-02':{fx:'Excavator, truck 107',proof:'truck',truck:'107',on:['101','102','103'],stop:2,why:'Stopped at check 03, the truck.',item:'The truck'},
 'S-03':{fx:'Machine parts, truck 31',proof:'who',who:'Sample contact\u00a03',ver:'Sample contact\u00a03'},
 'S-04':{fx:'Steel coils, truck 22',proof:'cert',on:['21','22','23'],why:'All six checks clear, after one question.'},
 'S-05':{fx:'One crate, truck 7',proof:'who',who:'Sample contact\u00a09',ver:'Sample contact\u00a05',stop:4,why:'Stopped at check 05, identity.',item:'Identity'}};
/* by: which of the four finishes it, only where the page says so. The rest come in with the answer */
var CHECKS=[
 {k:'Authority',v:'Active',by:0,t:'the authority is inactive or too new, or there is an out-of-service order.'},
 {k:'Insurance',v:'Current, from the agent',by:2,t:"the insurance has lapsed, is missing or can't be confirmed."},
 {k:'The truck',v:'On the certificate',by:2,bad:'Not on the certificate',t:'the truck is not on the certificate.'},
 {k:'Safety record',v:'Clear',by:0,t:"the rating is Conditional or Unsatisfactory, or the carrier can't answer for serious violations."},
 {k:'Identity',v:'Verified contact',by:2,bad:'Not a verified contact',t:'a warning about who the carrier is does not clear.'},
 {k:'Track record',v:'No open reports',by:1,t:'there is a report of stolen freight, an unresolved claim, or a load passed to another carrier without permission.'}];
var SYS=['Carrier411','Highway','GenLogs','CarrierCheck'],
 ASK={Carrier411:'What have other freight companies reported about this carrier?',Highway:'Who is this carrier, who speaks for it, and what is on its insurance certificate?',GenLogs:'Where have its trucks been seen?',CarrierCheck:'Is anything still open?'},
 NEXT={Carrier411:'On to Highway, the second of four.',Highway:'On to GenLogs, the third of four.',GenLogs:'On to CarrierCheck, the last of four.',CarrierCheck:'It clears. We book it.'},
 LOST='It is not booked. We find another carrier that clears.';

/* pieces */
function ver(word,why,kind,segs){
  var g=el('div','seg','',{'aria-hidden':'true'});segs.forEach(function(c){g.appendChild(el('i',c))});
  return el('div','ver'+(kind?' '+kind:''),[el('b','',word),el('p','',why),g])}
function head(name,line){return [el('div','hd1',[el('h3','',name),el('span','tag','Sample')]),el('p','fct',line)]}
function list(items){return el('dl','',items.map(function(i){return el('div',i.bad?'no':i.hi?'hi':'',[el('dt','',[i.n?el('i','',i.n):null,i.k]),el('dd','',i.v)],i.by===undefined?{}:{'data-at':i.by})}))}
function proof(id,name){
  var f=FILES[id],bad=f.stop!==undefined;
  if(f.proof==='cert')return el('div','pf cert',[el('h4','','Certificate of insurance'),list([{k:'Insured',v:name,by:2},{k:'Sent by',v:'Insurance agent',hi:1,by:2},{k:'Liability and cargo',v:'Current',by:2},{k:'Trucks listed',v:f.on.join(', '),by:2}])]);
  var a,b;
  if(f.proof==='truck'){
    a=[el('h4','','Truck coming'),el('b','un',f.truck)];
    b=[el('h4','','Trucks on the certificate'),el('ul','us',f.on.map(function(u){return el('li',u===f.truck?'hit':'',u,{'data-at':u===f.truck?0:2})}).concat(bad?[el('li','miss',f.truck+', not listed',{'data-at':0})]:[]))];
  }else{
    a=[el('h4','','Person booking'),el('p','who',f.who),el('p','nt',bad?'Does not speak for this carrier.':'Speaks for this carrier.',{'data-at':0})];
    b=[el('h4','','Verified contact'),el('p','who',f.ver,{'data-at':2}),el('p','nt','On file for this carrier.',{'data-at':2})];
  }
  return el('div','pf mch'+(bad?' no':''),[el('div','lt',a),el('i','','',{'aria-hidden':'true'}),el('div','rt',b)],{'data-at':0})}
function away(t){return el('p','tw',[el('b','','Turned away if')," "+t])}
function row(id,i){var c=CHECKS[i],bad=FILES[id].stop===i;return {n:'0'+(i+1),k:c.k,v:bad?c.bad:c.v,bad:bad,by:c.by&&!bad?c.by:0}}

/* cells become buttons: one tab stop, arrow keys inside */
table.setAttribute('role','grid');
var K=rows.map(function(r){
  return $('.k',r).map(function(k){
    var b=el('button','k','',{type:'button',tabindex:-1,'aria-controls':'vb-p','aria-pressed':'false'});
    while(k.firstChild)b.appendChild(k.firstChild);k.parentNode.replaceChild(b,k);
    var c=b.parentNode;if(c.dataset.s)b.setAttribute('aria-label',c.dataset.s+': '+b.textContent.trim()+(c.classList.contains('q')?', questioned, then cleared':c.classList.contains('no')?', stopped here':c.classList.contains('af')?', checked after the stop':''));
    return b})});
$('[role=cell]').forEach(function(c){c.setAttribute('role','gridcell')});
var cur=[1,0],open=true;
function focusTo(y,x){K[cur[0]][cur[1]].tabIndex=-1;cur=[y,x];K[y][x].tabIndex=0}
focusTo(1,0);K[1][0].setAttribute('aria-pressed','true');

function fill(y,x){
  var id=rows[y].dataset.id,name=rows[y].querySelector('.nm').textContent,type=rows[y].querySelector('.tt').textContent,f=FILES[id],bad=f.stop!==undefined,out;
  if(!x){
    out=[ver(bad?'Not booked':'Cleared',f.why||'All six checks clear.',bad?'no':'',CHECKS.map(function(c,i){return f.stop===i?'x':''}))]
      .concat(head(name,id+', '+type+', '+f.fx.charAt(0).toLowerCase()+f.fx.slice(1)),proof(id,name),list(CHECKS.map(function(c,i){return row(id,i)})),
      away(CHECKS[bad?f.stop:f.proof==='truck'?2:f.proof==='cert'?1:4].t));
  }else{
    var n=x-1,s=SYS[n],stop=bad&&n===1,item=bad&&n===3,q=!!K[y][x].parentNode.classList.contains('q');
    var segs=SYS.map(function(_,i){return i===n&&(stop||item)?'x':i>n?'o':''}),nth='System '+(n+1)+' of 4.';
    var back,next=bad&&n?LOST:NEXT[s],more=null;
    if(s==='Highway'){back=[proof(id,name)]}
    else if(s==='Carrier411'){back=[el('p','bg','No open reports'),el('p','','From other freight companies.')];more=CHECKS[5].t}
    else if(s==='GenLogs')back=[el('p','bg','Seen on the road'),el('p','','By roadside cameras.')];
    else{back=[el('p','bg'+(bad?' no':''),bad?f.item:'Nothing'),el('p','',bad?'One item, still open.':'No item left open.')];more="an open item can't be cleared."}
    out=[ver(stop?'Stopped':item?'One item open':bad&&n===2?'The stop stands':'Clear',nth+(stop?' '+CHECKS[f.stop].bad+'.':item?' It can\u2019t be cleared.':bad&&n===2?' It ran. Still not booked.':q?' Questioned, then cleared.':' '+K[y][x].parentNode.querySelector('.r').textContent+'.'),stop||item?'no':bad&&n===2?'af':'',segs)]
      .concat(head(s,id+', '+name),el('div','rec',[el('div','',[el('h4','','What we ask'),el('p','',ASK[s])]),el('div','cb',[el('h4','','What came back')].concat(back)),el('div','',[el('h4','','What happens next'),el('p','',next)])]),more?away(more):[]);
    var a=el('button','all','All six checks for '+id,{type:'button'});a.addEventListener('click',function(){pick(y,0);K[y][0].focus()});out.push(a);
  }
  P.textContent='';out.forEach(function(e){P.appendChild(e)});
  P.setAttribute('aria-label',(x?SYS[x-1]+', ':'')+name);
  return (x?SYS[x-1]+', ':'')+name+'. '+P.querySelector('.ver b').textContent+'. '+P.querySelector('.ver p').textContent;
}
var dc=el('td','','',{role:'gridcell',colspan:6}),dt=el('tr','dt',[dc],{role:'row'});
function place(y){
  if(narrow.matches){dc.appendChild(P);rows[y].parentNode.insertBefore(dt,rows[y].nextSibling)}
  else{G.appendChild(P);if(dt.parentNode)dt.parentNode.removeChild(dt)}
}
function clear(){$('.on').forEach(function(e){e.classList.remove('on')});$('.at').forEach(function(e){e.classList.remove('at')});$('.k[aria-pressed=true]').forEach(function(e){e.setAttribute('aria-pressed','false')})}
function pick(y,x,keep){
  finish();
  var same=open&&!keep&&K[y][x].getAttribute('aria-pressed')==='true',top=rows[y].getBoundingClientRect().top;
  clear();focusTo(y,x);
  if(same&&narrow.matches&&dt.parentNode){open=false;P.hidden=true;dt.parentNode.removeChild(dt);G.appendChild(P);say.textContent='Detail closed.';return}
  open=true;P.hidden=false;
  rows[y].classList.add('on');if(x)K[y][x].parentNode.classList.add('at');K[y][x].setAttribute('aria-pressed','true');
  say.textContent=fill(y,x);place(y);
  /* on a phone the picked row stays under the thumb when the detail moves */
  if(narrow.matches){var d=rows[y].getBoundingClientRect().top-top;if(Math.abs(d)>1)scrollBy({top:d,behavior:'instant'})}
}
rows.forEach(function(r,y){r.addEventListener('click',function(e){
  var c=e.target.closest('.k'),x=c?K[y].indexOf(c):0;pick(y,x<0?0:x)})});
table.addEventListener('keydown',function(e){
  if(!e.target.classList.contains('k'))return;
  var y=cur[0],x=cur[1],k=e.key;
  if(k==='ArrowRight')x=Math.min(4,x+1);else if(k==='ArrowLeft')x=Math.max(0,x-1);
  else if(k==='ArrowDown')y=Math.min(4,y+1);else if(k==='ArrowUp')y=Math.max(0,y-1);
  else if(k==='Home')x=0;else if(k==='End')x=4;else return;
  e.preventDefault();focusTo(y,x);K[y][x].focus()});
narrow.addEventListener('change',function(){if(open)place(rows.findIndex(function(r){return r.classList.contains('on')}))});
/* from one of the six checks to its proof on the board */
[].slice.call(D.querySelectorAll('.see[data-go]')).forEach(function(b){b.addEventListener('click',function(){
  var y=rows.findIndex(function(r){return r.dataset.id===b.dataset.go}),x=+b.dataset.x;
  pick(y,x,true);K[y][x].focus({preventScroll:true});
  (narrow.matches?rows[y]:B).scrollIntoView({block:'start',behavior:still.matches?'auto':'smooth'})})});

/* Each row runs when it comes into view. The picked one is held and settled with the answer. Only classes change, the words are final from the start */
var T=[];
function at(ms,f){T.push(setTimeout(f,ms))}
function wipe(r){r.classList.remove('play');$('.go,.done,.w',r).forEach(function(e){e.classList.remove('go','done','w');e.style.removeProperty('--d')})}
function finish(){T.forEach(clearTimeout);T=[];if(io)io.disconnect();rows.concat(P).forEach(wipe)}
function arm(){
  rows.concat(P).forEach(function(r){r.classList.add('play')});
  $('[data-at]',P).forEach(function(e){e.classList.add('w')});
  var v=P.querySelector('.ver');if(v)v.setAttribute('data-now','Carrier411');
}
function go(c,ms,d){at(ms,function(){c.style.setProperty('--d',d+'ms');c.classList.add('go')});at(ms+d,function(){c.classList.add('done')})}
/* a stopped carrier: the line runs into the gate and the gate comes down */
function runRow(r,t){
  var c=$('td',r),d=c[1].classList.contains('no')?300:190;
  go(c[0],t,d);go(c[1],t+d,d);t+=2*d;if(d>200){at(t+140,function(){c[4].classList.add('done')});t+=240}
  go(c[2],t,190);go(c[3],t+190,190);at(t+380,function(){c[4].classList.add('done')});at(t+900,function(){wipe(r)});
}
function runPicked(r,asked){
  var c=$('td',r),v=P.querySelector('.ver'),segs=$('.seg i',P),f=FILES[r.dataset.id],bad=f.stop!==undefined;
  function now(s){v.setAttribute('data-now',s)}
  function show(n){$('[data-at="'+n+'"]',P).forEach(function(e){e.classList.remove('w')});segs.forEach(function(s,k){if(n===0||(CHECKS[k].by===n&&k!==f.stop))s.classList.add('in1')})}
  function land(ms){at(ms,function(){show(0);c[4].classList.add('done');v.classList.add('done');if(asked)say.textContent=v.querySelector('b').textContent+'. '+v.querySelector('p').textContent})}
  function end(ms){at(ms,function(){wipe(r);wipe(P)})}
  go(c[0],80,520);at(600,function(){show(1);now('Highway')});
  at(600,function(){c[1].style.setProperty('--d','420ms');c[1].classList.add('go')});at(1250,function(){show(2)});
  if(bad){
    /* the peak: line stops, gate shuts, answer lands, together */
    at(2200,function(){c[1].classList.add('done')});land(2200);
    go(c[2],2550,260);go(c[3],2810,260);end(3500);
  }else{
    at(1650,function(){c[1].classList.add('done');now('GenLogs')});go(c[2],1650,320);
    at(1970,function(){now('CarrierCheck')});go(c[3],1970,320);land(2450);end(3000);
  }
}
var io;
function watch(asked){
  var n=0,t0=0;
  io=new IntersectionObserver(function(es){
    if(performance.now()-t0>250){t0=performance.now();n=0}
    es.forEach(function(e){
      var r=e.target,on=r.classList.contains('on');
      if(e.isIntersecting){io.unobserve(r);if(on)runPicked(r,asked);else runRow(r,60+130*n++)}
      else if(e.boundingClientRect.bottom<0){io.unobserve(r);wipe(r);if(on)wipe(P)}
    })},{threshold:narrow.matches?.5:.35});
  rows.forEach(function(r){io.observe(r)});
}
function run(){
  finish();if(still.matches)return;
  var sel=rows.findIndex(function(r){return r.classList.contains('on')});
  if(sel>-1&&B.querySelector('.at'))pick(sel,0,true);
  arm();void B.offsetWidth;watch(true);
}
B.querySelector('.again').addEventListener('click',run);
P.textContent='';fill(1,0);place(1);
window.addEventListener('beforeprint',finish);
if('IntersectionObserver' in window&&!still.matches){arm();watch()}else finish();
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
