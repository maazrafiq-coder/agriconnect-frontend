import { useState, useEffect } from 'react';
import { apiAdminGetSettings, apiAdminSetPlatformFee, apiAdminSetOrderAcceptance, apiAdminSetEloan, apiAdminSetCommodityPrice, apiAdminDeleteCommodityPrice } from '../../lib/api';
import { Card, Btn } from '../ui';
import ConfirmDialog from '../ui/ConfirmDialog';
import T from '../../theme';

const fieldStyle = { padding: '9px 12px', border: `1px solid ${T.borderStrong}`, borderRadius: 8, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' };

export default function AdminPricingPanel() {
  const [fee, setFee] = useState('');
  const [prices, setPrices] = useState([]);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [msg, setMsg] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [acceptance, setAcceptance] = useState(false);
  const [eloan, setEloan] = useState(false);
  const [togglingEloan, setTogglingEloan] = useState(null);
  const [togglingAcceptance, setTogglingAcceptance] = useState(null);

  const load = async () => {
    try {
      const s = await apiAdminGetSettings();
      setFee(String(s.platformFeePct)); setPrices(s.commodityPrices || []); setAcceptance(!!s.orderAcceptanceRequired); setEloan(!!s.eloanEnabled);
    } catch (e) { setMsg({ ok: false, text: e?.message || 'Failed to load settings' }); }
  };
  useEffect(() => { load(); }, []);

  const run = async (fn, okText) => {
    setBusy(true); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, text: typeof okText === 'function' ? okText(r) : okText }); await load(); return true; }
    catch (e) { setMsg({ ok: false, text: e?.message || 'Failed' }); return false; }
    finally { setBusy(false); }
  };

  return (
    <div>
      <Card style={{ padding: 18, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 15, color: T.green }}>Platform fee</h3>
        <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px' }}>Percentage kept on each order. A change applies to <strong>new</strong> orders only; existing orders keep the fee they were accepted at.</p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input type="number" step="0.1" min="0" max="25" value={fee} onChange={e => setFee(e.target.value)} style={{ ...fieldStyle, width: 110 }} />
          <span style={{ fontSize: 13 }}>%</span>
          <Btn size="sm" disabled={busy || fee === ''} onClick={() => run(() => apiAdminSetPlatformFee(Number(fee)), 'Platform fee updated.')}>Save</Btn>
        </div>
      </Card>

      <Card style={{ padding: 18, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 15, color: T.green }}>Seller acceptance of new orders</h3>
        <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px', lineHeight: 1.5 }}>
          {acceptance
            ? 'ON: every new order waits for the seller to accept (or decline) it before it is confirmed and can be invoiced.'
            : 'OFF: a new order is confirmed as soon as an offer is accepted (the original behaviour).'}
          {' '}Orders that already exist are not affected either way.
        </p>
        <Btn size="sm" variant={acceptance ? 'ghost' : 'primary'} disabled={busy} onClick={() => setTogglingAcceptance(!acceptance)}>{acceptance ? 'Turn off' : 'Turn on'}</Btn>
      </Card>

      <Card style={{ padding: 18, marginBottom: 16 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 15, color: T.green }}>eLoan</h3>
        <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px', lineHeight: 1.5 }}>
          {eloan ? 'ON: farmers and traders can apply to approved banks. The old warehouse loan form is closed to new applications.' : 'OFF: eLoan is closed and the old warehouse loan form is used. Banks can still register and prepare products.'}
        </p>
        <Btn size="sm" variant={eloan ? 'ghost' : 'primary'} disabled={busy} onClick={() => setTogglingEloan(!eloan)}>{eloan ? 'Turn off eLoan' : 'Turn on eLoan'}</Btn>
      </Card>
      {togglingEloan !== null && (
        <ConfirmDialog
          title={togglingEloan ? 'Turn on eLoan' : 'Turn off eLoan'} confirmLabel={togglingEloan ? 'Turn on' : 'Turn off'}
          consequences={togglingEloan ? ['Published bank products become visible.', 'New applications through the old form stop. Existing holds stay until cleared.'] : ['New applications stop.', 'Existing applications and loans continue.']}
          onConfirm={async () => { await apiAdminSetEloan(togglingEloan); await load(); }} onClose={() => setTogglingEloan(null)}
        />
      )}

      <Card style={{ padding: 18 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 15, color: T.green }}>Commodity prices (PKR per ton)</h3>
        <p style={{ fontSize: 13, color: T.muted, margin: '0 0 12px', lineHeight: 1.5 }}>
          Used to value warehouse receipts (and cap loans at 70%). With no price set, new receipts are "valuation pending" and cannot be used for loans. Setting a price also values receipts that were waiting for it. Name must match the commodity on the booking (e.g. "Rice").
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <input placeholder="Commodity" value={name} onChange={e => setName(e.target.value)} style={{ ...fieldStyle, flex: '1 1 160px' }} />
          <input type="number" placeholder="PKR / ton" value={price} onChange={e => setPrice(e.target.value)} style={{ ...fieldStyle, flex: '1 1 130px' }} />
          <Btn size="sm" disabled={busy || !name.trim() || !price} onClick={async () => {
            const ok = await run(() => apiAdminSetCommodityPrice(name.trim(), Number(price)), r => `Saved.${r?.receiptsValued ? ` ${r.receiptsValued} waiting receipt(s) valued.` : ''}`);
            if (ok) { setName(''); setPrice(''); }
          }}>Set price</Btn>
        </div>
        <div style={{ overflowX: 'auto' }}><table className="ac-table">
          <tbody>
            {prices.map(p => (
              <tr key={p.commodity} style={{ borderTop: `1px solid ${T.border}` }}>
                <td style={{ padding: '8px 4px', fontWeight: 600 }}>{p.label}</td>
                <td style={{ padding: '8px 4px' }}>₨{Number(p.pricePerTon).toLocaleString()} / ton</td>
                <td style={{ padding: '8px 4px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <Btn variant="ghost" size="sm" disabled={busy} onClick={() => { setName(p.label); setPrice(String(Number(p.pricePerTon))); }}>Edit</Btn>{' '}
                  <Btn variant="danger" size="sm" disabled={busy} onClick={() => setRemoving(p)}>Remove</Btn>
                </td>
              </tr>
            ))}
            {prices.length === 0 && <tr><td style={{ padding: 12, color: T.muted }}>No prices set yet.</td></tr>}
          </tbody>
        </table></div>
      </Card>
      {togglingAcceptance !== null && (
        <ConfirmDialog
          title={togglingAcceptance ? 'Turn on seller acceptance' : 'Turn off seller acceptance'}
          confirmLabel={togglingAcceptance ? 'Turn on' : 'Turn off'}
          consequences={togglingAcceptance
            ? ['New orders are created as "Awaiting seller acceptance". Sellers see Accept / Decline buttons and are notified.', 'Existing orders keep their status.']
            : ['New orders are confirmed immediately again.', 'Orders already awaiting acceptance still need the seller to accept or decline them.']}
          onConfirm={async () => { await apiAdminSetOrderAcceptance(togglingAcceptance); await load(); setMsg({ ok: true, text: togglingAcceptance ? 'Seller acceptance is now ON.' : 'Seller acceptance is now OFF.' }); }}
          onClose={() => setTogglingAcceptance(null)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove commodity price" danger confirmLabel="Remove price"
          description={`Remove the price for ${removing.label}?`}
          consequences={['New warehouse receipts for this commodity will be "valuation pending" and cannot be used for loans until a price is set again.']}
          onConfirm={async () => { await apiAdminDeleteCommodityPrice(removing.commodity); await load(); setMsg({ ok: true, text: 'Price removed.' }); }}
          onClose={() => setRemoving(null)}
        />
      )}
      {msg && <div style={{ marginTop: 12, fontSize: 13, color: msg.ok ? '#256B4A' : T.danger }}>{msg.text}</div>}
    </div>
  );
}
