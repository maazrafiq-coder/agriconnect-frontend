import { Link } from 'react-router-dom';
import T from '../theme';
import { Logo } from './ui';
import { useCms } from '../lib/cms';

// Paths stay in code (not editable); titles and link labels come from the CMS (built-in text as fallback).
const COLUMNS = [
  ['marketplace', ['/marketplace', '/marketplace?category=rice', '/marketplace?category=paddy', '/marketplace?category=wheat', '/seller']],
  ['services',    ['/testing', '/transport', '/warehouse']],
  ['support',     ['/help', '/disputes', '/contact', '/terms']],
];

export default function Footer() {
  const c = useCms('footer');
  return (
    <footer style={{ background: '#10291D', padding: '48px 20px 24px', color: '#fff' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px,1.4fr) repeat(3,minmax(140px,1fr))', gap: 32, marginBottom: 36 }} className="ac-footer-grid">
          <div>
            <Logo variant="light" />
            <p style={{ fontSize: 14, lineHeight: 1.7, color: 'rgba(255,255,255,0.72)', margin: '14px 0 0', maxWidth: 320 }}>
              {c('tagline')}
            </p>
          </div>
          {COLUMNS.map(([id, paths]) => { const title = c(`col.${id}.title`); return (
            <nav key={id} aria-label={title}>
              <div style={{ color: T.gold, fontWeight: 600, fontSize: 13, marginBottom: 12, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{title}</div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {paths.map((path, i) => { const label = c(`col.${id}.${i + 1}`); return (
                  <li key={path} style={{ marginBottom: 9 }}>
                    <Link to={path} className="ac-footer-link" style={{ fontSize: 14, color: 'rgba(255,255,255,0.78)', textDecoration: 'none' }}>{label}</Link>
                  </li>
                ); })}
              </ul>
            </nav>
          ); })}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>
          <span>© {new Date().getFullYear()} AgriConnect Pakistan. All rights reserved.</span>
          <span>{c('location')}</span>
        </div>
      </div>
    </footer>
  );
}
