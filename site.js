'use strict';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const snow = document.querySelector('.snow');
if (snow && !reduceMotion) {
  for (let i = 0; i < 34; i++) {
    const flake = document.createElement('i');
    flake.style.setProperty('--x', `${(i * 37 + 13) % 100}%`);
    flake.style.setProperty('--s', `${3 + (i % 3)}px`);
    flake.style.setProperty('--o', `${0.18 + (i % 5) * 0.08}`);
    flake.style.setProperty('--d', `${11 + (i % 9) * 1.7}s`);
    flake.style.setProperty('--delay', `${-((i * 7) % 24)}s`);
    snow.append(flake);
  }
}

if (!reduceMotion && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08 });
  document.querySelectorAll('.section-head, .feature, .version-card, .steps article, .faq-list').forEach((el, i) => {
    el.classList.add('reveal');
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 65}ms`;
    observer.observe(el);
  });
}

const copy = document.querySelector('#copyPath');
copy?.addEventListener('click', async () => {
  const before = copy.innerHTML;
  try {
    await navigator.clipboard.writeText('.minecraft/mods');
    copy.textContent = 'Путь скопирован ✓';
  } catch {
    copy.textContent = '.minecraft/mods';
  }
  setTimeout(() => { copy.innerHTML = before; }, 2500);
});

fetch('downloads/releases.json').then(r => r.ok ? r.json() : null).then(releases => {
  if (!releases) return;
  for (const release of releases.versions || []) {
    const label = document.querySelector(`[data-file="${release.minecraft}"]`);
    const size = release.size < 1000000
      ? `${Math.ceil(release.size / 1000)} КБ`
      : `${Math.ceil(release.size / 1000000)} МБ`;
    if (label) label.textContent = `JAR · ${size} · бесплатно`;
  }
}).catch(() => {});
