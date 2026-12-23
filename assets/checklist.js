/* Print one list by itself. Ctrl+P still prints both, one sheet each. */
[].forEach.call(document.querySelectorAll('[data-print]'), function (b) {
  b.hidden = false;
  b.addEventListener('click', function () {
    var c = 'print-' + b.getAttribute('data-print');
    document.body.classList.remove('print-steel', 'print-precast');
    document.body.classList.add(c);
    window.print();
  });
});
window.addEventListener('afterprint', function () { document.body.classList.remove('print-steel', 'print-precast'); });
