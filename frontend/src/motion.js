/* sanad-redesign motion.js - classic script, framework-agnostic helpers on window.Motion.
   React: load once (<script src> in index.html, or import for side effects) and call from effects.
   No GSAP, no Lenis: everything is CSS + WAAPI-free class/attribute flips. Works without it (CSS default = final state). */
(function () {
  'use strict';
  var root = document.documentElement;
  var q = /[?&]motion=off\b/.test(location.search);
  if (q) root.setAttribute('data-motion', 'off');
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return q || !!(mq && mq.matches); }
  function noop() {}

  /* scroll behaviour for programmatic scrolls: smooth only for a NEW citation click, never under reduced motion */
  function scrollBehavior(isNew) { return isNew && !reduced() ? 'smooth' : 'auto'; }

  /* cb once the element stops scrolling. scrollend where supported (fallback: 120 ms of scroll silence).
     If no scroll event arrives within 450 ms (already in place) it fires anyway; hard cap 1500 ms. */
  function whenScrollSettled(el, cb) {
    var done = false, native = 'onscrollend' in window, tQuiet, tMax;
    function fin() {
      if (done) return; done = true;
      el.removeEventListener('scrollend', fin); el.removeEventListener('scroll', onScroll);
      clearTimeout(tQuiet); clearTimeout(tMax); cb();
    }
    function onScroll() { clearTimeout(tQuiet); if (!native) tQuiet = setTimeout(fin, 120); }
    el.addEventListener('scrollend', fin);
    el.addEventListener('scroll', onScroll, { passive: true });
    tQuiet = setTimeout(fin, 450);
    tMax = setTimeout(fin, 1500);
    return function cancel() { done = true; el.removeEventListener('scrollend', fin); el.removeEventListener('scroll', onScroll); clearTimeout(tQuiet); clearTimeout(tMax); };
  }

  /* THE moment. Call after a highlight mounted with data-drawn="false".
     opts.scroller: the .pdf-scroller; opts.smooth: true when this open started a smooth scroll (new nonce).
     Idempotent (only touches .hl[data-drawn=false]); returns a cancel fn for effect cleanup (StrictMode safe).
     Never call it for re-centre runs: they do not remount .hl, so there is nothing to draw. */
  function drawHighlights(scope, opts) {
    opts = opts || {};
    var hls = [].slice.call(scope.querySelectorAll('.hl[data-drawn="false"]'));
    if (!hls.length) return noop;
    function go() { hls.forEach(function (h) { h.setAttribute('data-drawn', 'true'); }); }
    if (reduced()) { go(); return noop; }
    if (opts.smooth && opts.scroller) return whenScrollSettled(opts.scroller, go);
    var id = requestAnimationFrame(function () { id = requestAnimationFrame(go); });  /* instant-scroll path (sheet, desktop re-open): one frame so the armed state paints */
    return function () { cancelAnimationFrame(id); };
  }

  /* theme: Motion.setTheme(function(){ flushSync(function(){ setTheme(next) }) }) - 150 ms root crossfade */
  function setTheme(update) {
    if (reduced() || !document.startViewTransition) { update(); return; }
    root.setAttribute('data-theming', '');
    var vt = document.startViewTransition(update);
    vt.finished.then(off, off);
    vt.ready.catch(noop);  /* rejects when the transition is skipped (fast double toggle): not an error */
    function off() { root.removeAttribute('data-theming'); }
  }

  /* closing animation for native dialogs (.sheet, .upload). Call from the close button, the Back/popstate handler
     and from a `cancel` listener that first calls e.preventDefault(). */
  function closeDialog(dlg, done) {
    if (!dlg || !dlg.open) { if (done) done(); return; }
    if (dlg.getAttribute('data-state') === 'closing') return;
    function fin() {
      clearTimeout(t); dlg.removeEventListener('animationend', onEnd);
      if (dlg.open) dlg.close();
      dlg.removeAttribute('data-state');
      if (done) done();
    }
    function onEnd(e) { if (e.target === dlg) fin(); }
    if (reduced()) { fin(); return; }
    dlg.setAttribute('data-state', 'closing');
    dlg.addEventListener('animationend', onEnd);
    var t = setTimeout(fin, 260);
  }

  window.Motion = { reduced: reduced, scrollBehavior: scrollBehavior, whenScrollSettled: whenScrollSettled,
    drawHighlights: drawHighlights, setTheme: setTheme, closeDialog: closeDialog };
})();
