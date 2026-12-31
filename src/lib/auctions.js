// Words, dates and live updates for eAuction. Prices, winners and times come from the server.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGetAuctionLive, auctionStreamUrl } from './api';

export { pkr, day, moment, tonnes, todayInput } from './loans';

// [label, tone]: tones match <Badge type>
export const AUCTION_STATUS = {
  DRAFT: ['Draft', 'gray'], SUBMITTED: ['Waiting for approval', 'gold'], REJECTED: ['Needs changes', 'red'], SCHEDULED: ['Upcoming', 'blue'], LIVE: ['Live now', 'green'], CLOSED: ['Buyer choosing', 'gold'],
  AWARDED: ['Awarded', 'green'], PARTIALLY_AWARDED: ['Partly awarded', 'green'], UNSUCCESSFUL: ['Not sold', 'gray'], CANCELLED: ['Cancelled', 'red'],
};
export const AWARD_STATUS = { CONFIRMED: ['Confirmed', 'green'], VOIDED: ['Cancelled', 'red'] };
export const CASE_STATUS = {
  INSPECTION: ['Laboratory testing', 'blue'], WITHIN_TOLERANCE: ['Within limits', 'green'], DISCREPANCY: ['Beyond limits', 'red'], VERIFICATION: ['Second test', 'blue'], UNDER_REVIEW: ['AgriConnect reviewing', 'gold'], RESOLVED: ['Decided', 'green'], CANCELLED: ['Withdrawn', 'gray'],
};
export const CERTIFICATE_STATUS = { VALID: ['Valid', 'green'], SUSPENDED: ['Suspended', 'gold'], REVOKED: ['Revoked', 'red'] };
export const DEPOSIT_STATUS = {
  REPORTED: ['Bank checking', 'gold'], VERIFIED: ['Confirmed', 'green'], REJECTED: ['Not confirmed', 'red'], REFUND_DUE: ['Refund due', 'gold'], REFUNDED: ['Refunded', 'green'], ADJUSTED: ['Used towards price', 'green'], FORFEIT_DUE: ['To be forfeited', 'red'], FORFEITED: ['Forfeited', 'red'],
};
export const DECISIONS = { ACCEPT: 'Goods accepted as delivered', ADJUST: 'Price reduced by agreement', VOID: 'Award cancelled' };
export const typeLabel = (t) => (t === 'PROCUREMENT' ? 'Buyer looking for offers' : 'Seller auction');
export const isOver = (s) => ['AWARDED', 'PARTIALLY_AWARDED', 'UNSUCCESSFUL', 'CANCELLED'].includes(s);
export const withUnit = (v, unit) => `${v}${unit ? (unit === '%' ? '%' : ` ${unit}`) : ''}`;
export const amountOf = (n, unit) => `${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 3 })} ${unit}`;

const DIRECTIONS = { HIGHER: 'higher', LOWER: 'lower', EITHER: 'either way' };
export const toleranceLabel = (t) => (t.direction === 'SAME' ? 'Must be the same' : `Up to ${withUnit(t.limit, t.unit)} ${DIRECTIONS[t.direction]}`);
export const requirementLabel = (r) => [r.min != null && `at least ${withUnit(r.min, r.unit)}`, r.max != null && `at most ${withUnit(r.max, r.unit)}`].filter(Boolean).join(', ');
export const extensionLabel = (a) => (a.extensionSec > 0 && a.extensionWindowSec > 0
  ? `A bid in the last ${span(a.extensionWindowSec)} adds ${span(a.extensionSec)}${a.maxExtensions ? `, at most ${a.maxExtensions} times` : ''}` : 'Closes at the set time, with no extensions');
export const span = (sec) => (sec % 60 === 0 ? `${sec / 60} minute${sec === 60 ? '' : 's'}` : `${sec} seconds`);

const EVENTS = {
  APPROVED: 'Auction approved', SCHEDULED: 'Auction approved', STARTED: 'Auction started', EXTENDED: 'Closing time extended', CLOSED: 'Bidding closed', AWARDED: 'Result announced', CANCELLED: 'Auction cancelled', BID_VOIDED: 'Bid removed by AgriConnect', PARTICIPANT_REMOVED: 'Bidder removed',
  INSPECTION_RESULT: 'Inspection result', VERIFICATION_RESULT: 'Second test result', OPENED: 'Inspection ordered', LAB_CHANGED: 'Laboratory changed', VERIFICATION_ORDERED: 'Second test ordered', SELLER_RESPONDED: 'Seller responded', DECIDED_ACCEPT: 'Decision: goods accepted', DECIDED_ADJUST: 'Decision: price reduced', DECIDED_VOID: 'Decision: award cancelled',
};
export const eventName = (type) => EVENTS[type] || type.charAt(0) + type.slice(1).toLowerCase().replace(/_/g, ' ');

export function timeLeft(ms) {
  if (ms <= 0) return '0:00';
  const s = Math.ceil(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), two = (n) => String(n).padStart(2, '0');
  if (d) return `${d} day${d > 1 ? 's' : ''} ${h} h`;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

// datetime-local inputs use the visitor's own clock; the server stores an exact moment.
export const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : undefined);

const POLL_MS = 5000;
/**
 * The live state of one auction. Listens to the server's stream and, if that is blocked or drops, asks every few seconds instead.
 * `now()` follows the server's clock, so a wrong clock on the phone cannot show a wrong countdown.
 */
export function useAuctionLive(id, initial, active) {
  const [live, setLive] = useState(initial || null);
  const [connection, setConnection] = useState('connecting'); // connecting | live | polling | offline
  const offset = useRef(0);
  const take = useCallback((next) => {
    if (!next) return;
    if (next.serverTime) offset.current = new Date(next.serverTime).getTime() - Date.now();
    setLive((cur) => (cur && cur.id === next.id && cur.version > next.version ? cur : next)); // never go back to older news
  }, []);
  useEffect(() => { take(initial); }, [initial, take]);

  useEffect(() => {
    if (!active || !id) return undefined;
    let source; let timer; let stopped = false;
    const poll = async () => {
      try { const s = await apiGetAuctionLive(id); if (!stopped) { take(s); setConnection('polling'); } } catch { if (!stopped) setConnection('offline'); }
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    const startPolling = () => { if (!timer && !stopped) { timer = setTimeout(poll, 0); } };
    const stopPolling = () => { clearTimeout(timer); timer = undefined; };
    if (typeof window.EventSource === 'function') {
      source = new window.EventSource(auctionStreamUrl(id));
      source.addEventListener('state', (e) => { try { take(JSON.parse(e.data)); stopPolling(); setConnection('live'); } catch { /* ignore a damaged message; the next one replaces it */ } });
      source.addEventListener('error', startPolling); // the browser keeps trying to reconnect meanwhile
    } else startPolling();
    return () => { stopped = true; stopPolling(); source?.close(); };
  }, [id, active, take]);

  const now = useCallback(() => Date.now() + offset.current, []);
  return { live, connection, now, take };
}
