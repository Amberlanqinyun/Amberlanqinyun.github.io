/* Portraits on the agents grid rise in as their cell scrolls into view and settle back out as it leaves. */
(function () {
  var grid = document.querySelector('.dgrid .agent-ph') && document.querySelector('.dgrid .agent-ph').closest('.dgrid');
  if (!grid || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  grid.classList.add('ph-anim');
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('is-seen', e.isIntersecting); });
  }, { rootMargin: '-12% 0px -12% 0px', threshold: 0.15 });
  [].forEach.call(grid.children, function (li, i) { li.style.setProperty('--ph-i', i % 3); io.observe(li); });
})();
