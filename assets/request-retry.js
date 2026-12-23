// A request our system had not confirmed when the visitor left goes again from the next page they open here, whichever page that is, and a copy
// older than a week is removed. The pages with a form load send-request.js themselves; every other page, overview/ included, loads this small file, which fetches
// send-request.js only when this browser still holds something of it. Nothing held: it does nothing.
(function () {
  'use strict';
  try {
    var i, k, s;
    for (i = 0; i < window.localStorage.length; i++) {
      k = window.localStorage.key(i);
      if (k && (k.indexOf('efg-request-') === 0 || k.indexOf('efg-same-') === 0)) {
        s = document.createElement('script');
        s.src = '/assets/send-request.js?v=1';
        document.head.appendChild(s);
        return;
      }
    }
  } catch (e) {}
})();
