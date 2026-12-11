import { useNavigate } from 'react-router-dom';
import { formatUnit, listingDisplay, fmtNum } from '../lib/units';
import T from '../theme';
import { Badge, Stars, SafeImage } from './ui';
import Icon from './ui/Icon';
import { BADGE_TYPE } from './ui/statusColors';

// Quality specs that matter at a glance when comparing rice listings.
const SPECS = [
  ['moisture', 'Moisture', '%'],
  ['length', 'Grain length', ' mm'],
  ['broken', 'Broken', '%'],
];

export default function ProductCard({ product: p }) {
  const navigate = useNavigate();
  const open = () => navigate(`/product/${p.id}`);
  const specs = SPECS.filter(([k]) => p.metrics?.[k] != null);
  const city = (p.location || '').split(',')[0];
  const d = listingDisplay(p);
  const sub = [p.variety, p.stage].filter(Boolean).join(' · ');

  return (
    <div
      onClick={open}
      role="link"
      tabIndex={0}
      aria-label={`${p.name}, ${p.location}`}
      onKeyDown={e => { if (e.key === 'Enter') open(); }}
      className="ac-card-click"
      style={{ background: T.white, borderRadius: T.radiusLg, border: `1px solid ${T.border}`, overflow: 'hidden', boxShadow: T.shadow, display: 'flex', flexDirection: 'column' }}
    >
      <div style={{ position: 'relative' }}>
        <SafeImage src={p.images?.[0]} alt={p.name} height={150} />
        {p.sellerVerified && (
          <span style={{ position: 'absolute', top: 10, left: 10, background: '#fff', border: `1px solid ${T.successBorder}`, color: T.tealText, fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Icon name="verified" size={13} /> Verified seller
          </span>
        )}
        {p.badge && <div style={{ position: 'absolute', top: 10, right: 10 }}><Badge label={p.badge} type={BADGE_TYPE[p.badge] || 'gray'} /></div>}
      </div>

      <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 600, color: T.text, lineHeight: 1.3 }}>{p.name}</div>
          {sub && <div style={{ fontSize: 13, color: T.muted, marginTop: 2 }}>{sub}</div>}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <span className="ac-num" style={{ fontSize: 20, fontWeight: 600, color: T.green }}>₨{fmtNum(d.price, d.converted ? 2 : 4)}</span>
            <span style={{ fontSize: 13, color: T.muted }}>{' '}/ {formatUnit(d.unit)}</span>
          </div>
          <span style={{ fontSize: 13, color: T.muted }}>{fmtNum(d.qty)} {formatUnit(d.unit)} available</span>
        </div>
        {d.original && (
          <div style={{ fontSize: 12, color: T.muted, marginTop: -4 }}>
            Seller lists: ₨{fmtNum(d.original.price, 4)} / {formatUnit(d.original.unit)} · {fmtNum(d.original.qty)} {formatUnit(d.original.unit)}
          </div>
        )}

        {specs.length > 0 ? (
          <dl style={{ display: 'grid', gridTemplateColumns: `repeat(${specs.length}, 1fr)`, gap: 8, margin: 0, padding: '8px 10px', background: T.surface, borderRadius: T.radius }}>
            {specs.map(([k, label, unit]) => (
              <div key={k}>
                <dt style={{ fontSize: 12, color: T.muted }}>{label}</dt>
                <dd style={{ margin: 0, fontSize: 14, fontWeight: 600, color: T.text }}><span className="ac-num">{p.metrics[k]}{unit}</span></dd>
              </div>
            ))}
          </dl>
        ) : (
          <div style={{ fontSize: 13, color: T.muted, padding: '8px 10px', background: T.surface, borderRadius: T.radius }}>Quality details not provided</div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: `1px solid ${T.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: T.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.seller}</div>
            {city && <div style={{ fontSize: 12, color: T.muted }}><Icon name="pin" size={13} /> {city}</div>}
          </div>
          <Stars rating={p.sellerRating} />
        </div>
      </div>
    </div>
  );
}
