import T from '../../theme';
import Icon from './Icon';
import { Card, Btn } from './index';
import { PanelTitle } from './PortalLayout';

// The one "Action required" panel used by every portal. Items are plain
// { key, icon, text, cta, go } objects built from data the portal already loaded;
// the panel itself never fetches anything.
export default function ActionRequired({ items = [], title = 'Action required', emptyText = 'Nothing is waiting on you right now.', style }) {
  const count = items.length;
  return (
    <section aria-label={title} style={{ marginBottom: 20, ...style }}>
    <Card>
      <PanelTitle>
        {title}
        {count > 0 && <span aria-label={`${count} item${count > 1 ? 's' : ''}`} style={{ marginLeft: 10, background: T.warnBg || '#FBF4E3', color: T.warnText, borderRadius: 999, padding: '2px 9px', fontSize: 12, fontWeight: 700, verticalAlign: 'middle' }}>{count}</span>}
      </PanelTitle>
      {count === 0
        ? <div style={{ fontSize: 14, color: T.muted }}><Icon name="success" size="md" color={T.teal} /> {emptyText}</div>
        : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map(a => (
              <li key={a.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.border}`, flexWrap: 'wrap' }}>
                <Icon name={a.icon || 'pending'} size="md" color={T.warnText} />
                <span style={{ flex: '1 1 200px', fontSize: 14 }}>{a.text}</span>
                <Btn size="sm" variant="secondary" onClick={a.go}>{a.cta}</Btn>
              </li>
            ))}
          </ul>
        )}
    </Card>
    </section>
  );
}
