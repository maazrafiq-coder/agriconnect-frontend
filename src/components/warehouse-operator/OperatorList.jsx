import { useState, useEffect } from 'react';
import { Card, Btn, LoadingState, ErrorState, EmptyState, Alert } from '../ui';
import T from '../../theme';
import { fmt } from './shared';

import Icon from '../ui/Icon';
// ─── INVOICE / GATE-OUT LIST VIEWS (R3·M5) ──────────────────────────────────
export const money = (n) => `₨${Number(n || 0).toLocaleString()}`;

export function OperatorList({ kind, fetcher, onOpen, error }) {
  const [rows, setRows] = useState([]);
  const [state, setState] = useState('loading');
  const load = () => {
    setState('loading');
    fetcher().then(d => { setRows(Array.isArray(d) ? d : []); setState('ready'); }).catch(() => setState('error'));
  };
  useEffect(load, []);
  const invoices = kind === 'invoices';
  if (state === 'loading') return <LoadingState />;
  if (state === 'error') return <ErrorState message="Could not load this list." onRetry={load} />;
  if (rows.length === 0) return <Card><EmptyState icon={invoices ? 'receipt' : 'gate'} title={invoices ? 'No invoices yet' : 'No gate-out requests yet'} subtitle={invoices ? 'Generate one from a booking.' : 'Requests appear here once you ask a depositor to release goods.'} /></Card>;
  return (
    <div>
      {error && <div style={{ marginBottom: 12 }}><Alert tone="danger">{error}</Alert></div>}
      <div className="ac-table-wrap" role="region" aria-label="Invoices and gate-out passes table" tabIndex={0}>
        <table className="ac-table">
          <thead>
            <tr>
              <th scope="col">{invoices ? 'Invoice' : 'Pass'}</th>
              <th scope="col">Depositor</th>
              <th scope="col">{invoices ? 'Amount' : 'Quantity'}</th>
              <th scope="col">{invoices ? 'Issued' : 'Requested'}</th>
              <th scope="col">Status</th>
              <th scope="col"><span className="ac-sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td style={{ fontWeight: 600 }}>{invoices ? r.invoiceNumber : r.passNumber || 'Gate-out request'}</td>
                <td>{r.depositor?.profile?.fullName || 'Depositor'}</td>
                <td>{invoices ? money(r.totalAmount ?? r.amount) : (r.quantityTons ? `${r.quantityTons} tons` : '—')}</td>
                <td>{fmt(invoices ? r.issuedAt : r.createdAt) || '—'}</td>
                <td>
                  <StatusPill status={r.status} />
                  {!invoices && r.rejectionNote && <div style={{ fontSize: 12, color: T.dangerText, marginTop: 4 }}>{r.rejectionNote}</div>}
                </td>
                <td style={{ textAlign: 'right' }}>
                  {(invoices || r.status === 'APPROVED') && <Btn variant="ghost" size="sm" onClick={() => onOpen(r)}><Icon name="document" /> {invoices ? 'Open PDF' : 'Open pass'}</Btn>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Text status with an icon (never colour alone).
function StatusPill({ status }) {
  const good = ['PAID', 'APPROVED'].includes(status);
  const bad = ['REJECTED', 'CANCELLED'].includes(status);
  const label = (status || '').replace(/_/g, ' ');
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600, color: good ? T.tealText : bad ? T.dangerText : T.warnText }}>
      <Icon name={good ? 'success' : bad ? 'error' : 'pending'} size={14} /> {label.charAt(0) + label.slice(1).toLowerCase()}
    </span>
  );
}
