import { Btn } from './ui';

import Icon from './ui/Icon';
// Shown when a notification pointed at a record that can't be found.
export default function DeepLinkNotice({ notice, onDismiss }) {
  if (!notice) return null;
  return (
    <div role="status" style={{ background: '#FBF4E3', border: '1px solid #E6D3A0', color: '#7A5208', borderRadius: 10, padding: '10px 14px', marginBottom: 14, fontSize: 13, display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <span><Icon name="info" /> {notice.message}</span>
      <Btn size="sm" variant="ghost" onClick={onDismiss}>Dismiss</Btn>
    </div>
  );
}
