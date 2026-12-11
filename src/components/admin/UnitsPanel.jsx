import { useState, useEffect, useMemo } from 'react';
import {
  apiAdminGetCategories,
  apiAdminGetUnits,
  apiAdminCreateUnit,
  apiAdminUpdateUnit,
  apiAdminDeactivateUnit,
  apiAdminReactivateUnit,
  apiAdminMakeBaseUnit,
} from '../../lib/api';
import { Card, Btn, Badge, Modal } from '../ui';
import T from '../../theme';
import { inputStyle } from './shared';
import useConfirm from '../ui/useConfirm';
import { notify } from '../../lib/notify';
import { describeConversion, convertBetween, fmtFactor, formatUnit, isConvertibleUnit } from '../../lib/units';

import Icon from '../ui/Icon';
// ─── UNITS PANEL ────────────────────────────────────────────────────────────
// Milestone 2A: besides names/scope, an administrator controls how each unit
// converts (factor to the dimension's base unit), which unit is the base, and
// whether sellers and/or buyers may use it.
export function UnitsPanel() {
  const [units, setUnits] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [addModal, setAddModal] = useState(false);
  const [editModal, setEditModal] = useState(null);

  const load = () => {
    setLoading(true);
    setLoadError('');
    Promise.all([apiAdminGetUnits(), apiAdminGetCategories().catch(() => [])])
      .then(([u, c]) => { setUnits(u); setCategories(c); })
      .catch(e => setLoadError(e.message || 'Could not load units'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  // Changing the base re-expresses other units' factors, so reload from the server.
  const reload = () => apiAdminGetUnits().then(setUnits).catch(() => {});

  const bases = useMemo(() => Object.fromEntries(units.filter(u => u.isBase).map(u => [u.dimension, u])), [units]);
  const globalUnits = units.filter(u => !u.categoryId);
  const scopedUnits = units.filter(u => u.categoryId);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
        <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>
          {globalUnits.length} global units (apply to all categories) · {scopedUnits.length} category-specific
        </p>
        <Btn variant="gold" onClick={() => setAddModal(true)}>+ Add Unit</Btn>
      </div>

      <div style={{ background: T.surface, borderRadius: 8, padding: '10px 12px', fontSize: 12, color: T.muted, marginBottom: 16 }}>
        Each convertible unit is defined by how many <b>base units</b> it equals (for example 1 Maund = 40 Kg).
        Buyers can then view seller quantities and prices in their preferred unit. Listings keep the unit the seller chose.
        {Object.keys(bases).length > 0 && <> Base units: {Object.values(bases).map(b => `${b.dimension} → ${formatUnit(b.name)}`).join(' · ')}.</>}
      </div>

      {loadError && (
        <div role="alert" style={{ fontSize: 13, color: T.danger, background: '#FBEEEC', padding: '8px 12px', borderRadius: 7, marginBottom: 12 }}>
          {loadError} <Btn variant="secondary" size="sm" onClick={load}>Retry</Btn>
        </div>
      )}

      {units.length > 0 && <ConverterTool units={units} />}

      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: T.green, marginBottom: 8 }}><Icon name="globe" /> Global — available for every category</div>
        <UnitGrid list={globalUnits} bases={bases} onEdit={setEditModal} setUnits={setUnits} onChanged={reload} />
      </div>

      {categories.map(cat => {
        const list = scopedUnits.filter(u => u.categoryId === cat.id || u.category?.name === cat.name);
        if (list.length === 0) return null;
        return (
          <div key={cat.id} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.green, marginBottom: 8 }}><Icon name={cat.icon} /> {cat.name}-specific</div>
            <UnitGrid list={list} bases={bases} onEdit={setEditModal} setUnits={setUnits} onChanged={reload} />
          </div>
        );
      })}

      {loading && <p style={{ color: T.muted, fontSize: 13 }}>Loading units…</p>}
      {units.length === 0 && !loading && !loadError && <p style={{ color: T.muted, fontSize: 13 }}>No units yet — add one to get started.</p>}

      {addModal && (
        <UnitFormModal title="Add New Unit" categories={categories} units={units} onClose={() => setAddModal(false)} onSave={async (data) => {
          const created = await apiAdminCreateUnit(data);
          setUnits(prev => [...prev, { ...created, productCount: 0 }]);
          setAddModal(false);
        }} />
      )}
      {editModal && (
        <UnitFormModal title={`Edit — ${editModal.name}`} initial={editModal} categories={categories} units={units} isEdit onClose={() => setEditModal(null)} onSave={async (data) => {
          const updated = await apiAdminUpdateUnit(editModal.id, data);
          setUnits(prev => prev.map(x => x.id === editModal.id ? { ...x, ...updated } : x));
          setEditModal(null);
        }} />
      )}
    </div>
  );
}

// Quick "what does this convert to?" check using the stored factors.
function ConverterTool({ units }) {
  const usable = units.filter(u => u.isActive && isConvertibleUnit(u));
  const [value, setValue] = useState('10000');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const f = usable.find(u => u.id === from) || usable.find(u => u.isBase) || usable[0];
  const t = usable.find(u => u.id === to) || usable.find(u => u.id !== f?.id && u.dimension === f?.dimension) || usable[1];
  if (usable.length < 2) return null;
  const result = f && t ? convertBetween(value, f, t) : null;
  const sel = { ...inputStyle, width: 'auto', minWidth: 110 };
  return (
    <Card style={{ padding: 12, marginBottom: 16 }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: T.muted, marginBottom: 8 }}>CONVERSION CHECK</div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input aria-label="Quantity to convert" type="number" value={value} onChange={e => setValue(e.target.value)} style={{ ...inputStyle, width: 120 }} />
        <select aria-label="Convert from" value={f?.id || ''} onChange={e => setFrom(e.target.value)} style={sel}>
          {usable.map(u => <option key={u.id} value={u.id}>{formatUnit(u.name)}</option>)}
        </select>
        <span>=</span>
        <select aria-label="Convert to" value={t?.id || ''} onChange={e => setTo(e.target.value)} style={sel}>
          {usable.map(u => <option key={u.id} value={u.id}>{formatUnit(u.name)}</option>)}
        </select>
        <b data-testid="converter-result" style={{ fontSize: 14 }}>
          {result === null ? 'Different dimensions — not convertible' : `${Number(result.toFixed(4)).toLocaleString()} ${formatUnit(t.name)}`}
        </b>
      </div>
    </Card>
  );
}

export function UnitGrid({ list, bases = {}, onEdit, setUnits, onChanged }) {
  const [confirmNode, confirm] = useConfirm();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))', gap: 8 }}>
      {confirmNode}
      {list.map(u => {
        const convertible = isConvertibleUnit(u);
        return (
          <Card key={u.id} style={{ padding: 12, opacity: u.isActive ? 1 : 0.6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                {formatUnit(u.name)}{u.symbol ? <span style={{ color: T.muted, fontWeight: 400 }}> ({u.symbol})</span> : null}
              </span>
              <Badge label={u.isActive ? 'Active' : 'Inactive'} type={u.isActive ? 'green' : 'gray'} />
            </div>
            <div style={{ fontSize: 12, color: convertible ? T.text : T.muted, margin: '6px 0' }}>
              {convertible ? describeConversion(u, bases[u.dimension]) : 'Not convertible — no conversion set'}
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
              {u.isBase && <Badge label="Base" type="gold" />}
              <Badge label={u.sellerSelectable ? 'Sellers' : 'Not for sellers'} type={u.sellerSelectable ? 'blue' : 'gray'} />
              <Badge label={u.buyerSelectable && convertible ? 'Buyers' : 'Not for buyers'} type={u.buyerSelectable && convertible ? 'blue' : 'gray'} />
              {u.productCount > 0 && <Badge label={`${u.productCount} listing${u.productCount === 1 ? '' : 's'}`} type="gray" />}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <Btn variant="secondary" size="sm" onClick={() => onEdit(u)}>Edit</Btn>
              {convertible && !u.isBase && u.isActive && (
                <Btn variant="secondary" size="sm" onClick={() => confirm({
                  title: `Make ${formatUnit(u.name)} the base unit`, confirmLabel: 'Make base',
                  description: `Use "${u.name}" as the base unit of ${u.dimension}?`,
                  consequences: ['Every other unit in this dimension is re-expressed against it.', 'Conversions between units do not change.'],
                  run: async () => { await apiAdminMakeBaseUnit(u.id); await onChanged?.(); },
                  successTitle: 'Base unit changed',
                })}>Make base</Btn>
              )}
              {u.isActive ? (
                <Btn variant="danger" size="sm" onClick={() => confirm({
                  title: `Deactivate unit - ${u.name}`, danger: true, confirmLabel: 'Deactivate',
                  description: `Deactivate the unit "${u.name}"?`,
                  consequences: ['It can no longer be chosen on new listings or as a buyer unit.', 'Existing listings keep their unit and still convert. You can reactivate it later.'],
                  run: async () => { await apiAdminDeactivateUnit(u.id); setUnits(prev => prev.map(x => x.id === u.id ? { ...x, isActive: false } : x)); },
                  successTitle: 'Unit deactivated',
                })}>Deactivate</Btn>
              ) : (
                <Btn variant="secondary" size="sm" onClick={async () => {
                  try { await apiAdminReactivateUnit(u.id); setUnits(prev => prev.map(x => x.id === u.id ? { ...x, isActive: true } : x)); } catch (e) { notify(e.message); }
                }}>Reactivate</Btn>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

const lbl = { fontSize: 12, fontWeight: 600, color: T.muted, display: 'block', marginBottom: 5 };

export function UnitFormModal({ title, initial, categories, units = [], isEdit, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId || '');
  const [symbol, setSymbol] = useState(initial?.symbol || '');
  const [dimension, setDimension] = useState(initial?.dimension || '');
  const [newDimension, setNewDimension] = useState('');
  const [isBase, setIsBase] = useState(false);
  // "1 <this unit> = [qty] [relative unit]"
  const [relId, setRelId] = useState('');
  const [relQty, setRelQty] = useState(initial?.factorToBase && !initial.isBase ? fmtFactor(initial.factorToBase) : '');
  const [sellerSelectable, setSellerSelectable] = useState(initial?.sellerSelectable ?? true);
  const [buyerSelectable, setBuyerSelectable] = useState(initial?.buyerSelectable ?? true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const lockedBase = !!initial?.isBase;
  const dims = useMemo(() => [...new Set(units.filter(u => u.dimension).map(u => u.dimension))], [units]);
  const creatingDimension = dimension === '__new';
  const effectiveDim = creatingDimension ? newDimension.trim().toUpperCase() : dimension;
  const base = units.find(u => u.isBase && u.dimension === effectiveDim);
  const candidates = units.filter(u => u.id !== initial?.id && u.dimension === effectiveDim && isConvertibleUnit(u));
  // default relative unit = the base
  const rel = candidates.find(u => u.id === relId) || base;
  const baseName = base ? formatUnit(base.name) : 'base unit';
  const converts = !!effectiveDim;
  const factorPreview = rel && Number(relQty) > 0 ? Number(relQty) * Number(rel.factorToBase) : null;

  const handleSave = async () => {
    if (!name.trim()) { setError('Unit name is required'); return; }
    const data = { name: name.trim(), symbol: symbol.trim() || undefined, sellerSelectable, buyerSelectable };
    if (!isEdit) data.categoryId = categoryId || undefined;
    if (converts && !lockedBase) {
      if (creatingDimension && !/^[A-Za-z_]{2,20}$/.test(newDimension.trim())) { setError('Dimension must be 2–20 letters, e.g. VOLUME'); return; }
      const unchanged = isEdit && effectiveDim === initial.dimension && rel && Math.abs(Number(relQty) * Number(rel.factorToBase) - Number(initial.factorToBase)) < 1e-9;
      if (unchanged) {
        // conversion not touched: do not resend it (keeps the audit trail clean)
      } else if (isBase) {
        data.dimension = effectiveDim;
        data.isBase = true;
      } else {
        if (!(Number(relQty) > 0)) { setError('Enter a conversion greater than zero'); return; }
        if (!rel) { setError(`${effectiveDim} has no base unit yet — tick "This is the base unit" to create it`); return; }
        data.dimension = effectiveDim;
        data.relativeToUnitId = rel.id;
        data.relativeQuantity = Number(relQty);
      }
    }
    setError('');
    setLoading(true);
    try {
      await onSave(data);
    } catch (err) {
      setError(err.message || 'Failed to save unit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose}>
      <label htmlFor="unitspanel-f1" style={lbl}>UNIT NAME *</label>
      <input id="unitspanel-f1" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Crates, Litres, Bales" style={{ ...inputStyle, marginBottom: 12 }} />
      {isEdit && initial.productCount > 0 && name.trim() !== initial.name && (
        <div style={{ fontSize: 12, color: T.danger, marginBottom: 12 }}>Used by {initial.productCount} listing(s) — renaming will be refused. Add a new unit instead.</div>
      )}

      <label htmlFor="unitspanel-sym" style={lbl}>SYMBOL (optional)</label>
      <input id="unitspanel-sym" value={symbol} maxLength={12} onChange={e => setSymbol(e.target.value)} placeholder="e.g. kg, md, t" style={{ ...inputStyle, marginBottom: 12 }} />

      {!isEdit && (
        <>
          <label htmlFor="unitspanel-f2" style={lbl}>Applies to</label>
          <select id="unitspanel-f2" value={categoryId} onChange={e => setCategoryId(e.target.value)} style={{ ...inputStyle, marginBottom: 12 }}>
            <option value="">All categories (global)</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name} only</option>)}
          </select>
        </>
      )}
      {isEdit && (
        <div style={{ background: T.surface, borderRadius: 8, padding: 10, marginBottom: 12, fontSize: 12, color: T.muted }}>
          Scope ({initial.categoryId ? initial.category?.name : 'Global — all categories'}) can't be changed after creation — deactivate this unit and create a new one to move it to a different category.
        </div>
      )}

      <div style={{ border: `1px solid ${T.border}`, borderRadius: 10, padding: 12, marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Conversion</div>
        {lockedBase ? (
          <div style={{ fontSize: 12, color: T.muted }}>This is the base unit of {initial.dimension} (always 1). To change the base, use “Make base” on another unit.</div>
        ) : (
          <>
            <label htmlFor="unitspanel-dim" style={lbl}>MEASURES</label>
            <select id="unitspanel-dim" value={dimension} onChange={e => { setDimension(e.target.value); setRelId(''); }} style={{ ...inputStyle, marginBottom: 10 }}>
              <option value="">Not convertible (e.g. crates)</option>
              {dims.map(d => <option key={d} value={d}>{d}</option>)}
              {!isEdit && <option value="__new">New dimension…</option>}
            </select>
            {creatingDimension && (
              <input aria-label="New dimension name" value={newDimension} onChange={e => setNewDimension(e.target.value)} placeholder="e.g. VOLUME" style={{ ...inputStyle, marginBottom: 10 }} />
            )}
            {converts && !isEdit && (!base || creatingDimension) && (
              <label style={{ display: 'flex', gap: 8, fontSize: 13, marginBottom: 10 }}>
                <input type="checkbox" checked={isBase} onChange={e => setIsBase(e.target.checked)} /> This is the base unit of {effectiveDim || 'this dimension'}
              </label>
            )}
            {converts && !isBase && (
              <>
                <label style={lbl}>1 {name.trim() || 'this unit'} equals</label>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <input aria-label="Conversion quantity" type="number" min="0" step="any" value={relQty} onChange={e => setRelQty(e.target.value)} placeholder="e.g. 40" style={{ ...inputStyle, flex: 1 }} />
                  <select aria-label="Relative unit" value={rel?.id || ''} onChange={e => setRelId(e.target.value)} style={{ ...inputStyle, flex: 1 }} disabled={candidates.length === 0}>
                    {candidates.length === 0 && <option value="">No base yet</option>}
                    {candidates.map(u => <option key={u.id} value={u.id}>{formatUnit(u.name)}</option>)}
                  </select>
                </div>
                {factorPreview !== null && (
                  <div data-testid="factor-preview" style={{ fontSize: 12, color: T.muted }}>
                    = {fmtFactor(factorPreview)} {baseName} per {name.trim() || 'unit'}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12, fontSize: 13 }}>
        <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={sellerSelectable} onChange={e => setSellerSelectable(e.target.checked)} /> Available to sellers</label>
        <label style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={buyerSelectable} onChange={e => setBuyerSelectable(e.target.checked)} /> Available to buyers</label>
      </div>

      {error && <div role="alert" style={{ fontSize: 13, color: T.danger, marginBottom: 12, background: '#FBEEEC', padding: '8px 12px', borderRadius: 7 }}><Icon name="warning" /> {error}</div>}
      <Btn variant="primary" style={{ width: '100%' }} onClick={handleSave} disabled={loading}>{loading ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Unit'}</Btn>
    </Modal>
  );
}
