import { useNavigate } from 'react-router-dom';
import Footer from '../components/Footer';
import { useCms } from '../lib/cms';
import T from '../theme';

// Honest, minimal support/legal pages. The Terms text below is a plain-language
// summary of how the platform works — the operator should replace it with
// counsel-reviewed terms before public launch.
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || '';

function Shell({ title, intro, children }) {
  return (
    <div>
      <div style={{ maxWidth: 760, margin: '0 auto', padding: '36px 20px 48px' }}>
        <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 600, color: T.green }}>{title}</h1>
        {intro && <p style={{ margin: '0 0 22px', color: T.muted, fontSize: 14, lineHeight: 1.6 }}>{intro}</p>}
        {children}
      </div>
      <Footer />
    </div>
  );
}
const H = ({ children }) => <h2 style={{ margin: '24px 0 6px', fontSize: 17, fontWeight: 600, color: T.green }}>{children}</h2>;
const P = ({ children }) => <p style={{ margin: '0 0 10px', fontSize: 15, lineHeight: 1.7, color: T.text }}>{children}</p>;

export function HelpPage() {
  const navigate = useNavigate();
  const c = useCms('help');
  return (
    <Shell title={c('title')} intro={c('intro')}>
      <H>{c('buying.heading')}</H>
      <P>{c('buying.text')}</P>
      <H>{c('selling.heading')}</H>
      <P>{c('selling.text')}</P>
      <H>Quality testing, transport and storage</H>
      <P>Book a lab from the <a href="/testing" onClick={e => { e.preventDefault(); navigate('/testing'); }}>Testing</a> page, request a quote from a transporter on the <a href="/transport" onClick={e => { e.preventDefault(); navigate('/transport'); }}>Transport</a> page, and store goods in a verified <a href="/warehouse" onClick={e => { e.preventDefault(); navigate('/warehouse'); }}>warehouse</a>. Prices for transport are set by the provider's quote; you accept it before anything is booked.</P>
      <H>{c('notifications.heading')}</H>
      <P>{c('notifications.text')}</P>
      <H>Still stuck?</H>
      <P>See <a href="/contact" onClick={e => { e.preventDefault(); navigate('/contact'); }}>Contact Us</a>.</P>
    </Shell>
  );
}

export function DisputesPage() {
  const c = useCms('disputes');
  return (
    <Shell title={c('title')} intro={c('intro')}>
      <H>{c('step1.heading')}</H>
      <P>{c('step1.text')}</P>
      <H>{c('step2.heading')}</H>
      <P>{c('step2.text')}</P>
      <H>{c('step3.heading')}</H>
      <P>{c('step3.text')}</P>
    </Shell>
  );
}

export function ContactPage() {
  const c = useCms('contact');
  return (
    <Shell title={c('title')} intro={c('intro')}>
      {SUPPORT_EMAIL
        ? <P>Email us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</P>
        : <P>For account, order or listing issues, please use the dispute option on the order, or the message thread on the relevant offer or booking — it reaches the right person with the full context.</P>}
      <P>{c('kyc')}</P>
    </Shell>
  );
}

export function TermsPage() {
  const c = useCms('terms');
  return (
    <Shell title={c('title')} intro={c('intro')}>
      <H>{c('who.heading')}</H>
      <P>{c('who.text')}</P>
      <H>{c('listings.heading')}</H>
      <P>{c('listings.text')}</P>
      <H>{c('fees.heading')}</H>
      <P>{c('fees.text')}</P>
      <H>{c('providers.heading')}</H>
      <P>{c('providers.text')}</P>
      <H>{c('conduct.heading')}</H>
      <P>{c('conduct.text')}</P>
      <P style={{ color: T.muted }}>{c('disclaimer')}</P>
    </Shell>
  );
}
