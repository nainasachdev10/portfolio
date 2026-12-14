import React, { useState, useEffect, useRef, createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import FloatingNav from './components/FloatingNav';
import ThemeToggle from './components/ThemeToggle';
import Footer from './components/Footer';
import PagePaging, { PAGES } from './components/PagePaging';
import Home from './pages/Home';
import About from './pages/About';
import Projects from './pages/Projects';
import Experience from './pages/Experience';
import Skills from './pages/Skills';
import Contact from './pages/Contact';

export const ThemeContext = createContext();
export function useTheme() { return useContext(ThemeContext); }

// Page change: the old page drifts out and the new one glides in from the side you're scrolling towards.
const slide = {
  enter: (dir) => ({ opacity: 0, y: dir * 48 }),
  center: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } },
  exit: (dir) => ({ opacity: 0, y: dir * -32, transition: { duration: 0.28, ease: [0.4, 0, 1, 1] } }),
};

function AnimatedRoutes() {
  const location = useLocation();
  const reduce = useReducedMotion();
  const idx = PAGES.indexOf(location.pathname);
  const prev = useRef(idx);
  const dir = idx >= prev.current ? 1 : -1;
  useEffect(() => { prev.current = idx; }, [idx]);

  return (
    <AnimatePresence mode="wait" initial={false} custom={reduce ? 0 : dir} onExitComplete={() => window.scrollTo(0, 0)}>
      <motion.div key={location.pathname} custom={reduce ? 0 : dir} variants={slide} initial="enter" animate="center" exit="exit">
        <Routes location={location}>
          <Route path="/"             element={<Home />} />
          <Route path="/about"        element={<About />} />
          <Route path="/projects"     element={<Projects />} />
          <Route path="/experience"   element={<Experience />} />
          <Route path="/skills"       element={<Skills />} />
          <Route path="/contact"      element={<Contact />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('portfolio-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <BrowserRouter>
        <PagePaging />
        <FloatingNav />
        <ThemeToggle />
        <AnimatedRoutes />
        <Footer />
      </BrowserRouter>
    </ThemeContext.Provider>
  );
}
