/* The log in page, how it looks only. It never reads a field, sends anything or takes part in signing in: that is all in portal.js.
   1. The sample's one run waits until the sample is on the screen (on a phone it is below the form).
   2. portal.js writes one message for both fields; this puts it beside the field it is about.
   3. On a wide screen one sample load is always open. The "on file" hint shows on the Sign in tab only. */
(function(){
var s=document.getElementById('lg-s'),f=document.getElementById('pt-pw-form'),m=document.getElementById('pt-pw-e');
if(s&&'IntersectionObserver'in window&&s.getBoundingClientRect().top>innerHeight*.75){
  s.classList.add('wait');
  var io=new IntersectionObserver(function(e){if(e.some(function(x){return x.isIntersecting})){io.disconnect();s.classList.remove('wait')}},{rootMargin:'0px 0px -25% 0px'});
  [].forEach.call(s.querySelectorAll('.lg-r'),function(r){io.observe(r)});
}
/* a run that has ended stays ended, whatever the window does; opening a load again starts a new one */
if(s)[].forEach.call(s.querySelectorAll('.lg-r'),function(r){
  r.addEventListener('animationend',function(){if(!r.getAnimations||!r.getAnimations({subtree:true}).some(function(a){return a.playState!=='finished'}))r.classList.add('ran')});
  r.addEventListener('toggle',function(){if(!r.open)r.classList.remove('ran')});
});
/* wide screens: one load always stays open. Picking another one shuts it, pressing it again does not */
if(s){
  var wide=matchMedia('(min-width:961px)'),rs=[].slice.call(s.querySelectorAll('.lg-r')),keep=function(){s.classList.toggle('one',wide.matches);if(wide.matches&&!rs.some(function(r){return r.open}))rs[1].open=true};
  rs.forEach(function(r){r.querySelector('summary').addEventListener('click',function(e){if(wide.matches&&r.open)e.preventDefault()})});
  if(wide.addEventListener)wide.addEventListener('change',keep);keep();
}
if(f&&m&&window.MutationObserver){
  var i={email:document.getElementById('pt-pw-email'),password:document.getElementById('pt-pw')},hs=document.getElementById('pt-pw-hint'),nw=document.getElementById('pt-tab-new'),hint=hs?hs.id:'';
  /* the email on file only matters to somebody who already has an account */
  var tell=function(){
    if(hs&&nw){hs.hidden=nw.getAttribute('aria-pressed')==='true';hint=hs.hidden?'':hs.id}
    var w=m.hidden?'':m.textContent,at=/^(Add|Check|Enter) (your|that) email/.test(w)?'email':/password/i.test(w)?'password':'';
    if(at)f.setAttribute('data-at',at);else f.removeAttribute('data-at');
    for(var k in i){
      var d=(k==='email'?hint:'')+(k===at?' '+m.id:'');
      if(d.trim())i[k].setAttribute('aria-describedby',d.trim());else i[k].removeAttribute('aria-describedby');
      if(k===at)i[k].setAttribute('aria-invalid','true');else i[k].removeAttribute('aria-invalid');
    }
  },mo=new MutationObserver(tell);
  if(nw)mo.observe(nw,{attributes:true,attributeFilter:['aria-pressed']});
  mo.observe(m,{attributes:true,attributeFilter:['hidden'],childList:true,characterData:true,subtree:true});
}
})();
