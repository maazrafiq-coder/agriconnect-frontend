import { apiSavePlot } from '../../lib/api';
import { PROVINCES, TENURE } from '../../lib/insurance';
import { ConfirmDialog } from '../ui';
import { Grid, Input, Select } from './shared';

const BLANK = { name: '', areaAcres: '', village: '', city: '', province: 'Punjab', gps: '', tenure: 'OWNED' };
export default function PlotDialog({ plot, onSaved, onClose }) {
  return (
    <ConfirmDialog title={plot ? 'Edit farm plot' : 'Add a farm plot'} confirmLabel="Save plot" width={560} onClose={onClose}
      initialState={plot ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, String(plot[k] ?? '')])) : BLANK}
      renderFields={(s, set) => (
        <Grid>
          <Input id="pl-name" label="Name of the plot" value={s.name} onChange={(v) => set({ name: v })} maxLength={80} /><Input id="pl-area" label="Size (acres)" type="number" min="0" step="0.01" value={s.areaAcres} onChange={(v) => set({ areaAcres: v })} />
          <Input id="pl-village" label="Village (optional)" value={s.village} onChange={(v) => set({ village: v })} maxLength={120} /><Input id="pl-city" label="City or tehsil" value={s.city} onChange={(v) => set({ city: v })} maxLength={80} />
          <Select id="pl-prov" label="Province" value={s.province} onChange={(v) => set({ province: v })} options={PROVINCES.map((p) => [p, p])} /><Select id="pl-tenure" label="The land is" value={s.tenure} onChange={(v) => set({ tenure: v })} options={Object.entries(TENURE)} />
          <Input id="pl-gps" label="Map location (optional)" value={s.gps} onChange={(v) => set({ gps: v })} maxLength={60} hint="For example 30.81, 73.45" />
        </Grid>
      )}
      validate={(s) => (s.name.trim().length < 2 ? 'Name the plot.' : !(Number(s.areaAcres) >= 0.1) ? 'Enter the size in acres.' : s.city.trim().length < 2 ? 'Enter the city or tehsil.' : null)}
      onConfirm={async ({ state: s }) => { const r = await apiSavePlot({ name: s.name.trim(), areaAcres: Number(s.areaAcres), city: s.city.trim(), province: s.province, tenure: s.tenure, ...(s.village.trim() && { village: s.village.trim() }), ...(s.gps.trim() && { gps: s.gps.trim() }) }, plot?.id); onSaved?.(r); }} />
  );
}
