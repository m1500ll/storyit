// Where a visitor comes from (an ad link ?utm_source=facebook&utm_content=pubA, a click id from Meta / TikTok /
// Google, or the referring site), remembered in this browser on arrival and attached once to the account just after
// sign-up (database function set_attribution). The owner sees it in the admin dashboard ("D'où viennent les clients").
import { repository } from '@/services/repository';

const KEY = 'storyit:attribution';
const MAX_AGE = 30 * 86_400_000;
export type Attribution = { source: string; medium?: string; campaign?: string; content?: string; ref?: string; landing?: string; at: string };

const clean = (v: string | null | undefined, n = 80) => (v ? v.trim().slice(0, n) : undefined);
/** a referring site in a few letters: facebook, instagram, tiktok, google, youtube… or its domain */
function siteOf(host: string): string {
  const h = host.replace(/^www\.|^m\.|^l\.|^lm\./, '');
  for (const [k, re] of [['facebook', /facebook\.com|fb\.com|fb\.me/], ['instagram', /instagram\.com/], ['tiktok', /tiktok\.com/], ['google', /^google\./],
    ['youtube', /youtube\.com|youtu\.be/], ['bing', /bing\.com/], ['discord', /discord/], ['twitter', /twitter\.com|^x\.com|t\.co$/], ['snapchat', /snapchat\.com/]] as const) if (re.test(h)) return k;
  return h;
}

/** remembers where this visit comes from (call once at start-up). A paid link (utm / click id) replaces an older
 *  plain visit; a plain visit from another site never replaces an ad link. */
export function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search);
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    // coming back from a sign-in or payment page is not a source
    const external = !!ref && ref !== window.location.hostname && !ref.endsWith('storyit.fun') && !/accounts\.google\.|supabase\.co$|whop\.com$|stripe\.com$|paddle\.|dodopayments|appleid\.apple\.com/.test(ref);
    const clickSource = q.get('fbclid') ? 'facebook' : q.get('ttclid') ? 'tiktok' : q.get('gclid') ? 'google' : null;
    const utm = clean(q.get('utm_source'), 40)?.toLowerCase();
    const source = utm ?? clickSource ?? (external ? siteOf(ref) : null);
    if (!source) return;
    const paid = !!utm || !!clickSource;
    const old = readAttribution();
    if (old && !paid) return; // keep the first source when this visit is not from an ad link
    const a: Attribution = { source, medium: clean(q.get('utm_medium'), 40) ?? (clickSource ? 'paid' : 'referral'), campaign: clean(q.get('utm_campaign')),
      content: clean(q.get('utm_content')), ref: external ? siteOf(ref) : undefined, landing: window.location.pathname.slice(0, 120), at: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(a));
  } catch { /* storage blocked or odd referrer: nothing remembered */ }
}

export function readAttribution(): Attribution | null {
  try {
    const a = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Attribution | null;
    return a && Date.now() - Date.parse(a.at) < MAX_AGE ? a : null;
  } catch { return null; }
}

/** attaches the remembered source to the signed-in account (new accounts only, once); forgets it unless the call failed */
export async function claimAttribution() {
  const a = readAttribution();
  if (!a) return;
  try {
    const r = await repository.setAttribution(a);
    if (r !== 'not_signed_in') localStorage.removeItem(KEY);
  } catch { /* network error: try again next time */ }
}
