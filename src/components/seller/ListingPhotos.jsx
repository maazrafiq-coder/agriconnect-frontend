// src/components/seller/ListingPhotos.jsx
//
// Photo picker used inside the listing form. It is a controlled component:
// the parent owns `items` so photos survive Back/Review. Nothing is uploaded
// here - the parent sends the changes only when the seller confirms.
//
// item = { key, kind: 'existing', id, url }            (already on the server)
//      | { key, kind: 'new', file, preview }           (chosen, not uploaded)
// The first item is the cover (display) photo.
import { useRef, useState } from 'react';
import T from '../../theme';
import Icon from '../ui/Icon';
import SafeImage from '../ui/SafeImage';
import { Btn } from '../ui';

export const MAX_PHOTOS = 10;
export const MAX_PHOTO_MB = 5;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let seq = 0;
export const newKey = () => `ph-${Date.now()}-${seq++}`;

/** Returns an error message for a file, or null when it is acceptable. */
export function checkPhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) return `"${file.name}" is not a JPG, PNG or WebP image.`;
  if (file.size > MAX_PHOTO_MB * 1024 * 1024) return `"${file.name}" is larger than ${MAX_PHOTO_MB} MB.`;
  return null;
}

export default function ListingPhotos({ items, onChange }) {
  const addRef = useRef(null);
  const replaceRef = useRef(null);
  const replaceKey = useRef(null);
  const [error, setError] = useState('');

  const previewOf = (file) => (typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : '');

  const add = (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const room = MAX_PHOTOS - items.length;
    const problems = [];
    const ok = [];
    for (const f of files) {
      const p = checkPhoto(f);
      if (p) problems.push(p); else ok.push(f);
    }
    if (ok.length > room) problems.push(`A listing can have at most ${MAX_PHOTOS} photos - ${ok.length - room} not added.`);
    setError(problems.join(' '));
    const take = ok.slice(0, Math.max(room, 0));
    if (take.length) onChange([...items, ...take.map(file => ({ key: newKey(), kind: 'new', file, preview: previewOf(file) }))]);
    if (addRef.current) addRef.current.value = '';
  };

  const replace = (fileList) => {
    const file = fileList?.[0];
    const key = replaceKey.current;
    if (replaceRef.current) replaceRef.current.value = '';
    if (!file || !key) return;
    const problem = checkPhoto(file);
    if (problem) { setError(problem); return; }
    setError('');
    // A replacement is "remove the old photo + add this one in the same slot".
    onChange(items.map(it => (it.key === key ? { key: newKey(), kind: 'new', file, preview: previewOf(file) } : it)));
  };

  const remove = (key) => { setError(''); onChange(items.filter(it => it.key !== key)); };
  const makeCover = (key) => {
    const it = items.find(x => x.key === key);
    if (it) onChange([it, ...items.filter(x => x.key !== key)]);
  };

  const iconBtn = { background: 'rgba(0,0,0,0.65)', color: '#fff', border: 'none', borderRadius: 6, width: 26, height: 26, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0 };

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: T.text }}>Product photos</div>
          <div style={{ fontSize: 12, color: T.muted }}>JPG, PNG or WebP · up to {MAX_PHOTO_MB} MB each · max {MAX_PHOTOS}. The first photo is the cover shown to buyers.</div>
        </div>
        <Btn variant="secondary" size="sm" onClick={() => addRef.current?.click()} disabled={items.length >= MAX_PHOTOS}>
          <Icon name="camera" size="sm" /> Add photos
        </Btn>
        <input ref={addRef} type="file" accept={PHOTO_TYPES.join(',')} multiple hidden aria-label="Add product photos" onChange={e => add(e.target.files)} />
        <input ref={replaceRef} type="file" accept={PHOTO_TYPES.join(',')} hidden aria-label="Replace product photo" onChange={e => replace(e.target.files)} />
      </div>

      {error && <div role="alert" style={{ fontSize: 12, color: T.danger, background: '#FBEEEC', padding: '7px 10px', borderRadius: 7, marginBottom: 8 }}>{error}</div>}

      {items.length === 0 ? (
        <div style={{ border: `2px dashed ${T.border}`, borderRadius: 10, padding: '18px 12px', textAlign: 'center', fontSize: 12, color: T.muted }}>
          No photos yet. Listings with photos get more buyer interest.
        </div>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(110px,1fr))', gap: 10 }}>
          {items.map((it, i) => (
            <li key={it.key} style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: `2px solid ${i === 0 ? T.gold : T.border}` }}>
              <SafeImage src={it.kind === 'new' ? it.preview : it.url} alt={`Product photo ${i + 1}`} height={90} iconSize={24} />
              {i === 0 && <span style={{ position: 'absolute', top: 5, left: 5, background: T.gold, color: '#fff', fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 10 }}>Cover</span>}
              {it.kind === 'new' && <span style={{ position: 'absolute', top: 5, right: 5, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: 10, padding: '1px 6px', borderRadius: 10 }}>New</span>}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 4, padding: 4, background: T.surface }}>
                {i !== 0 && <button type="button" style={iconBtn} title="Make cover photo" aria-label={`Make photo ${i + 1} the cover`} onClick={() => makeCover(it.key)}><Icon name="star" size={14} /></button>}
                <button type="button" style={iconBtn} title="Replace photo" aria-label={`Replace photo ${i + 1}`} onClick={() => { replaceKey.current = it.key; replaceRef.current?.click(); }}><Icon name="refresh" size={14} /></button>
                <button type="button" style={iconBtn} title="Remove photo" aria-label={`Remove photo ${i + 1}`} onClick={() => remove(it.key)}><Icon name="trash" size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
