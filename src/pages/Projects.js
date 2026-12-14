import React from 'react';
import { projects } from '../data';

const MAX_TAGS = 3;

const Arrow = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>
  </svg>
);

// The whole card is one link: the live site if there is one, otherwise the repo.
function ProjCard({ project }) {
  const href = project.demo || project.github;
  const extraTags = project.tech.length - MAX_TAGS;
  // Keep the arrow on the same line as the title's last word.
  const cut = project.title.lastIndexOf(' ') + 1;
  const head = project.title.slice(0, cut), last = project.title.slice(cut);
  const Tag = href ? 'a' : 'article';
  const linkProps = href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {};

  return (
    <Tag className="pcard pcard--open" {...linkProps}>
      <div className="pcard-text">
        <h3 className="pcard-title">
          {head}<span className="pcard-last">{last}{href && <span className="pcard-arrow"><Arrow /></span>}</span>
        </h3>
        <p className="pcard-desc" title={project.desc}>{project.desc}</p>
        <div className="pcard-tags">
          {project.tech.slice(0, MAX_TAGS).map(tag => <span key={tag} className="pcard-tag">{tag}</span>)}
          {extraTags > 0 && <span className="pcard-tag pcard-tag--more" title={project.tech.slice(MAX_TAGS).join(', ')}>+{extraTags}</span>}
        </div>
      </div>
    </Tag>
  );
}

export default function Projects() {
  return (
    <main>
      <section className="section-wrap page-fit">
        <div className="section-inner proj-inner">
          <div className="proj-head">
            <div>
              <span className="lbl lbl-light">My Work</span>
              <h2 className="s-heading s-heading-light">
                Things I've built
              </h2>
            </div>
            <a className="proj-all" href="https://github.com/nainasachdev10" target="_blank" rel="noopener noreferrer">
              All on GitHub <span className="proj-all-icon"><Arrow /></span>
            </a>
          </div>

          <div className="proj-grid">
            {projects.map((p) => <ProjCard key={p.title} project={p} />)}
          </div>
        </div>
      </section>
    </main>
  );
}
