import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { experiences, achievements } from '../data';

const ExtArrow = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>
  </svg>
);

const ease = [0.22, 1, 0.36, 1];

// Experience and "what else" side by side, both as light-ruled lists.
export default function Experience() {
  const reduce = useReducedMotion();
  const enter = (i) => ({
    initial: reduce ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6, delay: 0.15 + i * 0.06, ease },
  });

  return (
    <main>
      <section className="section-wrap page-fit">
        <div className="section-inner xp-cols">
          <div>
            <span className="lbl lbl-light">My Journey</span>
            <h2 className="s-heading s-heading-light xp-head">Experience</h2>
            <ol className="xp-list">
              {experiences.map((exp, i) => (
                <motion.li key={exp.org} className="xp-row" {...enter(i)}>
                  <p className="xp-when">{exp.label}</p>
                  <h3 className="xp-role">{exp.org} <span className="xp-sep">|</span> {exp.title}</h3>
                  <p className="xp-desc">{exp.desc}</p>
                </motion.li>
              ))}
            </ol>
          </div>

          <div>
            <span className="lbl lbl-light">Wins, Recognitions & Achievements</span>
            <h2 className="s-heading s-heading-light xp-head">What else I've been up to</h2>
            <ol className="xp-list">
              {achievements.map((item, i) => (
                <motion.li key={item.title} className="xp-row" {...enter(i)}>
                  <h3 className="xp-role">
                    {item.href ? (
                      <a className="xp-link" href={item.href} target="_blank" rel="noopener noreferrer">
                        {item.title} <ExtArrow />
                      </a>
                    ) : item.title}
                    {item.bracket && (
                      <a className="xp-tag" href={item.bracket.href} target="_blank" rel="noopener noreferrer">
                        {item.bracket.label} <ExtArrow />
                      </a>
                    )}
                  </h3>
                  <p className="xp-desc">{item.desc}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}
