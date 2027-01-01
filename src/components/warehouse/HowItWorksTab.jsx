import T from '../../theme';
import { Card } from '../ui';
import { amber } from './shared';

import Icon from '../ui/Icon';
// ─── HowItWorksTab ───
export function HowItWorksTab() {
  return (
    <div>
      <div style={{display:'grid',gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))',gap:20,marginBottom:28}}>
        {/* Storage flow */}
        <Card>
          <h3 style={{margin:'0 0 18px',fontSize:15,fontWeight:600,color:T.green}}><Icon name="store" /> How Storage Works</h3>
          {[
            ['1','Browse Warehouses','Search by commodity, location, and storage type. Compare rates and facilities.'],
            ['2','Book & Confirm','Select duration, pay the booking fee, and schedule your delivery date.'],
            ['3','Deliver Commodity','Bring your goods to the warehouse. They are weighed and quality-checked on arrival.'],
            ['4','Receive DWR','You receive a Digital Warehouse Receipt, the platform record of what the warehouse holds for you.'],
            ['5','Sell or Finance','Use the DWR to get a bank loan, or sell from storage directly on the marketplace.'],
          ].map(([n,title,desc])=>(
            <div key={n} style={{display:'flex',gap:12,marginBottom:14}}>
              <div style={{width:26,height:26,borderRadius:'50%',background:T.green,color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:600,fontSize:12,flexShrink:0}}>{n}</div>
              <div><div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:2}}>{title}</div><div style={{fontSize:12,color:T.muted,lineHeight:1.5}}>{desc}</div></div>
            </div>
          ))}
        </Card>

        {/* DWR financing flow */}
        <Card>
          <h3 style={{margin:'0 0 18px',fontSize:15,fontWeight:600,color:amber}}><Icon name="bank" /> DWR Bank Financing</h3>
          {[
            ['1','Get a DWR','After storing your commodity, you receive a Digital Warehouse Receipt (DWR).'],
            ['2','Apply for Loan','Choose a bank product and the goods to use. Each bank sets its own limits, rates and fees.'],
            ['3','Goods Go on Hold','You cannot sell or collect the goods while they secure the loan.'],
            ['4','Receive Financing','If the bank approves, it sends the money to you directly.'],
            ['5','Repay & Release','After you repay in full, the bank releases the goods and the warehouse confirms it.'],
          ].map(([n,title,desc])=>(
            <div key={n} style={{display:'flex',gap:12,marginBottom:14}}>
              <div style={{width:26,height:26,borderRadius:'50%',background:'#7A5208',color:'#fff',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:600,fontSize:12,flexShrink:0}}>{n}</div>
              <div><div style={{fontWeight:600,fontSize:13,color:T.text,marginBottom:2}}>{title}</div><div style={{fontSize:12,color:T.muted,lineHeight:1.5}}>{desc}</div></div>
            </div>
          ))}
        </Card>
      </div>

      {/* Note */}
      <Card style={{background:'#F7F8F5',border:`1px solid ${T.border}`}}>
        <div style={{fontWeight:600,fontSize:13,color:T.green,marginBottom:6}}><Icon name="info" /> About Digital Receipts</div>
        <p style={{fontSize:12,color:T.muted,lineHeight:1.65,margin:0}}>A Digital Warehouse Receipt records the goods a warehouse is holding for you. It is a platform record, not a bank instrument: any loan against it is decided and priced by the bank, and any insurance is offered under the warehouse's own terms.</p>
      </Card>
    </div>
  );
}
