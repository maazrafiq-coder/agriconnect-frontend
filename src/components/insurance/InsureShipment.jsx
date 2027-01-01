// "Insure this shipment" on a booked transport card. Shown only while eInsurance is open.
import { useEffect, useState } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import { apiGetInsuranceProducts } from '../../lib/api';
import { Btn } from '../ui';

function InsureButton({ id }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => { let gone = false; apiGetInsuranceProducts().then((r) => !gone && setOpen(!!r?.enabled)).catch(() => {}); return () => { gone = true; }; }, []);
  return open ? <Btn variant="ghost" size="sm" onClick={() => navigate(`/insurance?category=TRANSPORT&subject=${id}`)}>Insure this shipment</Btn> : null;
}
export default function InsureShipment({ id }) { return useInRouterContext() ? <InsureButton id={id} /> : null; }
