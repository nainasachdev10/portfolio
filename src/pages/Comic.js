import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useScroll, useSpring, useTransform, useReducedMotion, useMotionValueEvent, useMotionTemplate, useMotionValue, useInView, animate } from 'framer-motion';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { projects, experiences, skillGroups, contactItems } from '../data';
import '../comic.css';

// Scroll-driven comic: one tall track with a sticky stage; smoothed scroll progress (0..1) drives every beat.
// Beats: loader -> cover pull-back -> close-ups -> ink-hatch dissolve -> About -> community + writing -> dolly into the door.

const GLYPHS = '<>/{}[]#*+=01';
const ART = ['hero', 'eyes', 'hands', 'pose', 'stage', 'writing', 'portal', 'sky', 'pull', 'sit', 'peek'].map(n => `/comic-art/${n}.webp`);

// Panel frame: art clipped to a slightly uneven quadrilateral, outlined by a "boiling" ink line.
function Panel({ quad, className = '', style, children }) {
  const pts = quad.split(' ').map(p => p.split(',').map(Number));
  const clip = `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(', ')})`;
  return (
    <motion.div className={`cx-panel ${className}`} style={style}>
      <div className="cx-panel-in" style={{ clipPath: clip }}>{children}</div>
      <svg className="cx-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={pts.map(p => p.join(',')).join(' ')} />
      </svg>
    </motion.div>
  );
}

function Art({ src, alt, pos = 'center' }) {
  return <img className="cx-art" src={src} alt={alt} style={{ objectPosition: pos }} draggable="false" />;
}

// Pointer or finger position as springy -1..1 values, so layers can drift at different depths.
function usePointer(reduce) {
  const mx = useMotionValue(0), my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 50, damping: 18 }), y = useSpring(my, { stiffness: 50, damping: 18 });
  useEffect(() => {
    // touch screens skip it: finger-driven depth reads as jitter, not floating
    if (reduce || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const set = (cx, cy) => { mx.set((cx / window.innerWidth) * 2 - 1); my.set((cy / window.innerHeight) * 2 - 1); };
    const onPointer = e => set(e.clientX, e.clientY);
    const onTouch = e => e.touches[0] && set(e.touches[0].clientX, e.touches[0].clientY);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    return () => { window.removeEventListener('pointermove', onPointer); window.removeEventListener('touchmove', onTouch); };
  }, [reduce, mx, my]);
  return [x, y];
}

// A full-stage layer that shifts with the pointer; negative depth = farther away (moves against the pointer).
function Depth({ pt, d, children }) {
  const x = useTransform(pt[0], v => v * d), y = useTransform(pt[1], v => v * d);
  return <motion.div className="cx-layer" style={{ x, y }}>{children}</motion.div>;
}

// Caption: the empty box wipes in first, then its letters decode from code glyphs (once per pass).
function Caption({ p, at, className = '', children }) {
  const ref = useRef(null);
  const shown = useRef(false);
  const reduce = useReducedMotion();
  // the wipe plays in time once reached, so stopping mid-scroll never leaves a half-drawn box
  const w = useMotionValue(p.get() >= at ? 1 : 0);
  const clip = useTransform(w, [0, 1], ['inset(-2px 100% -8px -2px)', 'inset(-2px -8px -8px -2px)']);
  const opacity = useTransform(w, [0, 0.25], [0, 1]);

  useMotionValueEvent(p, 'change', v => {
    if (v < at - 0.01) { if (shown.current) { shown.current = false; animate(w, 0, { duration: reduce ? 0 : 0.2 }); } return; }
    if (v < at || shown.current || !ref.current) return;
    shown.current = true;
    animate(w, 1, { duration: reduce ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] });
    if (reduce) return;
    const walker = document.createTreeWalker(ref.current, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push([walker.currentNode, walker.currentNode.data]);
    const t0 = performance.now(), wait = 260, dur = 700;
    const tick = now => {
      const k = Math.max(0, Math.min(1, (now - t0 - wait) / dur));
      nodes.forEach(([n, orig]) => {
        const keep = Math.floor(orig.length * k);
        n.data = orig.slice(0, keep) + orig.slice(keep).replace(/\S/g, () => (k === 0 ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]));
      });
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  return <motion.div ref={ref} className={`cx-cap ${className}`} style={{ clipPath: clip, opacity }}>{children}</motion.div>;
}

// Loader: name + an ink line drawing itself, held until the art has loaded (and at least ~1.3s).
function Loader() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = ART.map(src => new Promise(res => { const i = new Image(); i.onload = i.onerror = res; i.src = src; }));
    Promise.all([...load, new Promise(res => setTimeout(res, 1300))]).then(() => alive && setDone(true));
    return () => { alive = false; };
  }, []);
  return (
    <AnimatePresence>
      {!done && (
        <motion.div className="cx-loader" exit={{ opacity: 0 }} transition={{ duration: 0.6 }} aria-hidden="true">
          <span>Naina Sachdev</span>
          <svg viewBox="0 0 200 8" preserveAspectRatio="none"><path d="M2 5 C 50 2, 90 7, 130 4 S 180 3, 198 5" /></svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// momentum scrolling on mouse/trackpad screens only; touch keeps native scrolling, reduced motion keeps plain scrolling
let lenis = null;
const glideTo = (top, reduce) => (lenis ? lenis.scrollTo(top) : window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' }));

export default function Comic() {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const l = new Lenis({ autoRaf: true, lerp: 0.09, wheelMultiplier: 0.9 });
    lenis = l;
    return () => { l.destroy(); lenis = null; };
  }, [reduce]);
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  // Long, soft spring: each wheel burst plays out as a camera move that settles after the wheel stops.
  // The story plays over the first 7 of 8 scrollable screens; the last one holds the end of the
  // dive while the projects scene fades in on top (its section overlaps this track).
  const story = useTransform(scrollYProgress, v => Math.min(1, (v * 8) / 7));
  const smooth = useSpring(story, { stiffness: 42, damping: 18, mass: 0.9, restDelta: 0.0005 });
  const p = reduce ? story : smooth;
  const pt = usePointer(reduce);
  // the hero panel tilts toward the pointer on top of its scroll tilt

  // Scene 1: full-bleed title -> framed panel (tilt settles), close-ups slide over its edges
  const s1Scale = useTransform(p, [0, 0.1, 0.24], [1.24, 1, 1.06]);
  const s1Scroll = useTransform(p, [0, 0.1], [7, 0]);
  const s1Tilt = useTransform([s1Scroll, pt[1]], ([a, b]) => a - b * 2.5);
  const s1Turn = useTransform(pt[0], v => v * 3);
  const titleOpacity = useTransform(p, [0.02, 0.07], [1, 0]);
  const titleY = useTransform(p, [0.02, 0.07], [0, -60]);
  const eyesX = useTransform(p, [0.09, 0.13], ['-40vw', '0vw']);
  const handsX = useTransform(p, [0.14, 0.18], ['40vw', '0vw']);

  // Ink-hatch dissolve between cover and About: hatching rises and thickens, scenes swap underneath, then it thins away
  const hatchW = useTransform(p, [0.245, 0.276, 0.284, 0.312], [0, 6, 6, 0]); // never fully closes: both scenes show through the stripes
  const hatchRise = useTransform(p, [0.235, 0.275], [0, 130]);
  const hatchBg = useMotionTemplate`repeating-linear-gradient(90deg, var(--text) 0 ${hatchW}px, transparent ${hatchW}px 8px)`;
  const hatchMask = useMotionTemplate`linear-gradient(to top, #000 ${hatchRise}%, transparent calc(${hatchRise}% + 25%))`;
  const s1Opacity = useTransform(p, [0.279, 0.28], [1, 0]);
  const s2Opacity = useTransform(p, [0.279, 0.28], [0, 1]);

  // Scene 2: About — figure breaks out of a small frame, speed lines stream outward
  const s2X = useTransform(p, [0.52, 0.6], ['0vw', '-110vw']);
  const poseY = useTransform(p, [0.28, 0.52], ['4vh', '-1vh']);
  const raysScale = useTransform(p, [0.28, 0.4], [0.6, 1]);

  // Scene 3: community + writing swing in with a perspective tilt
  const s3X = useTransform(p, [0.52, 0.6], ['110vw', '0vw']);
  const stageTilt = useTransform(p, [0.52, 0.62], [-16, 0]);
  const writeY = useTransform(p, [0.62, 0.67], ['80vh', '0vh']);
  const writeTilt = useTransform(p, [0.62, 0.68], [14, 0]);
  const s3Out = useTransform(p, [0.74, 0.8], ['0vw', '-110vw']);

  // Scene 4: the door — slide in, then scrolling scrubs the climb clip; near its end the camera
  // dives into the yellow circle until its light fills the screen. All on scroll, so it can't be skipped past.
  const s4X = useTransform(p, [0.74, 0.8], ['110vw', '0vw']);
  const climb = useRef(null);
  const climbT = useTransform(p, [0.8, 0.95], [0, 1]);
  useMotionValueEvent(climbT, 'change', k => {
    const vid = climb.current;
    if (vid && vid.duration) vid.currentTime = k * (vid.duration - 0.05);
  });
  const dive = useTransform(p, [0.9, 0.985], [1, 9], { ease: v => v * v * v });

  const thumb = useTransform(p, [0, 1], ['0vh', '58vh']);
  // land where the projects have settled, not on the fade-in
  const toProjects = e => {
    e.preventDefault();
    const sec = document.getElementById('projects');
    glideTo(sec.offsetTop + PROJ_AT(1) * (sec.offsetHeight - window.innerHeight), reduce); // the finished desktop
  };

  return (
    <main className="cx-main">
      <Loader />
      <div ref={track} className="cx-track">
        <div className="cx-stage">
          {/* Hand-drawn "boil": frame lines wobble a little, a few times a second */}
          <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <filter id="cx-boil">
              <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="1" seed="1">
                {!reduce && <animate attributeName="seed" values="1;4;7;2" dur="0.8s" calcMode="discrete" repeatCount="indefinite" />}
              </feTurbulence>
              <feDisplacementMap in="SourceGraphic" scale="3" />
            </filter>
            <filter id="cx-rough">
              <feTurbulence type="fractalNoise" baseFrequency="0.01 0.12" numOctaves="2" seed="3" />
              <feDisplacementMap in="SourceGraphic" scale="18" />
            </filter>
          </svg>

          {/* Scene 1: cover */}
          <motion.div className="cx-scene cx-persp" style={{ opacity: s1Opacity }}>
            <Depth pt={pt} d={-8}>
            <Panel quad="0.6,1.5 99.4,0 100,97.5 0,100" className="cx-p1" style={{ scale: s1Scale, rotateX: s1Tilt, rotateY: s1Turn }}>
              <video className="cx-video" src="/comic-art/hero.mp4" poster="/comic-art/hero.webp" autoPlay={!reduce} muted loop playsInline
                aria-label="Naina coding on a laptop in a hoodie and headphones under a swirling starry night sky" />
              <motion.div className="cx-title" style={{ opacity: titleOpacity, y: titleY }}>
                <h1>Hi, I'm Naina.</h1>
                <span className="cx-title-sub">AI · Web3 · Full-Stack</span>
              </motion.div>
            </Panel>
            </Depth>

            <Depth pt={pt} d={16}>
            <motion.div className="cx-inset cx-inset-a" style={{ x: eyesX }}>
              <Panel quad="0,6 100,0 99,100 1,94"><div className="cx-drift"><Art src="/comic-art/eyes.webp" alt="" /></div></Panel>
            </motion.div>
            <motion.div className="cx-inset cx-inset-b" style={{ x: handsX }}>
              <Panel quad="2,0 100,3 98,97 0,100"><div className="cx-drift"><Art src="/comic-art/hands.webp" alt="" /></div></Panel>
            </motion.div>

            <Caption p={p} at={0.07} className="cx-c1">
              Building and shipping products at the intersection of <em>web3</em> and <em>AI</em>.
            </Caption>
            <Caption p={p} at={0.17} className="cx-c2">
              <a href="#projects" onClick={toProjects}>Check out my projects</a> or <Link to="/contact">reach out to chat!</Link>
            </Caption>
            </Depth>
          </motion.div>

          {/* Scene 2: About */}
          <motion.div className="cx-scene" style={{ opacity: s2Opacity, x: s2X }}>
            <Depth pt={pt} d={-14}>
            <motion.svg className="cx-rays" viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid slice" style={{ scale: raysScale }} aria-hidden="true">
              {Array.from({ length: 30 }, (_, i) => {
                const a = (i / 30) * Math.PI * 2 + 0.11;
                const r1 = 15 + (i % 3) * 3, r2 = 48;
                return <line key={i} pathLength="100" x1={Math.cos(a) * r1} y1={Math.sin(a) * r1} x2={Math.cos(a) * r2} y2={Math.sin(a) * r2} style={{ animationDelay: `${-(i * 0.37) % 2.4}s` }} />;
              })}
            </motion.svg>
            </Depth>

            <Depth pt={pt} d={7}>
            <Panel quad="3,0 100,2 97,100 0,98" className="cx-p2" />
            <motion.img className="cx-pose" src="/comic-art/pose.webp" alt="Naina holding a laptop under one arm, hand on her waist" style={{ y: poseY }} draggable="false" />
            </Depth>

            <Depth pt={pt} d={15}>
            <Caption p={p} at={0.32} className="cx-bio cx-b1">
              I'm a full-stack <em>AI engineer</em> building at the intersection of AI and web3, with a degree in AI &amp; Data Science (Mumbai University). Most of my work is on AI agents, fullstack products, and onchain systems. That covers protocol logic, backend infrastructure and the interfaces that tie it together.
            </Caption>
            <Caption p={p} at={0.37} className="cx-bio cx-kit">
              <span className="cx-kit-h">Things I know well</span>
              {skillGroups.map(g => (
                <span key={g.cat} className="cx-kit-row">
                  <b>{g.cat}</b>
                  <span className="cx-kit-tags">{g.items.map(t => <i key={t}>{t.replace(/ \(.*\)$/, '')}</i>)}</span>
                </span>
              ))}
              <span className="cx-kit-end">And what I don't know yet, I figure out.</span>
            </Caption>
            <Caption p={p} at={0.42} className="cx-quote">
              I build things that work, explain them clearly, and grow alongside people who are building too.
            </Caption>
            </Depth>
          </motion.div>

          {/* Scene 3: community + writing */}
          <motion.div className="cx-scene cx-persp" style={{ x: s3X }}>
            <motion.div className="cx-scene" style={{ x: s3Out }}>
              <Depth pt={pt} d={-7}>
              <Panel quad="0,2 99,0 100,97 1,100" className="cx-p3" style={{ rotateY: stageTilt }}>
                <div className="cx-drift"><Art src="/comic-art/stage.webp" alt="Naina speaking on stage to a room of developers with laptops" /></div>
              </Panel>
              </Depth>
              <Depth pt={pt} d={13}>
              <Caption p={p} at={0.6} className="cx-bio cx-b2">
                I also lead <em>Dev3Pack's India chapter</em>. Building keeps my community work grounded in what's actually hard, and the community keeps showing me what's worth building next.
              </Caption>

              <motion.div className="cx-p4-wrap" style={{ y: writeY, rotateX: writeTilt }}>
                <Panel quad="1,0 100,3 98,100 0,97" className="cx-p4">
                  <div className="cx-drift"><Art src="/comic-art/writing.webp" alt="Naina writing in a notebook at her desk at night" /></div>
                </Panel>
              </motion.div>
              <Caption p={p} at={0.67} className="cx-bio cx-b4">
                Sometimes I write about what I'm building and learning - <a href="https://nainaasachdev.substack.com/" target="_blank" rel="noopener noreferrer">nainaasachdev.substack.com</a>
              </Caption>
              </Depth>
            </motion.div>
          </motion.div>

          {/* Scene 4: the door */}
          <motion.div className="cx-scene" style={{ x: s4X }}>
            <Depth pt={pt} d={-6}>
            <motion.div className="cx-p5-wrap" style={{ scale: dive }}>
              <Panel quad="2,1 100,0 98,100 0,99" className="cx-p5">
                <video ref={climb} className="cx-video" src="/comic-art/climb.mp4" poster="/comic-art/portal.webp" muted playsInline preload="auto"
                  aria-label="Naina climbing stone steps toward a glowing yellow circular door" />
              </Panel>
            </motion.div>
            </Depth>
            <Depth pt={pt} d={12}>
            <Caption p={p} at={0.8} className="cx-c5">
              Next up: the things I've <em>built and shipped</em>.
            </Caption>
            </Depth>
          </motion.div>

          {/* Ink-hatch dissolve overlay */}
          <motion.div className="cx-hatch-wipe" style={{ backgroundImage: hatchBg, WebkitMaskImage: hatchMask, maskImage: hatchMask }} aria-hidden="true" />

          <div className="cx-progress" aria-hidden="true"><motion.span style={{ y: thumb }} /></div>
        </div>
      </div>
      <Projects reduce={reduce} pt={pt} />
      <Experience reduce={reduce} />
      <Talk reduce={reduce} />
    </main>
  );
}

// Projects: past the door. The light settles into an inked sky, a closed laptop rises from the clouds;
// click (or keep scrolling) and it opens onto a desktop of project folders. Scrolling dives into the screen
// until the wallpaper fills the view, then the Van Gogh sky leaks in from the top and bottom edges.
// The desktop is a full-viewport layer shrunk to SCREEN inside the lid, so at full zoom it is crisp, 1:1.
const SCREEN = 0.4;

// The painting blooms in circle by circle: [x%, y%, radius vw, scroll start]. Stars and swirls first, then
// fillers. The painting's middle is plain navy like the wallpaper, so circles may overreach into it unseen.
const BLOOMS = [
  [34, 20, 13, 0.72], [90, 10, 14, 0.735], [73, 86, 11, 0.745], [12, 13, 10, 0.75], [62, 10, 13, 0.76],
  [15, 90, 9, 0.765], [3, 8, 8, 0.77], [48, 6, 11, 0.78], [40, 93, 11, 0.785], [76, 6, 11, 0.79],
  [90, 91, 9, 0.795], [22, 4, 10, 0.8], [55, 97, 10, 0.805], [100, 24, 8, 0.81], [0, 25, 7, 0.81],
  [4, 94, 8, 0.815], [27, 99, 9, 0.82], [100, 95, 8, 0.825],
];
const bloomMask = (v, top) => BLOOMS.filter(b => (b[1] < 50) === top).map(([x, y, r, at]) => {
  const k = Math.min(1, Math.max(0, (v - at) / 0.07));
  const rad = r * (1 - (1 - k) ** 3) + 0.01; // ease-out, never exactly 0
  return `radial-gradient(circle ${rad.toFixed(2)}vw at ${x}% ${y}%, #000 82%, transparent 100%)`;
}).join(', ');

// Comic-only blurbs: the tagline after the hyphen in data.js titles is worked into the text here,
// so the main site's Projects page keeps its own wording. Projects not listed use data.js desc.
const BLURB = {
  Penumbra: 'A dark auction for illiquid tokens: sealed bids, private settlement. Won 4 tracks at ETHMumbai, incl. Overall Best Project.',
  Origami: 'Autonomous content: pick a niche once and it researches, scripts and publishes daily to X, YouTube and Instagram.',
  DropIn: 'Turns attention into instant rewards: creators and brands run on-chain giveaways via shareable DropLinks and QR claims.',
  MyOpini: 'Real-time on-chain quiz battles inside Farcaster, with live matchmaking and results settled on Base.',
  Zetta: 'A financial OS for AI agents: turns agent wallets on Base into P&L, runway and an economic leaderboard.',
  NabIt: 'An on-chain e-commerce platform: browse and buy items without leaving Farcaster.',
  SkinSight: 'A skincare advisor that analyses selfies for skin tone and acne and recommends products in real time.',
};

function Folder() {
  return (
    <svg className="cx-folder-ico" viewBox="0 0 64 50" aria-hidden="true">
      <path d="M3 9 Q3 5 7 5 H24 L29 10 H57 Q61 10 61 14 V43 Q61 47 57 47 H7 Q3 47 3 43 Z" />
      <path d="M3 18 H61" />
    </svg>
  );
}

// desktop menu-bar clock: the visitor's own local time
function Clock() {
  const fmt = () => {
    const d = new Date();
    return `${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}  ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  };
  const [now, setNow] = useState(fmt);
  useEffect(() => { const t = setInterval(() => setNow(fmt()), 10000); return () => clearInterval(t); }, []);
  return <span>{now}</span>;
}

// Projects scroll: 0.6 screen fading in over the held dive, then the scene. q (in 3-screen units) runs 0..1 for the
// laptop and desktop, then 1..1.4 for the experience/ folder: it pops in, the cursor opens it, cream spills out.
const PROJ_FADE = 60 / 480; // 60vh of the 480vh scroll
const PROJ_AT = q => PROJ_FADE + (q * 300) / 480; // scroll progress where the scene reaches q

function Projects({ reduce, pt }) {
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const fade = useTransform(scrollYProgress, [0.0075, PROJ_FADE], [0, 1]);
  const fadeClicks = useTransform(fade, v => (v > 0.5 ? 'auto' : 'none'));
  const scene = useTransform(scrollYProgress, v => Math.max(0, (v - PROJ_FADE) * 480 / 300));
  const smooth = useSpring(scene, { stiffness: 42, damping: 18, mass: 0.9, restDelta: 0.0005 });
  const q = reduce ? scene : smooth;

  const [lidOpen, setLidOpen] = useState(false);
  const [win, setWin] = useState(null);
  const [opened, setOpened] = useState(false);
  useMotionValueEvent(q, 'change', v => {
    if (v >= 0.42 && !lidOpen) setLidOpen(true); // nobody gets stuck: scrolling on opens it too
    setOpened(v >= 1.2);
  });
  useEffect(() => {
    if (win === null) return;
    const onKey = e => e.key === 'Escape' && setWin(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [win]);

  const skyScale = useTransform(q, [0, 0.18], [2.4, 1]);
  const capY = useTransform(q, [0.08, 0.2], ['0vh', '-36vh']);
  const capScale = useTransform(q, [0.08, 0.2], [1.35, 1]);
  const capFade = useTransform(q, [0.48, 0.56], [1, 0]);
  const rise = useTransform(q, [0.16, 0.3], ['75vh', '0vh']);
  const riseFade = useTransform(q, [0.16, 0.24], [0, 1]);
  const hint = useTransform(q, [0.26, 0.3], [0, 1]);
  const zoom = useTransform(q, [0.48, 0.7], [1, 1 / SCREEN], { ease: v => v * v * (3 - 2 * v) });
  const topMask = useTransform(q, v => bloomMask(v, true));
  const botMask = useTransform(q, v => bloomMask(v, false));
  // experience/: pops in, the cursor glides over and double-clicks it, then cream spills from it over everything
  const expFolder = useRef(null);
  const folderAt = () => {
    const r = expFolder.current?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height * 0.4] : [window.innerWidth / 2, window.innerHeight / 2];
  };
  const expPop = useTransform(q, [0.98, 1.04], [0, 1], { ease: v => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2 }); // overshoots a touch
  const glide = useTransform(q, [1.04, 1.18], [0, 1], { ease: v => v * v * (3 - 2 * v) });
  const cursorT = useTransform(glide, k => {
    const [fx, fy] = folderAt();
    const sx = window.innerWidth * 0.9, sy = window.innerHeight * 0.95;
    return `translate(${sx + (fx - sx) * k}px, ${sy + (fy - sy) * k - Math.sin(k * Math.PI) * 60}px)`;
  });
  const cursorOp = useTransform(q, [1.03, 1.05, 1.26, 1.3], [0, 1, 1, 0]);
  const spill = useTransform(q, [1.22, 1.37], [0, 1], { ease: v => v * v });
  const spillT = useTransform(spill, k => {
    const [fx, fy] = folderAt();
    return `translate(${fx}px, ${fy}px) translate(-50%, -50%) scale(${k})`;
  });
  const openExperience = () => {
    const sec = track.current;
    glideTo(sec.offsetTop + sec.offsetHeight - window.innerHeight * 0.8, reduce); // glides through the open and the spill, landing as the caption writes in
  };
  const pr = win === null ? null : projects[win];
  const lid = reduce ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 13 };

  return (
    <section id="projects" ref={track} className="cx-proj">
      <motion.div className="cx-proj-stage" style={{ opacity: fade, pointerEvents: fadeClicks }}>
        <Depth pt={pt} d={-8}>
          <motion.div className="cx-sky" style={{ scale: skyScale }}>
            <img className="cx-art" src="/comic-art/sky.webp" alt="" draggable="false" />
          </motion.div>
        </Depth>

        <motion.div className="cx-proj-cap" style={{ y: capY, scale: capScale, opacity: capFade }}>
          <Caption p={q} at={0.01} className="cx-c6"><h2>Check out my projects</h2></Caption>
        </motion.div>

        <motion.div className="cx-laptop" style={{ y: rise, opacity: riseFade, scale: zoom }}>
          <motion.div className="cx-lid" initial={false} animate={{ rotateX: lidOpen ? 0 : -87 }} transition={lid}>
            <div className="cx-screen">
              <motion.div className="cx-desktop" initial={false} animate={{ opacity: lidOpen ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.5, delay: lidOpen && !reduce ? 0.35 : 0 }}>
                {/* two copies: the top band pinned to the top edge, the bottom band raised clear of the nav */}
                <motion.img className="cx-vangogh cx-vg-top" src="/comic-art/vangogh.webp" alt="" draggable="false" style={{ WebkitMaskImage: topMask, maskImage: topMask }} />
                <motion.img className="cx-vangogh cx-vg-bot" src="/comic-art/vangogh.webp" alt="" draggable="false" style={{ WebkitMaskImage: botMask, maskImage: botMask }} />
                <div className="cx-menubar" aria-hidden={!lidOpen}>
                  <span className="cx-menubar-name">naina's desk</span>
                  <span className="cx-menubar-right"><Clock /><img src="/comic-art/me.webp" alt="Logged in as Naina" /></span>
                </div>
                <ul className="cx-icons">
                  {projects.map((p, i) => (
                    <li key={p.title}>
                      <button className="cx-icon" onClick={() => setWin(i)} tabIndex={lidOpen ? 0 : -1} aria-haspopup="dialog">
                        <Folder />
                        <span>{p.title.split(' - ')[0]}</span>
                      </button>
                    </li>
                  ))}
                  <motion.li style={{ scale: expPop, opacity: expPop }}>
                    <button ref={expFolder} className={`cx-icon cx-exp-folder${opened ? ' is-open' : ''}`} onClick={openExperience} tabIndex={lidOpen ? 0 : -1}>
                      <svg className="cx-folder-ico" viewBox="0 0 64 50" aria-hidden="true">
                        <path d="M3 9 Q3 5 7 5 H24 L29 10 H57 Q61 10 61 14 V43 Q61 47 57 47 H7 Q3 47 3 43 Z" />
                        <rect className="cx-exp-sheet" x="10" y="12" width="44" height="30" rx="2" />
                        <path className="cx-exp-flap" d="M3 20 H61 V43 Q61 47 57 47 H7 Q3 47 3 43 Z" />
                      </svg>
                      <span>experience/</span>
                    </button>
                  </motion.li>
                </ul>
              </motion.div>
            </div>
          </motion.div>
          <svg className="cx-deck" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">
            <path d="M6 0 H94 L100 11 Q100 14 97 14 H3 Q0 14 0 11 Z" />
            <path className="cx-keys" d="M12 3 H88 M10 6 H90 M8 9 H92 M42 11.6 H58" />
          </svg>
          {!lidOpen && (
            <button className="cx-lid-hit" onClick={() => setLidOpen(true)} aria-label="Open the laptop to see my projects" />
          )}
        </motion.div>

        {/* the auto-cursor and the cream that spills out of experience/ (both screen-space, above the zoomed laptop) */}
        <motion.svg className="cx-cursor" viewBox="0 0 24 24" style={{ transform: cursorT, opacity: cursorOp }} aria-hidden="true">
          <path d="M4 2 L4 19 L8.5 14.8 L11.6 21.5 L14.4 20.3 L11.3 13.7 L17.5 13.5 Z" />
        </motion.svg>
        {opened && !reduce && <span className="cx-clicks" style={{ left: folderAt()[0], top: folderAt()[1] }} aria-hidden="true"><i /><i /></span>}
        <motion.div className="cx-spill" style={{ transform: spillT }} aria-hidden="true" />

        <AnimatePresence>
          {!lidOpen && (
            <motion.div className="cx-open-hint" style={{ opacity: hint }} exit={{ opacity: 0 }} aria-hidden="true">
              <svg viewBox="0 0 60 40"><path d="M4 34 C 18 30, 34 22, 50 8 M50 8 L 40 9 M50 8 L 49 18" /></svg>
              <span>click to open</span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {pr && (
            <>
              <motion.div key="veil" className="cx-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setWin(null)} />
              <motion.div key="win" className="cx-window" role="dialog" aria-modal="true" aria-label={pr.title}
                initial={{ opacity: 0, scale: 0.6, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8, y: 10 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 26 }}>
                <div className="cx-window-bar">
                  <span>{p_name(pr)}</span>
                  <button onClick={() => setWin(null)} aria-label="Close" autoFocus>×</button>
                </div>
                <div className="cx-window-in" data-lenis-prevent>
                  <span className="cx-sheet-label">{pr.label}</span>
                  <h3>
                    {pr.demo || pr.github
                      ? <a className="cx-win-link" href={pr.demo || pr.github} target="_blank" rel="noopener noreferrer">{p_name(pr)} <span aria-hidden="true">↗</span></a>
                      : p_name(pr)}
                  </h3>
                  <p>{BLURB[p_name(pr)] || pr.desc}</p>
                  <div className="cx-card-tags">{pr.tech.map(t => <span key={t}>{t}</span>)}</div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

const p_name = pr => pr.title.split(' - ')[0];

// Experience: begins on the cream that spilled out of the experience/ folder at the end of Projects, so there is no seam.
// A caption says what she does now, the heading asks how she got here, she walks in pulling the roles behind her,
// sits down to work at them, and the photo collage slides up over it all.
// fairy dust over her while she swaps from pulling to sitting: [x %, y %, size vh, delay s], swirling top to bottom
const SPARKS = [[30, 6, 3.2, 0], [62, 12, 2, 0.05], [18, 24, 2.4, 0.1], [74, 30, 3.6, 0.12], [42, 34, 2, 0.16], [10, 46, 3, 0.2],
  [58, 48, 2.6, 0.24], [84, 56, 2, 0.28], [28, 60, 3.4, 0.3], [50, 70, 2.2, 0.36], [70, 78, 3, 0.4], [20, 84, 2, 0.44], [44, 92, 2.8, 0.48],
  [48, 18, 4, 0.08], [86, 20, 2.2, 0.14], [24, 40, 1.8, 0.18], [66, 40, 4.2, 0.22], [38, 54, 3.8, 0.27], [12, 70, 2.6, 0.34], [82, 88, 2.4, 0.46]];

// shortcut: placeholder panels until the real photos arrive; add src (image) or video (muted clip) per item then.
// One layout across the whole page, framing the wins in the middle: [left %, top %, width %, height %, tilt deg]
// of the section. The two sides are deliberately different shapes. ORDER hops around the page as one sequence;
// the photos leave in exactly the reverse order.
const SLOTS = [
  [3, 8, 13, 26, -2], [17, 13, 9, 17, 2], [2, 40, 10, 22, 1.5], [13, 36, 13, 30, -1], [5, 70, 16, 20, 1],
  [75, 6, 10, 20, 1.5], [86, 10, 12, 28, -2], [74, 31, 14, 24, -1], [89, 42, 9, 18, 2], [78, 60, 15, 28, 1],
];
const PHOTOS = SLOTS.map(() => ({}));
const ORDER = [6, 1, 9, 3, 5, 0, 8, 2, 7, 4];

// frames always drawn; photos pop in one by one, hold, then leave last-in first-out, on a loop while on screen
function PhotoCollage({ reduce, children }) {
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.3 });
  const n = ORDER.length, HOLD = 5;
  const [t, setT] = useState(0); // 0..n filling, n..n+HOLD holding, then emptying, then a short empty pause
  useEffect(() => {
    if (reduce || !inView) return;
    const id = setInterval(() => setT(v => (v + 1) % (2 * n + HOLD + 2)), 420);
    return () => clearInterval(id);
  }, [reduce, inView, n]);
  const shown = reduce ? n : t <= n ? t : t <= n + HOLD ? n : Math.max(0, 2 * n + HOLD - t);
  const on = new Set(ORDER.slice(0, shown));
  return (
    <div ref={ref} className="cx-collage-in" aria-label="Photos and wins">
      <div className="cx-photos">
        {SLOTS.map(([x, y, w, h, r], i) => {
          const ph = PHOTOS[i];
          return (
            <figure key={i} className={`cx-photo${on.has(i) ? ' is-on' : ''}`}
              style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, rotate: `${r}deg` }}>
              <div className="cx-photo-in">
                {ph.video ? <video src={ph.video} muted autoPlay loop playsInline />
                  : ph.src ? <img src={ph.src} alt={ph.note || ''} loading="lazy" draggable="false" />
                  : <span className="cx-photo-empty">photo</span>}
              </div>
            </figure>
          );
        })}
      </div>
      {children}
    </div>
  );
}

// wins: the whole line is the link when there is proof
const WINS = [
  ['Organized a Career Fair inside Devcon 8 as a community-led session, 500+ participants', 'https://x.com/nainasachdev11/status/2120886375063093301'],
  ['Agentic Hub co-organizer: ran a workshop and a roundtable on AI agents & UPI payments', 'https://x.com/nainasachdev11/status/2120810045579436519'],
  ['Guest speaker at the Farcaster Agentic Bootcamp by UrbeETH, a workshop for 120+ participants', 'https://youtu.be/o2ckF8nPrB8?t=812'],
  ['Leaders & Builders AI residency: one of 10 teams selected nationwide'],
  ['ETHMumbai Hackathon, 4-track winner: Overall Best Project, Best Privacy, Best Privacy on Base, ENS', 'https://devfolio.co/projects/penumbra-4c99'],
  ['ETHMumbai speaker: onboarding developers from web2 to web3', 'https://x.com/nainasachdev11/status/2032138667922440376'],
  ['Uniswap Hook Incubator 8: built custom Uniswap v4 hooks with advanced Solidity developers'],
  ['SheFi Season 13 Scholar: awarded a scholarship to a global women-led web3 cohort'],
  ['Won the Invictus Hackathon', 'https://drive.google.com/file/d/10xHqg5RZ2oI1Qma-Ce10UKVhKqYIAEZR/view?usp=sharing'],
  ['Chairperson of the ISTE chapter at VESIT', 'https://drive.google.com/file/d/1RyM2OEd8cMKW8FZ7I8tKsaK409M3_4GR/view?usp=sharing'],
];

function Win({ e, at, text, href }) {
  const op = useTransform(e, [at, at + 0.025], [0, 1]);
  const x = useTransform(e, [at, at + 0.025], ['2vw', '0vw']);
  return (
    <motion.li style={{ opacity: op, x }}>
      {href
        ? <a href={href} target="_blank" rel="noopener noreferrer"><span>{text}</span> <i aria-hidden="true">↗</i></a>
        : <span>{text}</span>}
    </motion.li>
  );
}

function Experience({ reduce }) {
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 42, damping: 18, mass: 0.9, restDelta: 0.0005 });
  const e = reduce ? scrollYProgress : smooth;
  // hidden (and click-through) until it pins over the cream that finished the projects scene
  const shown = useTransform(scrollYProgress, v => (v > 0 ? 1 : 0));
  const shownClicks = useTransform(shown, v => (v ? 'auto' : 'none'));
  // the sit-down plays in time once reached (scrubbing it to the wheel made it step)
  const [seated, setSeated] = useState(false);
  useMotionValueEvent(e, 'change', v => setSeated(v > 0.52));

  // 1. now: a caption at the bottom-left, staying until she pulls the list in
  const nowOut = useTransform(e, [0.374, 0.46], [1, 0]);
  // she leans out from behind the left edge as the caption writes in, then slips back when the heading arrives
  const peekX = useTransform(e, [0, 0.05, 0.14, 0.19], ['-105%', '0%', '0%', '-105%']);
  // 2. heading, then 3. the list crashes in from the right and shoves it out
  const headIn = useTransform(e, [0.157, 0.241], [0, 1]);
  const headScale = useTransform(e, [0.157, 0.241], [1.25, 1]);
  const listX = useTransform(e, [0.29, 0.519], [105, 0], { ease: v => 1 - (1 - v) ** 2 });
  // the list's left edge meets the heading's text at listX = 59vw: pushed 1:1, then flung off
  // contact = where the centred list's left edge (at its resting x of 0) would need to be shifted to meet the text
  const shove = v => {
    const W = window.innerWidth, front = W >= 1100 ? 7 + (0.42 * window.innerHeight * 381 / 748 / W) * 85 : 0; // tow line + her body ahead of the list
    const c = 50 + (Math.min(832, W * 0.84) / 2 / W) * 100 - 31 + front; // heading text ends ~69vw ("But how did / we get here?"); re-measure if it changes
    return Math.min(0, v - c) - Math.max(0, c - v) ** 2 / c; // flung a full screen-width clear
  };
  const headX = useTransform(listX, v => `${shove(v)}vw`);
  const headRot = useTransform(listX, v => shove(v) * 0.08);
  const listXvw = useTransform(listX, v => `${v}vw`);
  // she walks in ahead of the list, towing it by its middle divider; once it stops she sits down to work at it (.is-seated)
  // 4. the collage is its own paper layer sliding up over the list, which stays put and sinks back a little
  const slide = useTransform(e, [0.603, 0.748], [0, 1], { ease: v => v * v * (3 - 2 * v) });
  const listY = useTransform(slide, v => `${-8 * v}vh`);
  const listDim = useTransform(slide, [0, 1], [1, 0.55]);
  const collageY = useTransform(slide, v => `${100 * (1 - v)}vh`);

  return (
    <section ref={track} className="cx-exp" aria-label="Experience">
      <motion.div className="cx-exp-stage" style={{ opacity: shown, pointerEvents: shownClicks }}>
        <motion.img className="cx-peek" src="/comic-art/peek.webp" alt="" draggable="false" style={{ x: peekX }} />
        <motion.div className="cx-now" style={{ opacity: nowOut }}>
          <Caption p={e} at={0.02} className="cx-bio cx-now-cap">
            Currently freelancing as an <em>AI Engineer</em><br />and leading <em>Dev3Pack India</em>.
          </Caption>
        </motion.div>

        <motion.div className="cx-exp-head" style={{ opacity: headIn, scale: headScale, x: headX, rotate: headRot }}>
          <h2>But how did<br />we get here?</h2>
          <span>(my experience)</span>
        </motion.div>

        <motion.ol className="cx-exp-list" style={{ x: listXvw, y: listY, opacity: listDim }}>
          {experiences.map((x, i) => (
            <ExpRow key={x.title + x.org} x={x} e={e} at={0.302 + i * 0.019}>
              {i === 2 && (
                <div className={`cx-desk${seated ? ' is-seated' : ''}`} aria-hidden="true">
                  <span className="cx-tow" />
                  <img className="cx-pull" src="/comic-art/pull.webp" alt="" draggable="false" />
                  <div className="cx-sit">
                    <img src="/comic-art/sit.webp" alt="" draggable="false" />
                    <span className="cx-glow" />
                    {/* sun and moon take turns, spinning like the old theme toggle: day, night, day... still coding */}
                    <span className="cx-daynight">
                      <span className="cx-dn-orb">
                        <svg className="cx-dn-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
                        <svg className="cx-dn-moon" viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" /></svg>
                      </span>
                    </span>
                  </div>
                  {seated && (
                    <span className="cx-sparkle">
                      {SPARKS.map(([x, y, size, delay], i) => (
                        <svg key={i} viewBox="0 0 24 24" style={{ left: `${x}%`, top: `${y}%`, width: `${size}vh`, animationDelay: `${delay}s` }}>
                          <path d="M12 1C12.8 8 16 11.2 23 12 16 12.8 12.8 16 12 23 11.2 16 8 12.8 1 12 8 11.2 11.2 8 12 1Z" />
                        </svg>
                      ))}
                    </span>
                  )}
                </div>
              )}
            </ExpRow>
          ))}
        </motion.ol>

        <motion.div className="cx-collage" style={{ y: collageY }}>
          <PhotoCollage reduce={reduce}>
          <div className="cx-wins">
            <h2>What else I've been up to</h2>
            <span className="cx-wins-sub">(wins, recognitions &amp; achievements)</span>
            <ul>
              {WINS.map(([text, href], i) => <Win key={text} e={e} at={0.76 + i * 0.014} text={text} href={href} />)}
            </ul>
          </div>
          </PhotoCollage>
        </motion.div>
      </motion.div>
    </section>
  );
}

// The ending: navy ink floods up over the wins, the "I ..." lines stack in, then "Let's talk." and the socials
const TALK = [['build', 'AI agents'], ['design', 'interfaces'], ['ship', 'onchain'], ['grow', 'communities']];
const TALK_AT = [...TALK.map((_, i) => 0.18 + i * 0.11), 0.66]; // last one: the lines clear for "Let's talk."
const EASE = [0.22, 1, 0.36, 1];

function Talk({ reduce }) {
  const track = useRef(null);
  const { scrollYProgress } = useScroll({ target: track, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 42, damping: 18, mass: 0.9, restDelta: 0.0005 });
  const e = reduce ? scrollYProgress : smooth;
  const flood = useTransform(e, [0.02, 0.15], ['circle(0% at 50% 100%)', 'circle(150% at 50% 100%)']);
  // steps play in time once reached, so a stop mid-scroll never leaves a line half in
  const [step, setStep] = useState(0);
  useMotionValueEvent(e, 'change', v => setStep(TALK_AT.filter(t => v >= t).length));
  const done = step > TALK.length;
  const t = d => ({ duration: reduce ? 0 : d, ease: EASE });

  return (
    <section ref={track} className="cx-talk" aria-label="Contact">
      <motion.div className="cx-talk-stage" style={{ clipPath: flood }}>
        <div className="cx-talk-lines" aria-hidden={done}>
          {TALK.map(([verb, rest], i) => (
            <motion.p key={verb} className="cx-talk-line" initial={false} transition={t(0.55)}
              animate={done ? { opacity: 0, y: -40, scale: 0.96 } : step > i ? { opacity: step === i + 1 ? 1 : 0.32, y: 0, scale: 1 } : { opacity: 0, y: 50, scale: 1.12 }}>
              I <em>{verb}</em> {rest}.
            </motion.p>
          ))}
        </div>
        <motion.div className="cx-talk-end" initial={false} animate={{ opacity: done ? 1 : 0, y: done ? 0 : 40 }} transition={t(0.6)}
          style={{ pointerEvents: done ? 'auto' : 'none' }} aria-hidden={!done}>
          <span className="cx-talk-eyebrow">Get in touch</span>
          <h2>Let's talk.</h2>
          <p>Hiring, or building something in AI or web3? I'm open to full-time roles, freelance projects and collaborations. Always happy to chat.</p>
          <ul>
            {contactItems.map((c, i) => (
              <motion.li key={c.platform} initial={false} animate={{ opacity: done ? 1 : 0, x: done ? 0 : -24 }} transition={{ ...t(0.5), delay: done && !reduce ? 0.25 + i * 0.07 : 0 }}>
                <a href={c.href} {...(c.href.startsWith('mailto') ? {} : { target: '_blank', rel: 'noopener noreferrer' })} tabIndex={done ? 0 : -1}>
                  <span>{c.platform}</span><b>{c.handle}</b><i aria-hidden="true">→</i>
                </a>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      </motion.div>
    </section>
  );
}

function ExpRow({ x, e, at, children }) {
  const line = useTransform(e, [at, at + 0.02], [0, 1]);
  const text = useTransform(e, [at + 0.008, at + 0.026], [0, 1]);
  const textX = useTransform(text, [0, 1], ['2vw', '0vw']);
  return (
    <li className="cx-exp-row">
      <motion.span className="cx-exp-rule" style={{ scaleX: line }} />
      <motion.div className="cx-exp-cells" style={{ opacity: text, x: textX }}>
        <span className="cx-exp-date">{x.label}</span>
        <div>
          <span className="cx-exp-role"><strong>{x.title}</strong> · {x.org}</span>
          <span className="cx-exp-desc">{x.desc}</span>
        </div>
      </motion.div>
      {children}
    </li>
  );
}
