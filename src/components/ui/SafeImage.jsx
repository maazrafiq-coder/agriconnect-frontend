import { useState } from 'react';
import T from '../../theme';
import Icon from './Icon';

// One image primitive: lazy-loaded, fixed-size box (no layout shift) and a quiet
// placeholder if there is no URL or the file fails to load.
export default function SafeImage({ src, alt = '', height = 150, width = '100%', iconSize = 44, radius = 0, style, ...rest }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = !src || failedSrc === src;
  const box = { width, height, borderRadius: radius, overflow: 'hidden', position: 'relative', flexShrink: 0, background: `linear-gradient(135deg, ${T.soft}, ${T.surface})`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: T.mid, ...style };
  if (failed) {
    return (
      <div role="img" aria-label={alt ? `${alt} (no photo available)` : 'No photo available'} style={box} {...rest}>
        <Icon name="wheat" size={iconSize} style={{ opacity: 0.45 }} />
      </div>
    );
  }
  return (
    <div style={box} {...rest}>
      <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailedSrc(src)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  );
}
