// The public half of the key that signs the links to for-your-freight.html. Written by: node tools/make-company-link.js --new-key <file>
// The private half is never kept in this repository. While this is empty, every link shows the general page.
(function (root, key) {
  if (typeof module === 'object' && module.exports) module.exports = key; else root.CompanyKey = key;
})(this, '');
