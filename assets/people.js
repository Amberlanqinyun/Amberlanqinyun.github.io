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

/* The three audience doors on the home page: each portrait rises in with its door and settles out as it leaves. */
(function () {
  var doors = document.querySelectorAll('.door > .door__ph');
  if (!doors.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.querySelector('.door__ph').classList.toggle('is-seen', e.isIntersecting); });
  }, { rootMargin: '-10% 0px -10% 0px', threshold: 0.2 });
  [].forEach.call(doors, function (img, i) { img.classList.add('ph-anim'); img.style.setProperty('--ph-i', i); io.observe(img.parentElement); });
})();
