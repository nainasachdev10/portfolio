import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { skillGroups } from '../data';

// A 4x4 dot glyph per card, read row by row ('1' = dot). Cycles if more groups are added.
const GLYPHS = ['0001001101111111', '1111100110011111', '1010010110100101', '0011001111001100'];

const Glyph = ({ bits }) => (
  <svg className="sk-glyph" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    {[...bits].map((b, i) => b === '1' && <rect key={i} x={(i % 4) * 5} y={Math.floor(i / 4) * 5} width="3" height="3" />)}
  </svg>
);

// Equal cut-corner boxes, one per category; lists over 10 tools split into two columns.
export default function Skills() {
  const reduce = useReducedMotion();
  return (
    <main>
      <section className="section-wrap page-fit">
        <div className="section-inner sk">
          <span className="lbl lbl-light">What I Build With</span>
          <h2 className="s-heading s-heading-light">Skills</h2>
          <div className="sk-grid">
            {skillGroups.map((g, i) => (
              <motion.div key={g.cat} className="sk-card"
                initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.15 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}>
                <div className="sk-top">
                  <h3 className="sk-cat">{g.cat}</h3>
                  <Glyph bits={GLYPHS[i % GLYPHS.length]} />
                </div>
                <ul className={g.items.length > 10 ? 'sk-items sk-items--2' : 'sk-items'}>
                  {g.items.map(s => <li key={s}>{s}</li>)}
                </ul>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
