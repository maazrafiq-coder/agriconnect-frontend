import { useState } from 'react';
import AdminPricingPanel from './AdminPricingPanel';
import T from '../../theme';
import { Tabs } from '../ui';
import { CitiesPanel } from './CitiesPanel';
import { UnitsPanel } from './UnitsPanel';

import Icon from '../ui/Icon';
// ─── SETTINGS PANEL ─────────────────────────────────────────────────────────
export function SettingsPanel() {
  const [tab, setTab] = useState('pricing');
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: T.green, margin: '0 0 4px' }}><Icon name="settings" /> Platform Settings</h2>
      <p style={{ fontSize: 13, color: T.muted, margin: '0 0 16px' }}>Platform fee, commodity prices, cities and units</p>

      <Tabs tabs={[['pricing', 'Fee & Commodity Prices'], ['cities', 'Cities'], ['units', 'Units of Measurement']]} active={tab} onChange={setTab} />

      {tab === 'pricing' && <AdminPricingPanel />}
      {tab === 'cities' && <CitiesPanel />}
      {tab === 'units' && <UnitsPanel />}
    </div>
  );
}
