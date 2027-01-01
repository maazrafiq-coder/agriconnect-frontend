import { Card, Btn } from '../ui';
import StackedTable from '../ui/StackedTable';
import { STATUS_COLORS as SC } from '../ui/statusColors';
import T from '../../theme';

import Icon from '../ui/Icon';
// ─── AdminPaymentsSection ───
export function AdminPaymentsSection({ orders, loading, setDisputeModal, completedValue, platformFees, netToSellers, inProgressValue, inProgressFees }) {
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}><Icon name="card" /> Payments & Orders</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 20px' }}>Transaction overview, platform commission, and order status</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 14, marginBottom: 20 }}>
        {[['Completed Order Value', `₨${completedValue.toLocaleString()}`, T.green], ['Platform Revenue', `₨${platformFees.toLocaleString()}`, T.gold], ['Net to Sellers', `₨${netToSellers.toLocaleString()}`, T.mid], ['In Progress (not revenue)', `₨${inProgressValue.toLocaleString()}`, T.muted], ['Expected Fees on In Progress', `₨${inProgressFees.toLocaleString()}`, T.muted]].map(([label, val, color]) => (
          <Card key={label} style={{ padding: 16 }}>
            <div style={{ fontSize: 12, color: T.muted, fontWeight: 600, marginBottom: 6 }}>{label}</div>
            <div style={{ fontSize: 18, fontWeight: 600, color }}>{val}</div>
          </Card>
        ))}
      </div>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}><StackedTable>
          <thead>
            <tr style={{ background: T.surface }}>
              {['Order', 'Buyer', 'Seller', 'Amount', 'Fee', 'Status', 'Actions'].map(h => (
                <th key={h} style={{ padding: '10px 14px', color: T.muted, textAlign: 'left', fontWeight: 600, fontSize: 13 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o, i) => (
              <tr key={o.id} style={{ background: T.white }}>
                <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: 12 }}>{o.id.slice(0, 8)}</td>
                <td style={{ padding: '10px 14px' }}>{o.buyer?.profile?.fullName || '—'}</td>
                <td style={{ padding: '10px 14px' }}>{o.seller?.profile?.fullName || '—'}</td>
                <td style={{ padding: '10px 14px' }}>₨{Number(o.totalAmount).toLocaleString()}</td>
                <td style={{ padding: '10px 14px' }}>₨{Number(o.platformFee).toLocaleString()}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: SC[o.status?.toLowerCase()]?.bg, color: SC[o.status?.toLowerCase()]?.c, padding: '2px 8px', borderRadius: 8, fontSize: 12, fontWeight: 600 }}>{o.status}</span>
                </td>
                <td style={{ padding: '10px 14px' }}>
                  {o.status === 'DISPUTED' && <Btn variant="secondary" size="sm" onClick={() => setDisputeModal(o)}>Resolve</Btn>}
                </td>
              </tr>
            ))}
            {orders.length === 0 && !loading && (
              <tr><td colSpan={7} style={{ padding: 20, textAlign: 'center', color: T.muted }}>No orders found.</td></tr>
            )}
          </tbody>
        </StackedTable></div>
      </Card>

    </div>
  );
}
