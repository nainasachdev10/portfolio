import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Page order for scroll paging.
export const PAGES = ['/', '/about', '/projects', '/experience', '/skills', '/contact'];
const THRESHOLD = 60; // px of wheel/swipe past the page edge before turning the page
const QUIET = 250;    // ms without wheel input that ends one gesture (trackpad momentum keeps it alive)
const EDGE = 24;      // px from the top/bottom that still counts as the edge, so a few stray px never eat a scroll

// Scrolling past the bottom of a page opens the next one; past the top, the previous one.
export default function PagePaging() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const st = useRef({ acc: 0, locked: false, quiet: null, touchY: null });

  useEffect(() => {
    const s = st.current;
    const i = PAGES.indexOf(pathname);
    if (i === -1) return undefined;

    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - EDGE;
    const atTop = () => window.scrollY <= EDGE;
    const turn = (dir) => {
      const to = PAGES[i + dir];
      if (!to) return;
      s.locked = true;
      s.acc = 0;
      navigate(to);
    };

    const onWheel = (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      clearTimeout(s.quiet);
      s.quiet = setTimeout(() => { s.locked = false; s.acc = 0; }, QUIET);
      if (s.locked) return; // one page per gesture
      const d = e.deltaY;
      if ((d > 0 && atBottom()) || (d < 0 && atTop())) {
        s.acc = Math.sign(s.acc) === Math.sign(d) ? s.acc + d : d;
        if (Math.abs(s.acc) >= THRESHOLD) turn(d > 0 ? 1 : -1);
      } else {
        s.acc = 0;
      }
    };
    const onTouchStart = (e) => { s.touchY = e.touches[0].clientY; };
    const onTouchEnd = (e) => {
      if (s.touchY == null) return;
      const d = s.touchY - e.changedTouches[0].clientY;
      s.touchY = null;
      if (d > THRESHOLD && atBottom()) turn(1);
      else if (d < -THRESHOLD && atTop()) turn(-1);
    };
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (['ArrowDown', 'PageDown', ' '].includes(e.key) && atBottom()) turn(1);
      else if (['ArrowUp', 'PageUp'].includes(e.key) && atTop()) turn(-1);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [pathname, navigate]);

  return null;
}
