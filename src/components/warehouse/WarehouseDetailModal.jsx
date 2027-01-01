import { MapLink } from '../ui/LocationPicker';
import T from '../../theme';
import { Btn } from '../ui';
import { amber, Modal } from './shared';

import Icon from '../ui/Icon';
// ─── WAREHOUSE DETAIL MODAL ───────────────────────────────────────────────────
export const WarehouseDetailModal = ({ w, onClose, onBook }) => (
  <Modal title={w.name} onClose={onClose} width={600}>
    <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
      {w.certifications.map(c=><span key={c} style={{background:'#EAF1EB',color:'#256B4A',fontSize:12,fontWeight:600,padding:'3px 9px',borderRadius:10}}><Icon name="check" /> {c}</span>)}
    </div>
    <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:10,marginBottom:16}}>
      {[['Type',w.type],['Location',<>{w.city}, {w.province} <MapLink gps={w.gps} /></>],['Total Capacity',`${w.capacity.toLocaleString()} tons`],['Available',`${w.available.toLocaleString()} tons`],['Rate',`₨${w.pricePerTon}/ton/month`],['Min. Duration',`${w.minDuration} days`],['Established',w.established],['Manager',w.manager]].map(([k,v])=>(
      <div key={k} style={{background:T.surface,borderRadius:8,padding:'10px 12px'}}>
        <div style={{fontSize:12,color:T.muted,fontWeight:600,letterSpacing:0.5,marginBottom:2}}>{k}</div>
        <div style={{fontSize:13,fontWeight:600,color:T.text}}>{v}</div>
      </div>
    ))}
    </div>
    <div style={{marginBottom:14}}>
      <div style={{fontSize:12,fontWeight:600,color:T.muted,marginBottom:6,letterSpacing:0.5}}>Facilities</div>
      <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:4}}>
        {w.features.map(f=><div key={f} style={{fontSize:12,color:T.text}}><Icon name="check" /> {f}</div>)}
      </div>
    </div>
    <div style={{marginBottom:14}}>
      <div style={{fontSize:12,fontWeight:600,color:T.muted,marginBottom:6,letterSpacing:0.5}}>Accepts commodities</div>
      <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
        {w.commodities.map(c=><span key={c} style={{background:'#EDF2F7',color:'#2F5D8A',fontSize:12,fontWeight:600,padding:'3px 9px',borderRadius:8}}>{c}</span>)}
      </div>
    </div>
    <div style={{marginBottom:14}}>
      <div style={{fontSize:12,fontWeight:600,color:T.muted,marginBottom:6,letterSpacing:0.5}}>BANK PARTNERS (for DWR financing)</div>
      <div style={{display:'flex',flexWrap:'wrap',gap:5}}>
        {w.bankPartners.map(b=><span key={b} style={{background:'#FBF4E3',color:amber,fontSize:12,fontWeight:600,padding:'3px 9px',borderRadius:8}}><Icon name="bank" /> {b}</span>)}
      </div>
    </div>
    <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:8}}>
      <Btn variant="primary" style={{padding:'11px'}} onClick={()=>{onClose();onBook(w);}}>Book Storage</Btn>
      {w.phone ? (
        <a href={`tel:${w.phone}`} style={{textDecoration:'none'}}><Btn variant="ghost" style={{width:'100%'}}><Icon name="phone" /> Call {w.manager || 'Manager'} · {w.phone}</Btn></a>
      ) : (
        <Btn variant="ghost" disabled>Contact details not listed</Btn>
      )}
    </div>
  </Modal>
);
