(() => {
    const menu = document.querySelector('#desktopNav details');
    const burger = document.getElementById('burgerBtn');
    const drawer = document.getElementById('mobileMenu');
    const wide = window.matchMedia('(min-width: 1200px)');
    document.addEventListener('click', event => {
      if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
    });
    document.addEventListener('focusin', event => {
      if (!menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) {
        menu.open = false;
        menu.querySelector('summary').focus();
      } else if (event.key === 'Escape' && drawer.contains(event.target)) {
        burger.focus();
      }
    });
    wide.addEventListener('change', () => {
      menu.open = false;
      if (burger.getAttribute('aria-expanded') === 'true') burger.click();
    });
  })();

  (() => {
    const video = document.querySelector('video.hero-video[data-src]');
    if (!video) return;
    const button = video.parentElement.querySelector('.hero-video-toggle');
    const autoplay = window.matchMedia('(min-width: 1025px) and (prefers-reduced-motion: no-preference)');
    const start = () => {
      if (!video.src || video.error) video.src = video.dataset.src;
      video.muted = true;
      video.play().catch(() => { button.textContent = 'Смотреть видео'; });
    };
    button.hidden = false;
    button.addEventListener('click', () => video.paused ? start() : video.pause());
    video.addEventListener('playing', () => { button.textContent = 'Приостановить видео'; });
    video.addEventListener('pause', () => { button.textContent = 'Смотреть видео'; });
    autoplay.addEventListener('change', () => {
      if (!autoplay.matches && video.hasAttribute('src')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    });
    if (autoplay.matches && !navigator.connection?.saveData) start();
  })();
