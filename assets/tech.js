/* Carrier vetting, the sample board. The page is whole without this file: it adds picking and one run of the board. */
(function(){
var B=document.getElementById('vet-board');if(!B||!B.closest)return;
var D=document,P=D.getElementById('vb-p'),say=D.getElementById('vb-say'),G=B.querySelector('.vb-g'),body=B.querySelector('tbody'),table=B.querySelector('table');
var $=function(s,r){return [].slice.call((r||B).querySelectorAll(s))},rows=$('tbody tr'),narrow=matchMedia('(max-width:1139px)'),still=matchMedia('(prefers-reduced-motion:reduce)');
D.documentElement.classList.add('vgjs');
function el(t,c,x){var e=D.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}

/* words come from the page itself, so a change there shows here */
var sys={},away={};
[].slice.call(D.querySelectorAll('#vet-where li')).forEach(function(l){sys[l.querySelector('h3').textContent]=l.querySelector('p').textContent});
$('#vet-checks tbody tr',D).forEach(function(r){away[r.dataset.k]=r.querySelector('.ta').textContent});
var BY={Carrier411:['Track record'],Highway:['Insurance','The truck','Identity'],GenLogs:[],CarrierCheck:[]},
    NUM={Carrier411:1,Highway:2,GenLogs:3,CarrierCheck:4};
var CHECKS=[['Authority','Active',4],['Insurance','Current, from the agent',2],['The truck','On the certificate',2],['Safety record','Clear',4],['Identity','Verified contact',2],['Track record','No open reports',1]];
var WHY={'S-02':'The truck coming for the freight is not listed on the insurance certificate.','S-04':'The insurance certificate first came from the carrier. We need it from the insurance agent. It came, and it checked out.'};
function val(id,c){return id==='S-02'&&c[0]==='The truck'?'Not on the certificate':c[1]}

/* cells become buttons: one tab stop, arrow keys inside */
table.setAttribute('role','grid');
var K=rows.map(function(r){
  return $('.k',r).map(function(k){
    var b=el('button','k');b.type='button';b.tabIndex=-1;b.setAttribute('aria-controls','vb-p');b.setAttribute('aria-pressed','false');
    while(k.firstChild)b.appendChild(k.firstChild);k.parentNode.replaceChild(b,k);
    if(b.parentNode.dataset.s)b.setAttribute('aria-label',b.parentNode.dataset.s+': '+b.textContent.trim());
    return b})});
$('[role=cell]').forEach(function(c){c.setAttribute('role','gridcell')});
var cur=[1,0],open=true;
function focusTo(y,x){K[cur[0]][cur[1]].tabIndex=-1;cur=[y,x];K[y][x].tabIndex=0}
focusTo(1,0);K[1][0].setAttribute('aria-pressed','true');

function line(dl,k,v,no,by){var d=el('div',no?'no':'');if(by)d.dataset.by=by;d.appendChild(el('dt','',k));d.appendChild(el('dd','',v));dl.appendChild(d)}
function fill(y,x){
  var r=rows[y],id=r.dataset.id,name=r.querySelector('.nm').textContent,bad=r.querySelector('.g').classList.contains('no'),h=el('div','hd1'),dl=el('dl');
  P.textContent='';
  if(!x){
    h.appendChild(el('span','',id));h.appendChild(el('span','tag','Sample'));P.appendChild(h);
    P.appendChild(el('h3','',name));
    P.appendChild(el('p','dec'+(bad?' no':''),bad?'Stopped. Not booked.':'Cleared. Can be booked.'));
    P.appendChild(el('p','why',WHY[id]||'All six checks clear, and nothing is left open.'));
    CHECKS.forEach(function(c){line(dl,c[0],val(id,c),val(id,c)!==c[1],c[2])});P.appendChild(dl);
    P.appendChild(el('p','ft1',bad?'We find another carrier that clears. If that changes your pickup, you hear it from us before you have to ask.':'The carrier we book is the carrier that hauls it.'));
  }else{
    var c=K[y][x].parentNode,s=c.dataset.s,stop=c.classList.contains('no')||c.classList.contains('op');
    h.appendChild(el('span','',id+' / '+name));h.appendChild(el('span','tag','Sample'));P.appendChild(h);
    P.appendChild(el('h3','',s));
    P.appendChild(el('p','dec'+(stop?' no':''),c.querySelector('.r').textContent));
    P.appendChild(el('p','why',sys[s]));
    if(BY[s].length)CHECKS.forEach(function(k){if(BY[s].indexOf(k[0])>-1)line(dl,k[0],val(id,k),val(id,k)!==k[1])});
    else if(s==='GenLogs')line(dl,'Its trucks','Seen on the road');
    else line(dl,'Still open',bad?'The truck':'Nothing',bad);
    P.appendChild(dl);
    if(BY[s].length){P.appendChild(el('h4','','What turns a carrier away here'));
      var list=s==='Highway'&&bad?['The truck']:s==='Highway'&&id==='S-04'?['Insurance']:BY[s];
      P.appendChild(el('p','',list.map(function(k){return away[k]}).join(' ')))}
    var a=el('button','all','All six checks for '+id);a.type='button';a.addEventListener('click',function(){pick(y,0);K[y][0].focus()});P.appendChild(a);
  }
  return id+', '+(x?K[y][x].parentNode.dataset.s:name);
}
var dt=el('tr','dt'),dc=el('td');dt.setAttribute('role','row');dc.setAttribute('role','gridcell');dc.colSpan=6;dt.appendChild(dc);
function place(y){
  if(narrow.matches){dc.appendChild(P);rows[y].parentNode.insertBefore(dt,rows[y].nextSibling)}
  else{G.appendChild(P);if(dt.parentNode)dt.parentNode.removeChild(dt)}
}
function pick(y,x){
  finish();
  var same=open&&K[y][x].getAttribute('aria-pressed')==='true',top=rows[y].getBoundingClientRect().top;
  $('.on').forEach(function(e){e.classList.remove('on')});$('.at').forEach(function(e){e.classList.remove('at')});
  $('.k[aria-pressed=true]').forEach(function(e){e.setAttribute('aria-pressed','false')});
  focusTo(y,x);
  if(same&&narrow.matches&&dt.parentNode){open=false;P.hidden=true;dt.parentNode.removeChild(dt);G.appendChild(P);say.textContent='Detail closed';return}
  open=true;P.hidden=false;
  rows[y].classList.add('on');if(x)K[y][x].parentNode.classList.add('at');K[y][x].setAttribute('aria-pressed','true');
  say.textContent='Detail shown for '+fill(y,x);place(y);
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
narrow.addEventListener('change',function(){if(!open)return;var y=rows.findIndex(function(r){return r.classList.contains('on')});if(dt.parentNode||narrow.matches===false)place(y<0?1:y)});

/* one run: each carrier goes left to right, the stopped one is settled last */
var T=[];
function at(ms,f){T.push(setTimeout(f,ms))}
function finish(){T.forEach(clearTimeout);T=[];B.classList.remove('play');$('.go,.done,.w').forEach(function(e){e.classList.remove('go','done','w')})}
function run(){
  finish();if(still.matches)return;
  var sel=rows.findIndex(function(r){return r.classList.contains('on')}),whole=sel>-1&&!B.querySelector('.at'),last=0;
  if(whole)$('.dec,.why,.ft1,dl>div',P).forEach(function(e){e.classList.add('w')});
  B.classList.add('play');void B.offsetWidth;
  [100,700,380,220,540].forEach(function(t,y){
    var c=$('td',rows[y]);
    c.forEach(function(d,i){
      var gate=i===4;
      if(!gate)at(t,function(){d.classList.add('go')});
      var hold=y===1&&i===1?1050:y===3&&i===1?700:380;
      at(t+(gate?(y===1?450:120):hold),function(){d.classList.add('done');
        if(whole&&y===sel)$(gate?'.dec,.why,.ft1':'[data-by="'+(i+1)+'"]',P).forEach(function(e){e.classList.remove('w')})});
      t+=gate?600:Math.max(500,hold+80)});
    last=Math.max(last,t)});
  at(last+300,finish);
}
B.querySelector('.again').addEventListener('click',run);
if('IntersectionObserver' in window&&!still.matches){
  var io=new IntersectionObserver(function(e){if(e[e.length-1].isIntersecting){io.disconnect();run()}},{rootMargin:'0px 0px -25% 0px'});io.observe(table)}
})();
