/** Meta (Facebook / Instagram) Pixel, for the Meta Ads campaigns.
 *  - Off until the visitor accepts advertising cookies (French/EU law: CNIL, GDPR). Choice kept in localStorage.
 *  - The pixel ID is public (it is visible in every site that uses a pixel), so it can live in the front end.
 *  - Events sent: PageView (every page), CompleteRegistration (new account), InitiateCheckout (a payment opens),
 *    StartTrial / Subscribe / Purchase (back from the checkout with ?checkout=success). */

export const META_PIXEL_ID: string = (import.meta.env.VITE_META_PIXEL_ID as string | undefined) || '1150383341245955'; // Storyit pixel (Meta Events Manager)

const CONSENT_KEY = 'storyit:ads-consent';
const PENDING_KEY = 'storyit:pixel-checkout';
const SIGNUP_KEY = 'storyit:pixel-signup';
export const CONSENT_EVENT = 'storyit:consent';

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[][]; loaded: boolean; version: string; push: Fbq };
declare global { interface Window { fbq?: Fbq; _fbq?: Fbq } }

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};

/** 'yes' | 'no' | null (not asked yet) */
export const adsConsent = (): 'yes' | 'no' | null => {
  const v = store.get(CONSENT_KEY);
  return v === 'yes' || v === 'no' ? v : null;
};

export function setAdsConsent(v: 'yes' | 'no') {
  store.set(CONSENT_KEY, v);
  window.dispatchEvent(new Event(CONSENT_EVENT));
  if (v === 'yes') { loadPixel(); track('PageView'); }
}

let loaded = false;
/** Meta's standard loader, only once, only with consent and a pixel ID. */
function loadPixel() {
  if (loaded || !META_PIXEL_ID || adsConsent() !== 'yes' || typeof window === 'undefined') return;
  loaded = true;
  if (!window.fbq) {
    const f = function (...args: unknown[]) { f.callMethod ? f.callMethod(...args) : f.queue.push(args); } as Fbq;
    f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    window.fbq = f; window._fbq = f;
    const s = document.createElement('script');
    s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  window.fbq!('init', META_PIXEL_ID);
}

/** Sends one event (silently ignored without consent or pixel ID). */
export function track(event: string, params?: Record<string, unknown>) {
  if (!META_PIXEL_ID || adsConsent() !== 'yes') return;
  loadPixel();
  window.fbq?.('track', event, params ?? {});
}

/** A payment window is about to open: remember what is being bought, to report it when the customer comes back. */
export function trackCheckoutStart(product: string, value: number, trial: boolean) {
  store.set(PENDING_KEY, JSON.stringify({ product, value, trial, at: Date.now() }));
  track('InitiateCheckout', { content_name: product, value, currency: 'USD' });
}

/** Back from the checkout with ?checkout=success: report the trial / subscription / pack once. */
export function trackCheckoutSuccess() {
  const raw = store.get(PENDING_KEY);
  store.del(PENDING_KEY);
  if (!raw) return;
  try {
    const p = JSON.parse(raw) as { product: string; value: number; trial: boolean; at: number };
    if (Date.now() - p.at > 2 * 3600_000) return; // too old to be this checkout
    if (p.trial) track('StartTrial', { content_name: p.product, value: p.value, currency: 'USD', predicted_ltv: p.value * 3 });
    else if (p.product.startsWith('pack')) track('Purchase', { content_name: p.product, value: p.value, currency: 'USD' });
    else { track('Subscribe', { content_name: p.product, value: p.value, currency: 'USD', predicted_ltv: p.value * 3 });
      track('Purchase', { content_name: p.product, value: p.value, currency: 'USD' }); }
  } catch { /* ignore */ }
}

/** First visit of a brand-new account in the app (created less than a day ago): reported once per browser. */
export function trackSignup(userId: string, createdAt: string) {
  if (Date.now() - Date.parse(createdAt) > 86_400_000) return;
  const done = store.get(SIGNUP_KEY);
  if (done === userId) return;
  if (adsConsent() !== 'yes') return; // asked again later if they accept within the day
  store.set(SIGNUP_KEY, userId);
  track('CompleteRegistration', { status: true });
}

/** Called once at start-up: loads the pixel right away when the visitor already accepted. */
export function initPixel() { loadPixel(); }
