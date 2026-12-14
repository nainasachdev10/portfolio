import React, { useState, useEffect } from 'react';
import { RoughNotation } from 'react-rough-notation';
import { useTheme } from '../App';

export default function About() {
  const { theme } = useTheme();
  const [showBracket, setShowBracket] = useState(false);
  const accentColor = theme === 'dark' ? '#659BB9' : '#536878';

  useEffect(() => {
    const t = setTimeout(() => setShowBracket(true), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <main>
      <section className="section-wrap" style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div className="section-inner">
          <span className="lbl lbl-light">Background</span>
          <h2 className="s-heading s-heading-light">About</h2>

          <div className="about-flex">
            <div className="about-photo-col">
              <div className="about-photo-ring">
                <img src="/image.png" alt="Naina Sachdev" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: '0.2rem', fontFamily: "'Space Grotesk',sans-serif" }}>
                  Naina Sachdev
                </p>
                <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Full-Stack · Web3 · AI
                </p>
              </div>
            </div>

            <div className="about-bio-col">
              <RoughNotation type="bracket" brackets={['left', 'right']}
                show={showBracket} color={accentColor} strokeWidth={1.8} animationDuration={900} padding={8}>
                <div style={{ padding: '0.25rem 0' }}>
                  <p style={{ fontSize: '0.95rem', lineHeight: 1.9, marginBottom: '1.25rem', color: 'var(--text)' }}>I'm a full-stack AI engineer building at the intersection of AI and web3, with a degree in AI &amp; Data Science (Mumbai University). Most of my work is on AI agents and onchain systems: multi-agent workflows, agents that can transact and pay, and the products built around them. That covers protocol logic, backend infrastructure and the interfaces that tie it together.</p>
                  <p style={{ fontSize: '0.95rem', lineHeight: 1.9, marginBottom: '1.25rem', color: 'var(--text)' }}>I also lead Dev3Pack's India chapter. I run hackathons, build stations and meetups, and bring more women and student developers into the space. Building keeps my community work grounded in what's actually hard, and the community keeps showing me what's worth building next.</p>
                  <p style={{ fontSize: '0.95rem', lineHeight: 1.9, marginBottom: '1.25rem', color: 'var(--text)' }}>I build things that work, explain them clearly, and grow alongside people who are building too.</p>
                  <p style={{ fontSize: '0.95rem', lineHeight: 1.9, color: 'var(--text)' }}>Sometimes I write about what I'm building and learning - <a href="https://nainaasachdev.substack.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>nainaasachdev.substack.com</a></p>
                </div>
              </RoughNotation>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
