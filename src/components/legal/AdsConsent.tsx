import { useEffect, useState } from 'react';
import { claimAttribution } from '@/lib/attribution';
import { Link, useLocation } from 'react-router-dom';
import { useProfile } from '@/hooks/useStore';
import { CONSENT_EVENT, META_PIXEL_ID, adsConsent, initPixel, setAdsConsent, track, trackCheckoutSuccess, trackSignup } from '@/lib/metaPixel';

/** Cookie choice for the Meta pixel (asked once, only when a pixel ID is configured), plus the page tracking. */
export function AdsConsent() {
  const { pathname, search } = useLocation();
  const [asked, setAsked] = useState(() => adsConsent() !== null);
  useEffect(() => { initPixel(); const on = () => setAsked(adsConsent() !== null); window.addEventListener(CONSENT_EVENT, on); return () => window.removeEventListener(CONSENT_EVENT, on); }, []);
  // one PageView per page (the router never reloads the page)
  useEffect(() => { track('PageView'); }, [pathname]);
  // back from a payment
  useEffect(() => { if (new URLSearchParams(search).get('checkout') === 'success') trackCheckoutSuccess(); }, [search]);

  if (!META_PIXEL_ID || asked) return null;
  return (
    <div role="dialog" aria-label="Cookies" className={`fixed inset-x-3 ${pathname.startsWith('/app') ? 'bottom-24' : 'bottom-3'} z-[70] mx-auto max-w-md rounded-2xl border border-line/10 bg-ink-900 p-3.5 text-[13px] leading-snug text-zinc-300 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.35)] lg:bottom-4 lg:left-4 lg:right-auto lg:mx-0`}>
      <p>On utilise un cookie publicitaire (Meta) pour mesurer nos pubs. Tu peux refuser, le site marche pareil. <Link to="/privacy" className="underline hover:text-zinc-50">En savoir plus</Link></p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => setAdsConsent('no')} className="touch-hit flex-1 rounded-full border border-line/15 px-4 py-2 font-medium text-zinc-50 transition hover:bg-line/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">Refuser</button>
        <button type="button" onClick={() => setAdsConsent('yes')} className="touch-hit flex-1 rounded-full bg-violet-600 px-4 py-2 font-medium text-white transition hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">Accepter</button>
      </div>
    </div>
  );
}

/** Inside the signed-in app: reports a brand-new account once. */
export function SignupTracker() {
  const { data: profile } = useProfile();
  const [consent, setConsent] = useState(adsConsent);
  useEffect(() => { const on = () => setConsent(adsConsent()); window.addEventListener(CONSENT_EVENT, on); return () => window.removeEventListener(CONSENT_EVENT, on); }, []);
  useEffect(() => { if (profile?.id && profile.created_at) trackSignup(profile.id, profile.created_at); }, [profile?.id, profile?.created_at, consent]);
  useEffect(() => { if (profile?.id) void claimAttribution(); }, [profile?.id]); // where this new account came from
  return null;
}
