/* ==========================================================================
   UserSim @ NeurIPS 2026: accepted papers

   Renders papers.json (exported by tools/export_papers.py) into the spotlight
   lineup and a searchable list that stays collapsed until someone searches or
   asks for the full list. Without JavaScript or the data file, the OpenReview
   button above remains the way in.
   ========================================================================== */
(function () {
  'use strict';

  /* Presentation order within each block, by OpenReview submission number. */
  var SPOTLIGHTS = [
    { name: 'Spotlights I', time: '12:00\u201312:30', numbers: [4, 23, 43, 57, 51] },
    { name: 'Spotlights II', time: '15:00\u201315:30', numbers: [32, 20, 60, 42] }
  ];

  var AWARDS = { 57: 'Best Paper Award', 42: 'Touchstone Award', 20: 'Bridge Award' };

  var FORUM = 'https://openreview.net/forum?id=';
  var PDF = 'https://openreview.net/pdf?id=';

  var spotlightRoot = document.querySelector('[data-spotlights]');
  var browser = document.querySelector('[data-papers]');
  if (!spotlightRoot || !browser || !window.fetch) return;

  var list = browser.querySelector('[data-paper-list]');
  var search = browser.querySelector('[data-paper-search]');
  var toggle = browser.querySelector('[data-paper-toggle]');
  var count = browser.querySelector('[data-paper-count]');

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /* Authors write titles and abstracts in OpenReview's TeX-flavoured markup;
     render the handful of constructs that actually occur as plain text. */
  var SYMBOLS = {
    alpha: '\u03b1', beta: '\u03b2', gamma: '\u03b3', delta: '\u03b4', epsilon: '\u03b5',
    theta: '\u03b8', kappa: '\u03ba', lambda: '\u03bb', mu: '\u03bc', pi: '\u03c0',
    rho: '\u03c1', sigma: '\u03c3', tau: '\u03c4', phi: '\u03c6', chi: '\u03c7',
    psi: '\u03c8', omega: '\u03c9', approx: '\u2248', sim: '~', times: '\u00d7',
    leq: '\u2264', geq: '\u2265', pm: '\u00b1', cdot: '\u00b7'
  };
  var SUPERSCRIPTS = { 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074',
    5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' };

  function math(expr) {
    return expr
      .replace(/\\([a-zA-Z]+)/g, function (m, name) { return SYMBOLS[name] || name; })
      .replace(/\^\{?(\d)\}?/g, function (m, d) { return SUPERSCRIPTS[d]; })
      .replace(/[{}]/g, '');
  }

  function clean(text) {
    return (text || '')
      .replace(/\\(?:textsc|emph|textit|textbf|texttt)\{([^}]*)\}/g, '$1')
      .replace(/\$([^$]+)\$/g, function (m, expr) { return math(expr); })
      .replace(/\\%/g, '%')
      .replace(/\s*---\s*/g, '\u2014')
      .replace(/--/g, '\u2013')
      .replace(/``/g, '\u201c')
      .replace(/''/g, '\u201d')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function link(text, href) {
    var a = el('a', null, text);
    a.href = href;
    return a;
  }

  function renderSpotlights(byNumber) {
    spotlightRoot.appendChild(el('h4', 'paper-browser-head', 'Contributed spotlights'));
    var blocks = el('div', 'spotlight-blocks');
    SPOTLIGHTS.forEach(function (block) {
      var section = el('section', 'spotlight-block');
      var items = el('ol', 'spotlight-list');
      block.numbers.forEach(function (n) {
        var paper = byNumber[n];
        if (!paper) return;
        var li = el('li', 'spotlight-item');
        var title = el('span', 'spotlight-title');
        title.appendChild(link(paper.title, FORUM + paper.id));
        li.appendChild(title);
        li.appendChild(el('span', 'paper-authors', paper.authors.join(', ')));
        if (AWARDS[n]) li.appendChild(el('span', 'paper-badge paper-badge-award', AWARDS[n]));
        items.appendChild(li);
      });
      section.appendChild(el('p', 'talk-meta', block.time + ' \u00b7 ' + block.name));
      section.appendChild(items);
      blocks.appendChild(section);
    });
    spotlightRoot.appendChild(blocks);
    spotlightRoot.hidden = false;
  }

  function renderPaper(paper, isSpotlight) {
    var li = el('li', 'paper');
    var details = el('details');
    var summary = el('summary');
    var text = el('span', 'paper-summary');
    text.appendChild(el('span', 'paper-title', paper.title));
    text.appendChild(el('span', 'paper-authors', paper.authors.join(', ')));
    summary.appendChild(text);
    if (AWARDS[paper.number]) summary.appendChild(el('span', 'paper-badge paper-badge-award', AWARDS[paper.number]));
    else if (isSpotlight) summary.appendChild(el('span', 'paper-badge', 'Spotlight'));
    details.appendChild(summary);

    var body = el('div', 'paper-body');
    var tldr = paper.tldr;
    var abstract = paper.abstract;
    if (tldr) body.appendChild(el('p', 'paper-tldr', tldr));
    if (abstract) body.appendChild(el('p', 'paper-abstract', abstract));
    var links = el('p', 'paper-links');
    links.appendChild(link('OpenReview', FORUM + paper.id));
    links.appendChild(link('PDF', PDF + paper.id));
    body.appendChild(links);
    details.appendChild(body);
    li.appendChild(details);

    li.dataset.search = [paper.title, paper.authors.join(' '), (paper.keywords || []).join(' '), tldr, abstract, paper.raw]
      .join(' ')
      .toLowerCase();
    return li;
  }

  fetch('papers.json')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (papers) {
      papers.forEach(function (p) {
        p.raw = [p.title, p.tldr, p.abstract].join(' ').replace(/[\\$]/g, '');
        p.title = clean(p.title);
        p.tldr = clean(p.tldr);
        p.abstract = clean(p.abstract);
      });
      var byNumber = {};
      var spotlit = {};
      papers.forEach(function (p) { byNumber[p.number] = p; });
      SPOTLIGHTS.forEach(function (block) {
        block.numbers.forEach(function (n) { spotlit[n] = true; });
      });

      renderSpotlights(byNumber);

      var items = papers
        .slice()
        .sort(function (a, b) { return a.title.localeCompare(b.title); })
        .map(function (p) {
          var li = renderPaper(p, spotlit[p.number]);
          list.appendChild(li);
          return li;
        });

      var total = papers.length;
      var expanded = false;

      function update() {
        var terms = search.value.toLowerCase().split(/\s+/).filter(Boolean);
        var shown = 0;
        items.forEach(function (li) {
          var match = terms.length
            ? terms.every(function (t) { return li.dataset.search.indexOf(t) !== -1; })
            : expanded;
          li.hidden = !match;
          if (match) shown++;
        });
        list.hidden = shown === 0;
        toggle.textContent = expanded ? 'Hide list' : 'Show all ' + total + ' papers';
        toggle.setAttribute('aria-expanded', String(expanded));
        if (terms.length) {
          count.textContent = shown
            ? 'Showing ' + shown + ' of ' + total + ' papers'
            : 'No papers match \u201c' + search.value.trim() + '\u201d';
        } else {
          count.textContent = total + ' accepted papers, listed alphabetically';
        }
      }

      search.addEventListener('input', update);
      toggle.addEventListener('click', function () {
        expanded = !expanded;
        if (!expanded) search.value = '';
        update();
      });
      update();
      browser.hidden = false;

      if (location.hash === '#papers' || location.hash === '#spotlights') {
        var target = document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView();
      }
    })
    .catch(function () { /* the OpenReview button remains */ });
})();
