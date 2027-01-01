import T from '../../theme';
import { Card } from '../ui';
import { amber, StatusPill, LIEN_LABEL } from './shared';

import Icon from '../ui/Icon';
// ─── DIGITAL WAREHOUSE RECEIPT ─────────────────────────────────────────────────
export const DWRCard = ({ receipt:r, onViewDetails }) => {
  const statusColor = { active:T.teal, lien:T.warn, released:T.muted };
  return (
    <Card style={{borderLeft:`4px solid ${statusColor[r.status]||T.green}`,padding:0,overflow:'hidden'}} onClick={()=>onViewDetails(r)}>
      <div style={{padding:'14px 18px',borderBottom:`1px solid ${T.border}`,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <div>
          <div style={{fontSize:12,fontWeight:600,color:T.muted,letterSpacing:0.5,marginBottom:2}}>Digital warehouse receipt</div>
          <div style={{fontSize:16,fontWeight:600,color:T.green,fontFamily:'monospace'}}>{r.number||r.id}</div>
        </div>
        <StatusPill status={r.status}/>
      </div>
      <div style={{padding:'14px 18px'}}>
        <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:10,marginBottom:12}}>
          <div>
            <div style={{fontSize:12,color:T.muted,fontWeight:600,marginBottom:2}}>COMMODITY</div>
            <div style={{fontSize:13,fontWeight:600,color:T.text}}>{r.commodity}</div>
            <div style={{fontSize:12,color:T.muted}}>{r.variety}</div>
          </div>
          <div>
            <div style={{fontSize:12,color:T.muted,fontWeight:600,marginBottom:2}}>QUANTITY</div>
            <div style={{fontSize:13,fontWeight:600,color:T.text}}>{r.qty} {r.unit}</div>
          </div>
          <div>
            <div style={{fontSize:12,color:T.muted,fontWeight:600,marginBottom:2}}>WAREHOUSE</div>
            <div style={{fontSize:12,color:T.text}}>{r.warehouseName}</div>
            <div style={{fontSize:12,color:T.muted}}><Icon name="pin" /> {r.warehouseCity}</div>
          </div>
          <div>
            <div style={{fontSize:12,color:T.muted,fontWeight:600,marginBottom:2}}>CURRENT VALUE</div>
            {r.currentValue > 0
              ? <div style={{fontSize:14,fontWeight:600,color:T.goldText}}>₨{r.currentValue.toLocaleString()}</div>
              : <div style={{fontSize:12,fontWeight:600,color:T.muted}} title="An admin has not set a price for this commodity yet">Valuation pending</div>}
          </div>
        </div>
        <div style={{display:'flex',gap:6,justifyContent:'space-between',alignItems:'center',flexWrap:'wrap'}}>
          <div style={{fontSize:12,color:T.muted}}>Entry: {r.entryDate} · Expiry: {r.expiryDate}</div>
          {r.lien && (r.lien.status==='active'
            ? <div style={{background:'#FBF4E3',color:amber,fontSize:12,fontWeight:600,padding:'2px 8px',borderRadius:8}}><Icon name="bank" /> Under bank lien: {r.lien.bank}</div>
            : r.lien.status==='pending'
              ? <div style={{background:'#EDF2F7',color:'#2F5D8A',fontSize:12,fontWeight:600,padding:'2px 8px',borderRadius:8}}><Icon name="pending" /> Loan application pending: {r.lien.bank}</div>
              : <div style={{background:'#F2F5F1',color:T.muted,fontSize:12,fontWeight:600,padding:'2px 8px',borderRadius:8}}><Icon name="bank" /> {LIEN_LABEL[r.lien.status] || 'Lien closed'}: {r.lien.bank}</div>)}
          {r.insurance && <div style={{background:'#EAF1EB',color:T.tealText,fontSize:12,fontWeight:600,padding:'2px 8px',borderRadius:8}}><Icon name="shield" /> Insured</div>}
        </div>
      </div>
    </Card>
  );
};
