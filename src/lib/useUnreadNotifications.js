// Unread count for the portal "Notifications" tab (and anything else that needs it).
// Polls the same cheap endpoint the navbar bell uses, and refreshes immediately when
// any part of the app reports a change (see notifyNotificationsChanged).
import { useEffect, useState, useCallback } from 'react';
import { apiGetUnreadNotificationCount } from './api';

const EVENT = 'ac:notifications-changed';

export function notifyNotificationsChanged() {
  try { window.dispatchEvent(new Event(EVENT)); } catch { /* non-browser */ }
}

export default function useUnreadNotifications(intervalMs = 30000) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    let r;
    try { r = apiGetUnreadNotificationCount(); } catch { return; }
    Promise.resolve(r).then(res => setCount(Number(res?.count) || 0)).catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, intervalMs);
    window.addEventListener(EVENT, refresh);
    return () => { clearInterval(t); window.removeEventListener(EVENT, refresh); };
  }, [refresh, intervalMs]);
  return count;
}
