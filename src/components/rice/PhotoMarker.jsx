// The photo with two ruler points and the grain area on top. Points move by dragging, or with the arrow keys when focused.
import { useRef, useState } from 'react';
import { pixelsPerMm } from '../../lib/riceScan';
import T from '../../theme';

const keep = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const HANDLES = [['a', 'First ruler point'], ['b', 'Second ruler point'], ['tl', 'Top left corner of the grain area'], ['br', 'Bottom right corner of the grain area']];

export default function PhotoMarker({ photo, marks, onChange }) {
  const box = useRef(null), dragging = useRef(null);
  const [active, setActive] = useState(null); // the point being moved, for the magnifier
  const { a, b, area } = marks;
  const at = { a, b, tl: { x: area.x, y: area.y }, br: { x: area.x + area.w, y: area.y + area.h } };
  const move = (id, x, y) => {
    x = keep(x); y = keep(y);
    if (id === 'a' || id === 'b') return onChange({ [id]: { x, y }, confirmed: false });
    const p = id === 'tl' ? { x: Math.min(x, at.br.x - 0.03), y: Math.min(y, at.br.y - 0.03) } : at.tl, q = id === 'br' ? { x: Math.max(x, at.tl.x + 0.03), y: Math.max(y, at.tl.y + 0.03) } : at.br;
    return onChange({ area: { x: p.x, y: p.y, w: q.x - p.x, h: q.y - p.y } });
  };
  const drag = (id) => (e) => { if (dragging.current !== id) return; setActive(id); const r = box.current.getBoundingClientRect(); move(id, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const stop = () => { dragging.current = null; setActive(null); };
  const keys = (id) => (e) => { const s = e.shiftKey ? 10 : 1, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (!d) return; e.preventDefault(); setActive(id); move(id, at[id].x + d[0] / photo.width, at[id].y + d[1] / photo.height); };

  // A line every centimetre, so the person can compare them with the ruler.
  const ppm = pixelsPerMm(photo, marks), W = photo.width, H = photo.height, dx = (b.x - a.x) * W, dy = (b.y - a.y) * H, len = Math.hypot(dx, dy) || 1, unit = Math.max(W, H) / 1000;
  const ticks = ppm && len / (ppm * 10) < 60 ? Array.from({ length: Math.floor(len / (ppm * 10) + 0.01) + 1 }, (_, i) => { const x = a.x * W + (dx / len) * ppm * 10 * i, y = a.y * H + (dy / len) * ppm * 10 * i, nx = (-dy / len) * 22 * unit, ny = (dx / len) * 22 * unit; return [x - nx, y - ny, x + nx, y + ny]; }) : [];
  const look = active && at[active];
  return (
    <div style={{ position: 'relative' }}>
      <div ref={box} style={{ position: 'relative', lineHeight: 0, borderRadius: T.radius, overflow: 'hidden', background: T.surface, touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none' }}>
        <img src={photo.url} alt="Your rice sample" draggable={false} style={{ width: '100%', display: 'block', userSelect: 'none' }} />
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path fillRule="evenodd" fill="rgba(0,0,0,0.35)" d={`M0 0H${W}V${H}H0ZM${area.x * W} ${area.y * H}v${area.h * H}h${area.w * W}v${-area.h * H}Z`} />
          <rect x={area.x * W} y={area.y * H} width={area.w * W} height={area.h * H} fill="none" stroke="#fff" strokeWidth={3 * unit} />
          <g stroke="#FF3B30" strokeWidth={2.5 * unit}><line x1={a.x * W} y1={a.y * H} x2={b.x * W} y2={b.y * H} />{ticks.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}</g>
        </svg>
        {HANDLES.map(([id, label]) => (
          <button key={id} type="button" aria-label={`${label}. Move with the arrow keys.`} onKeyDown={keys(id)} onBlur={() => !dragging.current && setActive(null)}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); dragging.current = id; setActive(id); }} onPointerMove={drag(id)} onPointerUp={stop} onPointerCancel={stop}
            style={{ position: 'absolute', left: `${at[id].x * 100}%`, top: `${at[id].y * 100}%`, width: 40, height: 40, margin: '-20px 0 0 -20px', padding: 0, border: 0, background: 'none', cursor: 'move', touchAction: 'none', borderRadius: '50%' }}>
            <span style={{ display: 'block', width: 16, height: 16, margin: 'auto', borderRadius: id.length === 1 ? '50%' : 2, border: '3px solid #fff', boxShadow: '0 0 0 2px rgba(0,0,0,0.6)', background: id.length === 1 ? 'rgba(255,59,48,0.45)' : 'rgba(255,255,255,0.35)' }} />
          </button>
        ))}
      </div>
      {look && (
        <div aria-hidden="true" style={{ position: 'absolute', top: 8, [look.x > 0.5 ? 'left' : 'right']: 8, width: 130, height: 130, borderRadius: '50%', border: '3px solid #fff', boxShadow: T.shadowLg, overflow: 'hidden', background: '#000', pointerEvents: 'none' }}>
          <Zoom photo={photo} at={look} />
        </div>
      )}
    </div>
  );
}
/** Four-times view around the point being moved. */
function Zoom({ photo, at }) {
  const scale = 4, w = 330 * scale, h = (w * photo.height) / photo.width;
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', width: w, height: h, left: 62 - at.x * w, top: 62 - at.y * h, background: `url(${photo.url}) 0 0 / 100% 100%` }} />
      <div style={{ position: 'absolute', left: 61, top: 42, width: 2, height: 40, background: '#FF3B30' }} /><div style={{ position: 'absolute', left: 42, top: 61, width: 40, height: 2, background: '#FF3B30' }} />
    </div>
  );
}
