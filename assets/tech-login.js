/* The sign-in form, how it looks only. It never reads a field, sends anything or takes part in signing in: that is all in portal.js.
   portal.js writes one message for both fields; this puts it beside the field it is about. The "on file" hint shows on the Sign in tab only. */
(function(){
var f=document.getElementById('pt-pw-form'),m=document.getElementById('pt-pw-e');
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
/* a browser that cannot show the WebP picture gets the jpg */
var pic=document.querySelector('.si-pic');
if(pic){var jpg=function(){pic.onerror=null;[].slice.call(pic.parentNode.querySelectorAll('source')).forEach(function(x){x.parentNode.removeChild(x)});pic.removeAttribute('srcset')};if(pic.complete&&!pic.naturalWidth&&pic.currentSrc)jpg();else pic.onerror=jpg}
})();
