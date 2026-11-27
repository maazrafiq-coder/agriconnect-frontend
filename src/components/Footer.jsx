import { Link } from 'react-router-dom';
import T from '../theme';
import { Logo } from './ui';

const COLUMNS = [
  ['Marketplace', [['/marketplace', 'Browse listings'], ['/marketplace?category=rice', 'Rice'], ['/marketplace?category=paddy', 'Paddy'], ['/marketplace?category=wheat', 'Wheat'], ['/seller', 'Post a listing']]],
  ['Services',    [['/testing', 'Laboratory testing'], ['/transport', 'Transport'], ['/warehouse', 'Warehousing']]],
  ['Support',     [['/help', 'Help centre'], ['/disputes', 'Dispute resolution'], ['/contact', 'Contact us'], ['/terms', 'Terms of use']]],
];

export default function Footer() {
  return (
    <footer style={{ background: '#10291D', padding: '48px 20px 24px', color: '#fff' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px,1.4fr) repeat(3,minmax(140px,1fr))', gap: 32, marginBottom: 36 }} className="ac-footer-grid">
          <div>
            <Logo variant="light" />
            <p style={{ fontSize: 14, lineHeight: 1.7, color: 'rgba(255,255,255,0.72)', margin: '14px 0 0', maxWidth: 320 }}>
              Pakistan's agricultural commodities marketplace for buyers, millers, traders and exporters.
            </p>
          </div>
          {COLUMNS.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <div style={{ color: T.gold, fontWeight: 600, fontSize: 13, marginBottom: 12, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{title}</div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {links.map(([path, label]) => (
                  <li key={label} style={{ marginBottom: 9 }}>
                    <Link to={path} className="ac-footer-link" style={{ fontSize: 14, color: 'rgba(255,255,255,0.78)', textDecoration: 'none' }}>{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>
          <span>© {new Date().getFullYear()} AgriConnect Pakistan. All rights reserved.</span>
          <span>Lahore, Punjab</span>
        </div>
      </div>
    </footer>
  );
}
