// Public: live, upcoming and finished auctions.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiGetAuctions } from '../lib/api';
import { describeError } from '../lib/errors';
import { useAuth } from '../context/AuthContext';
import useDebouncedValue from '../lib/useDebouncedValue';
import { SELLER_ROLES } from '../lib/roles';
import { Alert, Btn, EmptyState, ErrorState, LoadingState, PageHeader, Tabs } from '../components/ui';
import { AuctionCard, Input, Select } from '../components/auctions/shared';

const PHASES = [['LIVE', 'Live now'], ['UPCOMING', 'Upcoming'], ['FINISHED', 'Finished']];
const EMPTY = { LIVE: ['No live auctions right now', 'Look under Upcoming for the next one.'], UPCOMING: ['No upcoming auctions', 'New auctions appear here once AgriConnect approves them.'], FINISHED: ['No finished auctions yet', 'Results appear here after an auction closes.'] };

export default function AuctionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [phase, setPhase] = useState('LIVE');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true });
  const term = useDebouncedValue(search, 300);
  const load = useCallback((quiet) => {
    if (!quiet) setState({ loading: true });
    return apiGetAuctions({ phase, type, search: term, page, limit: 12 }).then((r) => setState({ enabled: r.enabled !== false, rows: r.data || [], pages: r.meta?.totalPages || 0 })).catch((e) => { if (!quiet) setState({ error: describeError(e).message }); });
  }, [phase, type, term, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (phase !== 'LIVE') return undefined; const t = setInterval(() => load(true), 20000); return () => clearInterval(t); }, [load, phase]);
  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const home = SELLER_ROLES.includes(user?.role) ? '/seller?tab=auctions' : '/buyer?tab=auctions';
  const trader = user && [...SELLER_ROLES, 'buyer', 'investor'].includes(user.role);

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '28px 20px 56px' }}>
      <PageHeader icon="chart" title="eAuction" description="Bid live on crops that an approved laboratory has certified." actions={trader && <Btn variant="ghost" onClick={() => navigate(home)}>My auctions</Btn>} />
      {state.enabled === false ? <EmptyState icon="chart" title="Auctions are not open yet" subtitle="Live auctions will appear here once AgriConnect opens the service." /> : (
        <>
          <Alert tone="info" style={{ marginBottom: 18 }}>The buyer pays the seller directly. AgriConnect does not collect or hold money.</Alert>
          <Tabs tabs={PHASES} active={phase} onChange={reset(setPhase)} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))', gap: 14, maxWidth: 560 }}>
            <Select id="auc-type" label="Type" value={type} onChange={reset(setType)} options={[['', 'All auctions'], ['SELLER', 'Seller auctions'], ['PROCUREMENT', 'Buyers looking for offers']]} />
            <Input id="auc-search" label="Search" value={search} onChange={reset(setSearch)} placeholder="Crop, variety, city or number" maxLength={80} />
          </div>
          {state.loading && <LoadingState label="Loading auctions…" />}
          {state.error && <ErrorState message={state.error} onRetry={() => load()} />}
          {state.rows?.length === 0 && <EmptyState icon="chart" title={EMPTY[phase][0]} subtitle={EMPTY[phase][1]} />}
          {state.rows?.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(330px,100%),1fr))', gap: 16 }}>{state.rows.map((a) => <AuctionCard key={a.id} a={a} />)}</div>}
          {state.pages > 1 && (
            <nav aria-label="Pages" style={{ display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center', marginTop: 24, fontSize: 13 }}>
              <Btn size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Btn>Page {page} of {state.pages}<Btn size="sm" variant="ghost" disabled={page >= state.pages} onClick={() => setPage(page + 1)}>Next</Btn>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
