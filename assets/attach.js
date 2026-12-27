/* "Attach your forms" on a form: pick or drop files, see them listed, take one off. Nothing leaves the page here: send-request.js sends the files to our
 * own system after Send, straight after the request itself, and they are kept private there. The mail names them only.
 * Works on <div class="fld at" data-attach> with an <input type="file" data-efg-file> and a hidden <input name="attached">. A form that comes later (the portal) calls EFGAttach.mount(form). */
(function () {
  'use strict';
  if (!window.DataTransfer || !window.FileReader) return;      // the box stays hidden: the link box and the email address do the job
  try { new DataTransfer().items.add(new File([''], 'a')); } catch (e) { return; }
  var MAX = 3, BIG = 4 * 1024 * 1024, KINDS = /\.(pdf|docx?|xlsx?|csv|jpe?g|png|webp|heic)$/i, PHOTO = /\.(jpe?g|png|webp)$/i;
  function size(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function one(box) {
    var pick = box.querySelector('input[type=file]'), names = box.querySelector('input[name=attached]'), list = box.querySelector('.at-l'), say = box.querySelector('.at-e'), drop = box.querySelector('.at-d'), form = pick.form, have = [], deep = 0;
    if (!form || box.efgAttach) return;
    box.efgAttach = true; box.hidden = false;
    function draw() {
      var d = new DataTransfer(); have.forEach(function (f) { d.items.add(f); }); pick.files = d.files;
      names.value = have.map(function (f) { return f.name + ' (' + size(f.size) + ')'; }).join(', ');
      list.textContent = ''; list.hidden = !have.length;
      have.forEach(function (f, i) {
        var li = document.createElement('li'), t = document.createElement('span'), s = document.createElement('small'), b = document.createElement('button');
        t.textContent = f.name; s.textContent = size(f.size); b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', 'Remove ' + f.name);
        b.addEventListener('click', function () { have.splice(i, 1); say.hidden = true; draw(); (list.querySelectorAll('button')[Math.min(i, have.length - 1)] || pick).focus(); });
        li.appendChild(t); li.appendChild(s); li.appendChild(b); list.appendChild(li);
      });
      form.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function mailbox() { var a = document.getElementById('pt-dash'), c = box.closest && box.closest('.msg[data-to]'); return a && a.getAttribute('data-email') || c && c.getAttribute('data-to') || 'quote@efg-usa.com'; }      // the portal names Luke's own address, the website uses quote@
    function add(files) {
      var no = [];
      [].forEach.call(files || [], function (f) {
        if (have.some(function (h) { return h.name === f.name && h.size === f.size; })) return;
        if (!KINDS.test(f.name)) no.push(f.name + ' is not a kind we take. Send a PDF, Word, Excel or a photo.');
        else if (!f.size) no.push(f.name + ' is empty.');
        else if (f.size > BIG && !PHOTO.test(f.name)) no.push(f.name + ' is over 4 MB. Email it to ' + mailbox() + '.');
        else if (have.length >= MAX) no.push(f.name + ' was not added. ' + MAX + ' files fit here. Email the rest to ' + mailbox() + '.');
        else have.push(f);
      });
      say.textContent = no.join(' '); say.hidden = !no.length; draw();
    }
    pick.addEventListener('change', function () { var f = [].slice.call(pick.files); add(f); });
    form.addEventListener('reset', function () { have = []; say.hidden = true; setTimeout(draw, 0); });
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(function (n) {
      drop.addEventListener(n, function (e) {
        if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
        e.preventDefault(); deep = n === 'dragenter' ? deep + 1 : n === 'dragleave' ? deep - 1 : n === 'drop' ? 0 : deep;
        drop.classList.toggle('over', deep > 0); if (n === 'drop') add(e.dataTransfer.files);
      });
    });
    draw();
  }
  // a file let go beside the box must not open in place of the page
  ['dragover', 'drop'].forEach(function (n) { document.addEventListener(n, function (e) { if (document.querySelector('[data-attach]:not([hidden])') && !e.defaultPrevented && e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); if (n === 'dragover') e.dataTransfer.dropEffect = 'none'; } }); });
  function mount(in_) { [].forEach.call(in_.querySelectorAll('[data-attach]'), one); }
  window.EFGAttach = { mount: mount };
  mount(document);
})();
