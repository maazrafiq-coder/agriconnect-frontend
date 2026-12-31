// Sets a map location ("lat,lng") from a Google Maps link, typed coordinates or the device's position, with a preview.
import { useState } from 'react';
import { Btn } from './index';
import Icon from './Icon';
import T from '../../theme';
import { inputStyle, labelStyle } from './formStyles';
import { parseLocation, mapUrl, mapEmbedUrl } from '../../lib/location';

export function MapLink({ gps, children = 'Open in Google Maps' }) {
  const at = parseLocation(gps);
  return at ? <a href={mapUrl(at)} target="_blank" rel="noopener noreferrer" style={{ color: T.green, fontWeight: 600 }}><Icon name="pin" /> {children}</a> : null;
}

export default function LocationPicker({ id, label = 'Map location (optional)', value, onChange, hint }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const at = parseLocation(value);

  const use = (raw) => {
    setText(raw); setMsg('');
    if (!raw.trim()) return;
    const found = parseLocation(raw);
    if (found) { onChange(found); setText(''); }
    else if (/goo\.gl/i.test(raw)) setMsg('Short links do not contain the location. Open the link, then copy the full address from the browser, or right-click the place on the map and copy its coordinates.');
    else setMsg('No location found yet. Paste a Google Maps link or coordinates such as 31.5204, 74.3587.');
  };
  const locate = () => {
    if (!navigator.geolocation) { setMsg('This device cannot share its location.'); return; }
    setBusy(true); setMsg('');
    navigator.geolocation.getCurrentPosition(
      (p) => { setBusy(false); onChange(parseLocation(`${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`)); setText(''); },
      () => { setBusy(false); setMsg('Your location is not available. Allow location access in the browser, or paste a Google Maps link.'); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <div>
      <label htmlFor={id} style={labelStyle}>{label}</label>
      {/* not required: a wrong paste never blocks the form, only a recognised location is saved */}
      <input id={id} style={inputStyle} value={text} onChange={e => use(e.target.value)} placeholder={at ? 'Paste a new link to change it' : 'Paste a Google Maps link or coordinates'} aria-describedby={`${id}-help`} />
      <div id={`${id}-help`} style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{hint}</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
        <Btn type="button" variant="secondary" size="sm" disabled={busy} onClick={locate}><Icon name="pin" /> {busy ? 'Finding you…' : 'Use my current location'}</Btn>
        <a href={at ? mapUrl(at) : 'https://www.google.com/maps'} target="_blank" rel="noopener noreferrer" style={{ color: T.green, fontWeight: 600, fontSize: 13 }}>Find it on Google Maps</a>
        {at && <Btn type="button" variant="ghost" size="sm" onClick={() => { onChange(''); setMsg(''); }}>Remove location</Btn>}
      </div>
      {msg && <div role="alert" style={{ fontSize: 12, color: T.dangerText, marginTop: 6 }}>{msg}</div>}
      {at && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 12, marginBottom: 4 }}>Selected: <strong>{at}</strong></div>
          <iframe title="Selected location on Google Maps" src={mapEmbedUrl(at)} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', height: 200, border: `1px solid ${T.border}`, borderRadius: 8 }} />
        </div>
      )}
    </div>
  );
}
