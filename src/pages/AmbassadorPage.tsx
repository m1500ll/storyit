import { ArrowRight, Check, Copy, Loader2, Megaphone, PlayCircle, Sparkles, Wallet } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useSeo } from '@/lib/seo';
import { affiliate } from '@/services/affiliate';

const field = 'mt-1 h-12 w-full rounded-xl border border-line/10 bg-ink-950 px-4 text-base text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60';
const EARN = [['Creator', 29], ['Pro', 59], ['Studio', 99]] as const;
const TIME = [['15', '15 min / jour'], ['30', '30 min / jour'], ['60', '1 h / jour'], ['120', '2 h ou plus']] as const;

/** the 3 videos an ambassador posts (same "here is the method" format as the TikTok tutorials that work) */
const SCRIPTS = [
  { title: 'Format 1 · « La pépite » (le plus efficace)', lines: [
    'Filme l’écran de ton ordi ou de ton téléphone avec ton téléphone (pas besoin de montrer ton visage). Ajoute de gros sous-titres, mot par mot.',
    'Accroche : « Créer des vidéos de fruits IA virales en 2 minutes ? C’est une pépite que j’ai trouvée il y a quelques jours. »',
    'Montre : storyit.fun → tu tapes ton idée en une ligne → tu choisis les personnages → « Générer ».',
    'Fais jouer la vidéo finie quelques secondes : personnages, voix, sous-titres, musique.',
    'Fin : « Tu veux le lien ? Commente FRUIT et je te l’envoie. » (réponds à chacun à la main, et mets aussi le lien dans ta bio)'] },
  { title: 'Format 2 · Le tuto face caméra', lines: [
    'Accroche face caméra, une phrase qui parle d’un problème : « Arrête de passer des heures à monter tes vidéos. »',
    '« Je te montre un site qui crée toute la vidéo à ta place. Il s’appelle Storyit. »',
    'Alterne ton visage et l’écran : l’idée tapée, la génération, la vidéo finie.',
    'Fin : « C’est tout. Commente IA et je t’envoie le lien. »'] },
  { title: 'Format 3 · « Génère-moi… »', lines: [
    'Enchaîne 3 idées dites à voix haute, chacune suivie de la vidéo créée : « Génère-moi une banane qui trouve une enveloppe pleine de billets… »',
    'Ne dis le nom du site qu’à la fin : « Le site qui fait toutes ces vidéos s’appelle Storyit. Lien en bio. »'] },
  { title: 'Format 4 · Débutant vs expert', lines: [
    'Accroche : « La différence entre un débutant et un expert sur Storyit. »',
    'Le débutant : il crée une vidéo au hasard, la poste, fait 500 vues.',
    'L’expert : il choisit UNE niche (Fruit Drama), fait une série « Partie 1, 2, 3 », et poste la suite en réponse aux commentaires qui la réclament.',
    'Fin : « Et toi, t’es quel niveau ? Lien en bio. »'] },
];

/** Public ambassador programme: anyone (18+) signs up and gets a partner link, a live dashboard and the videos to post. */
export default function AmbassadorPage() {
  useSeo({ title: 'Deviens ambassadeur Storyit', description: 'Fais découvrir Storyit et touche 30 % sur chaque client que tu ramènes. Inscription gratuite, vidéos à poster fournies.', path: '/ambassadeur' });
  const [form, setForm] = useState({ name: '', email: '', tiktok: '', availability: '30', adult: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ link: string; dashboard: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { const r = await affiliate.apply(form); setDone({ link: r.link, dashboard: r.dashboard }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    catch (err) { setError(err instanceof Error ? err.message : 'L’inscription n’a pas pu se faire. Réessaie.'); }
    finally { setBusy(false); }
  };
  const copy = async () => { if (!done) return; try { await navigator.clipboard.writeText(done.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* manual copy */ } };

  return (
    <div className="min-h-screen bg-ink-950 text-zinc-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Link to="/" aria-label="Storyit, accueil" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60"><Logo /></Link>
        <a href="#form" className="touch-hit text-sm font-semibold text-violet-300 hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">Je m’inscris</a>
      </header>

      {done ? (
        <main className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-300"><Check className="h-3.5 w-3.5" aria-hidden /> Inscription validée</p>
          <h1 className="mt-4 text-balance font-display text-4xl leading-tight text-zinc-50 sm:text-5xl">Bienvenue dans l’équipe, {form.name} !</h1>
          <section className="surface mt-8 rounded-2xl p-5" aria-labelledby="amb-link">
            <h2 id="amb-link" className="font-display text-xl text-zinc-50">1. Ton lien perso</h2>
            <p className="mt-1 text-sm text-zinc-400">Mets-le dans ta bio TikTok. Chaque client qui s’abonne après avoir cliqué dessus te rapporte 30 %.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <code className="min-w-0 flex-1 break-all rounded-xl bg-ink-950 px-4 py-3 text-sm text-violet-200">{done.link}</code>
              <button type="button" onClick={() => void copy()} className="touch-hit inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">
                {copied ? <><Check className="h-4 w-4" aria-hidden /> Copié</> : <><Copy className="h-4 w-4" aria-hidden /> Copier</>}
              </button>
            </div>
            <a href={done.dashboard} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">
              <Wallet className="h-4 w-4" aria-hidden /> Mon tableau de gains (garde ce lien en favori) <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          </section>
          <section className="surface mt-4 rounded-2xl p-5" aria-labelledby="amb-start">
            <h2 id="amb-start" className="font-display text-xl text-zinc-50">2. Crée ta première vidéo</h2>
            <p className="mt-1 text-sm text-zinc-400">Crée ton compte Storyit et prends l’essai gratuit de 3 jours : tu fais ta première vidéo de fruits IA, que tu montreras dans tes posts.</p>
            <Link to="/login?mode=signup" className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl border border-line/15 px-4 text-sm font-semibold text-zinc-100 hover:bg-line/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">Créer mon compte Storyit <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </section>
          <section className="mt-4" aria-labelledby="amb-scripts">
            <h2 id="amb-scripts" className="font-display text-xl text-zinc-50">3. Les vidéos à poster</h2>
            <p className="mt-1 text-sm text-zinc-400">Une vidéo par jour, c’est l’idéal. Les meilleures font 20 à 45 secondes et montrent le résultat très vite. Tourne-les à ta façon, avec ton téléphone.</p>
            <div className="mt-3 grid gap-3">
              {SCRIPTS.map((s) => (
                <div key={s.title} className="surface rounded-2xl p-5">
                  <p className="flex items-center gap-2 font-semibold text-zinc-100"><PlayCircle className="h-4 w-4 text-violet-300" aria-hidden /> {s.title}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-300">{s.lines.map((l) => <li key={l}>{l}</li>)}</ol>
                </div>
              ))}
            </div>
          </section>
          <section className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-500/[0.07] p-5 text-sm text-amber-100" aria-labelledby="amb-rules">
            <h2 id="amb-rules" className="font-semibold text-amber-200">Les règles</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Indique « collaboration commerciale » ou « publicité » sur tes vidéos (c’est la loi en France).</li>
              <li>Ne promets jamais de gains (« tu vas gagner 1 000 € ») : montre l’outil, c’est tout.</li>
              <li>Pas de spam, pas de faux avis, pas de pub payante avec le nom Storyit sans accord.</li>
            </ul>
          </section>
        </main>
      ) : (
        <main className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
          <section className="grid items-center gap-10 py-6 lg:grid-cols-[1.1fr_1fr]">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-violet-200"><Megaphone className="h-3.5 w-3.5" aria-hidden /> Programme ambassadeur</p>
              <h1 className="mt-4 text-balance font-display text-4xl leading-[1.05] text-zinc-50 sm:text-6xl">Un complément de revenu, depuis ton téléphone</h1>
              <p className="mt-4 max-w-xl text-lg text-zinc-300">Fais découvrir Storyit, l’outil qui crée des vidéos de fruits IA virales, et touche <strong className="text-zinc-50">30 % sur chaque client que tu ramènes</strong>.</p>
              <ul className="mt-6 space-y-2 text-zinc-300">
                {['Inscription gratuite, sans expérience', '4 formats de vidéos testés, expliqués étape par étape', 'Tes gains en direct sur ton tableau de bord'].map((t) => (
                  <li key={t} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />{t}</li>
                ))}
              </ul>
              <div className="mt-6 grid max-w-md grid-cols-3 gap-2">
                {EARN.map(([plan, price]) => (
                  <div key={plan} className="surface rounded-xl p-3 text-center">
                    <p className="text-[11px] text-zinc-500">Client {plan}</p>
                    <p className="font-display text-2xl tabular-nums text-emerald-300">{(price * 0.3).toFixed(2).replace('.', ',')} $</p>
                    <p className="text-[10px] text-zinc-500">pour toi</p>
                  </div>
                ))}
              </div>
            </div>
            <form id="form" onSubmit={(e) => void submit(e)} className="surface scroll-mt-6 rounded-2xl p-6" noValidate>
              <h2 className="flex items-center gap-2 font-display text-2xl text-zinc-50"><Sparkles className="h-5 w-5 text-violet-300" aria-hidden /> Je deviens ambassadeur</h2>
              <label className="mt-5 block text-sm text-zinc-300" htmlFor="amb-name">Prénom</label>
              <input id="amb-name" name="given-name" autoComplete="given-name" required className={field} placeholder="Ex. Lucas…" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <label className="mt-4 block text-sm text-zinc-300" htmlFor="amb-email">E-mail</label>
              <input id="amb-email" name="email" type="email" autoComplete="email" spellCheck={false} required className={field} placeholder="Ex. lucas@gmail.com…" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <label className="mt-4 block text-sm text-zinc-300" htmlFor="amb-tiktok">Ton compte TikTok <span className="text-zinc-500">(facultatif)</span></label>
              <input id="amb-tiktok" name="tiktok" autoComplete="off" spellCheck={false} className={field} placeholder="Ex. @lucas.fruits…" value={form.tiktok} onChange={(e) => setForm({ ...form, tiktok: e.target.value })} />
              <p className="mt-4 text-sm text-zinc-300">Temps disponible</p>
              <div role="radiogroup" aria-label="Temps disponible" className="mt-1 grid grid-cols-2 gap-2">
                {TIME.map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={form.availability === id} onClick={() => setForm({ ...form, availability: id })}
                    className={cn('touch-hit h-11 rounded-xl border text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60', form.availability === id ? 'border-violet-500 bg-violet-600/20 text-violet-100' : 'border-line/10 text-zinc-300 hover:border-violet-400/40')}>{label}</button>
                ))}
              </div>
              <label className="mt-4 flex items-start gap-2 text-sm text-zinc-300">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-violet-500" checked={form.adult} onChange={(e) => setForm({ ...form, adult: e.target.checked })} />
                <span>J’ai 18 ans ou plus et j’accepte le <a href="#reglement" className="text-violet-300 underline-offset-2 hover:underline">règlement du programme</a>.</span>
              </label>
              <button type="submit" disabled={busy}
                className="touch-hit mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-base font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60 disabled:opacity-60">
                {busy ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Inscription…</> : <>Recevoir mon lien perso <ArrowRight className="h-4 w-4" aria-hidden /></>}
              </button>
              <p className="mt-2 text-xs text-coral-300" aria-live="polite">{error}</p>
            </form>
          </section>
          <section id="reglement" className="mt-10 rounded-2xl border border-line/10 p-5 text-xs leading-relaxed text-zinc-500">
            <h2 className="text-sm font-semibold text-zinc-300">Règlement du programme</h2>
            <p className="mt-2">Commission de 30 % sur le premier paiement de chaque client qui s’abonne dans les 7 jours après avoir cliqué sur ton lien. Les gains s’affichent sur ton tableau de bord et sont versés à la demande, une fois le paiement du client confirmé (hors remboursement ou litige). Aucun revenu n’est garanti : tes gains dépendent uniquement des clients que tu ramènes. Programme réservé aux personnes majeures. Storyit peut fermer un compte ambassadeur en cas de spam, de promesse de gains ou de fraude.</p>
          </section>
        </main>
      )}
    </div>
  );
}
