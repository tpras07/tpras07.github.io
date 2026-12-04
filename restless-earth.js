const viewer = document.getElementById('figure-viewer');
const links = [...document.querySelectorAll('.plot-link')];
const canvas = viewer.querySelector('.viewer-canvas');
const image = document.getElementById('viewer-image');
const zoom = document.getElementById('zoom');
let current = 0;

function setZoom(enabled) {
  canvas.classList.toggle('zoomed', enabled);
  zoom.setAttribute('aria-pressed', String(enabled));
  zoom.textContent = enabled ? 'Fit to screen' : 'Zoom in';
  canvas.scrollTo(0, 0);
}

function showFigure(index) {
  current = (index + links.length) % links.length;
  const link = links[current];
  document.getElementById('viewer-title').textContent = link.dataset.title;
  document.getElementById('viewer-caption').textContent = link.dataset.caption || link.closest('figure').querySelector('figcaption').textContent;
  document.getElementById('original').href = link.href;
  image.alt = link.querySelector('img')?.alt || link.dataset.title;
  image.src = link.href;
  setZoom(false);
}

if (typeof viewer.showModal === 'function') {
  links.forEach((link, index) => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showFigure(index);
    viewer.showModal();
  }));
  viewer.querySelector('.close-viewer').addEventListener('click', () => viewer.close());
  document.getElementById('previous').addEventListener('click', () => showFigure(current - 1));
  document.getElementById('next').addEventListener('click', () => showFigure(current + 1));
  zoom.addEventListener('click', () => setZoom(!canvas.classList.contains('zoomed')));
  viewer.addEventListener('keydown', event => {
    if (canvas.classList.contains('zoomed')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showFigure(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
  });
}

const contentsLinks = [...document.querySelectorAll('.contents a')];
if ('IntersectionObserver' in window) {
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target.id);
      else visible.delete(entry.target.id);
    }
    const active = contentsLinks.find(link => visible.has(link.hash.slice(1)));
    for (const link of contentsLinks) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-5% 0px -48% 0px' });
  contentsLinks.forEach(link => observer.observe(document.querySelector(link.hash)));
}
