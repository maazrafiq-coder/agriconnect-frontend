import T from '../../theme';
import { Btn, Card } from '../ui';
import { StatusPill, Stars } from './shared';

import Icon from '../ui/Icon';
// ─── WAREHOUSE CARD ───────────────────────────────────────────────────────────
export const WarehouseCard = ({ w, onBook, onView }) => {
  const pct = Math.round((w.capacity-w.available)/w.capacity*100);
  const available = w.available>0;
  return (
    <Card onClick={()=>onView(w)}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:12}}>
        <div>
          <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}>
            <span style={{fontSize:18}}><Icon name={w.type==='Cold Storage'?'snow':'store'} size="lg" /></span>
            <span style={{fontWeight:600,fontSize:14,color:T.green}}>{w.name}</span>
          </div>
          <div style={{fontSize:12,color:T.muted}}><Icon name="pin" /> {w.city}, {w.province}</div>
        </div>
        <StatusPill status={available?'available':'full'}/>
      </div>

      {/* Capacity bar */}
      <div style={{marginBottom:14}}>
        <div style={{display:'flex',justifyContent:'space-between',fontSize:12,color:T.muted,marginBottom:4}}>
          <span>Capacity used: {pct}%</span>
          <span><strong style={{color:T.green}}>{w.available.toLocaleString()}</strong> / {w.capacity.toLocaleString()} {w.unit} free</span>
        </div>
        <div style={{height:6,background:'#E5EAE5',borderRadius:3,overflow:'hidden'}}>
          <div style={{height:'100%',width:`${pct}%`,background:pct>85?T.danger:pct>60?T.warn:T.teal,borderRadius:3,transition:'width 0.3s'}}/>
        </div>
      </div>

      {/* Key info */}
      <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:8,marginBottom:12}}>
        {[['Rate',`₨${w.pricePerTon}/ton/mo`],['Type',w.type],['Accepts',w.commodities.slice(0,2).join(', ')+'…'],['Banks',`${w.bankPartners.length} partners`]].map(([k,v])=>(
          <div key={k} style={{background:T.surface,borderRadius:7,padding:'7px 10px'}}>
            <div style={{fontSize:12,color:T.muted,marginBottom:1}}>{k.split(' ')[0]} <span style={{color:T.muted,fontWeight:600}}>{k.split(' ')[1]}</span></div>
            <div style={{fontSize:12,fontWeight:600,color:T.text}}>{v}</div>
          </div>
        ))}
      </div>

      <div style={{display:'flex',gap:4,flexWrap:'wrap',marginBottom:12}}>
        {w.certifications.map(c=><span key={c} style={{background:'#EAF1EB',color:'#256B4A',fontSize:12,fontWeight:600,padding:'2px 7px',borderRadius:8}}><Icon name="check" /> {c}</span>)}
        {w.insuranceAvailable&&<span style={{background:'#EAF1EB',color:T.tealText,fontSize:12,fontWeight:600,padding:'2px 7px',borderRadius:8}}><Icon name="shield" /> Insurance Available</span>}
      </div>

      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <Stars r={w.rating}/><span style={{fontSize:12,color:T.muted,marginLeft:4}}>({w.reviews})</span>
        <Btn variant="primary" size="sm" disabled={!available} onClick={e=>{e.stopPropagation();onBook(w);}}>
          {available?'Book Storage':'Full'}
        </Btn>
      </div>
    </Card>
  );
};
