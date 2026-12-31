import { Card, Btn, PanelTitle } from '../ui';
import { MapLink } from '../ui/LocationPicker';
import T from '../../theme';

import Icon from '../ui/Icon';
// ─── OperatorListingTab ───
export function OperatorListingTab({ setEditOpen, warehouse }) {
  return (
    <Card>
      <PanelTitle>Warehouse details</PanelTitle>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 14, fontSize: 14, marginBottom: 20 }}>
        {[
          ['Type', (warehouse.type || '').replace(/_/g, ' ')],
          ['Address', <>{warehouse.address} <MapLink gps={warehouse.gpsCoordinates} /></>],
          ['Total Capacity', `${warehouse.totalCapacityTons} tons`],
          ['Base Price / Ton / Month', `₨${Number(warehouse.pricePerTonMonth).toLocaleString()}`],
          ['Min Duration', `${warehouse.minDurationDays} days`],
          ['Insurance Rate / Ton / Month', warehouse.insuranceAvailable
            ? (warehouse.insurancePricePerTonMonth != null ? `₨${Number(warehouse.insurancePricePerTonMonth).toLocaleString()}` : 'Not set — depositors can\'t add insurance yet')
            : 'Not offered'],
          ['Status', warehouse.isActive ? 'Active — visible to buyers' : 'Delisted'],
          ['Verification', warehouse.isVerified ? 'Verified by AgriConnect' : 'Not yet verified'],
        ].map(([label, value]) => (
          <div key={label}>
            <div style={{ color: T.muted, fontSize: 12, fontWeight: 500, marginBottom: 3 }}>{label}</div>
            <div style={{ fontWeight: 600, color: T.text }}>{value}</div>
          </div>
        ))}
      </div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ color: T.muted, fontSize: 12, fontWeight: 500, marginBottom: 6 }}>Commodities & rates (₨ per ton per month)</div>
        {(warehouse.commoditiesAccepted || []).length === 0 ? (
          <div style={{ fontSize: 14, color: T.muted }}>—</div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(warehouse.commoditiesAccepted || []).map(c => {
              const rate = warehouse.ratesByCommodity?.[c];
              return (
                <span key={c} style={{ fontSize: 13, background: T.surface, border: `1px solid ${T.border}`, borderRadius: 999, padding: '4px 12px' }}>
                  {c}: ₨{rate != null ? Number(rate).toLocaleString() : Number(warehouse.pricePerTonMonth).toLocaleString()}{rate == null && <span style={{ color: T.muted }}> (base)</span>}
                </span>
              );
            })}
          </div>
        )}
      </div>
      <Btn variant="secondary" size="sm" onClick={() => setEditOpen(true)}><Icon name="edit" /> Edit Details</Btn>
    </Card>
  );
}
