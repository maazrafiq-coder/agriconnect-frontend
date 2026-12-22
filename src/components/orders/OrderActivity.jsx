// The order's activity trail (Milestone 5): every recorded step, oldest first, each with its own date and time
// and a clear Completed / Pending / Rejected state. Entries come from the server, which builds them only from
// records that really exist (nothing is generated here) and applies what each person may see.
import { useEffect, useState, useCallback } from 'react';
import { Btn, LoadingState } from '../ui';
import Icon from '../ui/Icon';
import T from '../../theme';
import { apiGetOrderActivity } from '../../lib/api';
import { OUTCOME, AREA_LABEL, activityStamp, filterActivity, activityAreas } from '../../lib/orderActivity';

export default function OrderActivity({ orderId }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState(null);
  const [area, setArea] = useState('all');

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiGetOrderActivity(orderId);
      setEvents(Array.isArray(res?.events) ? res.events : []);
    } catch (e) {
      setEvents([]);
      setError(e?.message || 'Could not load the activity trail.');
    }
  }, [orderId]);
  useEffect(() => { load(); }, [load]);

  if (events === null) return <LoadingState label="Loading activity…" />;
  if (error) {
    return (
      <div role="alert" style={{ color: T.danger, fontSize: 13 }}>
        {error} <Btn variant="ghost" size="sm" onClick={load}>Try again</Btn>
      </div>
    );
  }
  if (events.length === 0) return <span style={{ color: T.muted, fontSize: 13 }}>No activity has been recorded for this order yet.</span>;

  const areas = activityAreas(events);
  const shown = filterActivity(events, area);
  return (
    <div data-testid="order-activity">
      {areas.length > 1 && (
        <div role="group" aria-label="Filter activity" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {['all', ...areas].map(a => (
            <Btn key={a} size="sm" variant={area === a ? 'primary' : 'ghost'} onClick={() => setArea(a)} aria-pressed={area === a}>{a === 'all' ? 'All' : AREA_LABEL[a] || a}</Btn>
          ))}
        </div>
      )}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {shown.map(e => {
          const o = OUTCOME[e.outcome] || OUTCOME.COMPLETED;
          return (
            <li key={e.id} data-testid="activity-entry" style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 170px) 1fr', gap: '2px 12px', padding: '8px 0', borderTop: `1px solid ${T.border}` }}>
              <time dateTime={e.at} style={{ color: T.muted, fontSize: 12 }}>{activityStamp(e.at)}</time>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <strong style={{ wordBreak: 'break-word' }}>{e.title}</strong>
                  <span style={{ background: o.bg, color: o.c, padding: '1px 8px', borderRadius: 10, fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Icon name={o.icon} size={12} /> {o.label}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: T.muted }}>
                  {[AREA_LABEL[e.area], e.actor].filter(Boolean).join(' · ')}{e.detail ? ` — ${e.detail}` : ''}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
