// AgriConnect wordmark. Uses the company name exactly as it already appears
// in the product ("AgriConnect", market tag "PK"); the mark is the same stroke
// wheat icon used across the UI, so no new identity is introduced.
//   variant="light"  → for dark green backgrounds (navbar, footer, admin sidebar)
//   variant="dark"   → for white / pale backgrounds
import Icon from './Icon';
import T from '../../theme';

export default function Logo({ variant = 'dark', size = 'md', showTag = true }) {
  const light = variant === 'light';
  const s = size === 'lg' ? { box: 40, icon: 22, font: 21 } : size === 'sm' ? { box: 28, icon: 16, font: 15 } : { box: 34, icon: 19, font: 18 };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, lineHeight: 1 }}>
      <span
        aria-hidden="true"
        style={{
          width: s.box, height: s.box, borderRadius: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          background: light ? 'rgba(255,255,255,0.08)' : T.green,
          border: light ? '1px solid rgba(255,255,255,0.22)' : 'none',
          color: light ? '#E4D49D' : '#E4D49D',
        }}
      >
        <Icon name="wheat" size={s.icon} strokeWidth={1.9} />
      </span>
      <span style={{ fontSize: s.font, fontWeight: 600, letterSpacing: '-0.02em', color: light ? '#fff' : T.green }}>
        AgriConnect
        {showTag && <span style={{ marginLeft: 6, fontSize: Math.round(s.font * 0.6), fontWeight: 600, letterSpacing: '0.06em', color: light ? T.gold : T.goldText }}>PK</span>}
      </span>
    </span>
  );
}
