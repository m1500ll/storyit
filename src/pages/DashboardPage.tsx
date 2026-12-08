import { ArrowRight, Clapperboard, Languages, Plus, Scissors, Sparkles } from 'lucide-react';
import { ClipVisual } from '@/components/clips/ClipPromo';
import { CREDIT_COSTS, DUB_CREDITS_PER_MIN, formatCredits, VIDEO_30S_TOTAL } from '@/services/credits';
import { useNavigate } from 'react-router-dom';
import { DistributionOverview } from '@/components/dashboard/DistributionOverview';
import { PromptStudioHero } from '@/components/dashboard/PromptStudioHero';
import { CommunityCard } from '@/components/community/Community';
import { Button, Card, CreditCard, PageHeader } from '@/components/ui';
import { useProfile } from '@/hooks/useStore';
import { posterSrc } from '@/data/showcase';

export default function DashboardPage() {
  const { data: profile } = useProfile();
  const isAdmin = !!(profile as { is_admin?: boolean } | null)?.is_admin;
  const navigate = useNavigate();

  return (
    <>
      <PageHeader eyebrow="Accueil" title={profile?.display_name ? `Content de vous revoir, ${profile.display_name.split(' ')[0]}` : 'Votre studio'}
        description="Écrivez votre prochaine histoire, Storyit crée la vidéo."
        actions={<Button variant="secondary" onClick={() => navigate('/app/distribute')}><Plus className="h-4 w-4" />
 Diffuser des vidéos</Button>} />
      {profile && profile.plan === 'free' && (
        <button type="button" onClick={() => navigate('/app/billing')}
          className="mb-6 flex w-full items-center gap-3 rounded-2xl border border-coral-400/40 bg-gradient-to-r from-coral-500/15 via-violet-500/10 to-transparent px-4 py-3 text-left transition hover:border-coral-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-coral-500/15 text-coral-300"><Sparkles className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-zinc-100">Launch offer: Creator at $29/mo instead of $45</span>
            <span className="block text-xs text-zinc-400">50,000 credits every month (up to 14 videos), posting to all your accounts. Cancel anytime.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-coral-300" aria-hidden />
        </button>
      )}
      {/* AI clipping: the owner only (Storyit focuses on AI fruit videos since Dec 2026) */}
      {isAdmin && (
      <section aria-labelledby="dash-clips" className="relative mb-8 overflow-hidden rounded-2xl border border-fuchsia-400/30 bg-gradient-to-br from-violet-600/[0.16] via-ink-900/80 to-coral-500/[0.08] p-5 shadow-[0_0_60px_-28px_rgba(217,70,239,0.7)] md:p-7">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-fuchsia-200"><Sparkles className="h-3 w-3" aria-hidden /> Nouveau · Clips IA</p>
            <h2 id="dash-clips" className="mt-3 text-balance font-display text-3xl leading-tight text-zinc-50 md:text-4xl">Transforme une longue vidéo en clips viraux</h2>
            <p className="mt-2 text-sm text-zinc-300">Ajoute un podcast, une interview ou un live : l’IA trouve jusqu’à 8 moments forts, écrit un titre façon TikTok et des sous-titres animés calés sur la voix.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate('/app/clips/new')}><Scissors className="h-4 w-4" /> Découper une vidéo</Button>
              <span className="text-xs text-zinc-400 tabular-nums">{CREDIT_COSTS.clipMinute} crédits par minute · débités seulement si des clips sont trouvés</span>
            </div>
          </div>
          <ClipVisual compact />
        </div>
      </section>
      )}
      <PromptStudioHero />
      <CommunityCard />
      <Card className="mb-8 overflow-hidden border-coral-400/30 bg-gradient-to-r from-coral-500/[0.08] via-violet-500/[0.06] to-transparent">
        <div className="grid items-center gap-5 sm:grid-cols-[auto_1fr]">
          <video src="/showcase/treize-gemmes-preview.mp4" poster="/showcase/treize-gemmes.webp" muted loop playsInline autoPlay preload="metadata" aria-hidden
            className="mx-auto aspect-[9/16] w-28 rounded-xl border border-line/10 object-cover shadow-lg motion-reduce:hidden sm:w-32" />
          <div className="min-w-0">
            <p className="label mb-2 text-coral-300">Nouveau · Vidéo automatique</p>
            <h2 className="text-balance font-display text-2xl text-zinc-50">Le Creative Studio crée la vidéo finale pour vous</h2>
            <p className="mt-2 text-sm text-zinc-400">ChatGPT dessine les personnages et les scènes, Grok anime chaque plan avec les voix, et le montage est fait pour vous. La vidéo arrive dans votre bibliothèque.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={() => navigate('/app/prompts')}><Clapperboard className="h-4 w-4" /> Créer ma vidéo</Button>
              <span className="text-xs text-zinc-500">{formatCredits(VIDEO_30S_TOTAL)} crédits la vidéo de 30 s · prix affiché avant de lancer · crédits rendus en cas d’échec</span>
            </div>
          </div>
        </div>
      </Card>
      <div className="mb-8"><DistributionOverview /></div>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="min-w-0 overflow-hidden">
          <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <p className="label mb-2">Creative Studio</p>
              <h2 className="text-balance font-display text-2xl text-zinc-50">Fruit Dramas et mini-séries, prêts à poster</h2>
              <p className="mt-2 text-sm text-zinc-400">Choisissez un style de personnages et une durée (30 s, 45 s ou 1 min). Storyit écrit l’histoire avec ses dialogues, dessine les personnages, anime chaque plan avec les voix et fait le montage.</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button variant="secondary" onClick={() => navigate('/app/prompts')}><Clapperboard className="h-4 w-4" /> Ouvrir le Creative Studio</Button>
                <span className="text-xs text-zinc-500 tabular-nums">Dès {formatCredits(VIDEO_30S_TOTAL)} crédits · remboursés si le rendu échoue</span>
              </div>
            </div>
            <div aria-hidden className="flex justify-center gap-2">
              {['banane-honnete', 'chevelure-sans-fin', 'plaque-de-cuisson'].map((s, i) => (
                <img key={s} src={posterSrc(s)} alt="" width={96} height={170} loading="lazy"
                  className={`aspect-[9/16] w-[72px] rounded-xl border border-line/10 object-cover shadow-lg sm:w-[88px] ${i === 1 ? '-translate-y-2' : 'translate-y-2'}`} />
              ))}
            </div>
          </div>
        </Card>
        <CreditCard />
      </div>
      <Card className="mt-6 overflow-hidden border-violet-500/30 bg-violet-500/[0.04]">
        <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="label mb-2">Nouveau · Traduction vidéo</p>
            <h2 className="text-balance font-display text-2xl text-zinc-50">Une vidéo, toutes les langues</h2>
            <p className="mt-2 text-sm text-zinc-400">Envoyez une vidéo verticale : Storyit la traduit en français, anglais ou espagnol avec une nouvelle voix, garde la musique d’origine et remplace les sous-titres incrustés.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button onClick={() => navigate('/app/translate')}><Languages className="h-4 w-4" /> Traduire une vidéo</Button>
              <span className="text-xs text-zinc-500 tabular-nums">{formatCredits(DUB_CREDITS_PER_MIN)} crédits par minute · remboursés en cas d’échec</span>
            </div>
          </div>
          <div aria-hidden className="flex items-center justify-center gap-2">
            {[['fenetres-murees', 'FR'], ['fenetres-murees-en', 'EN']].map(([s, l], i) => (
              <div key={s} className="flex items-center gap-2">
                {i === 1 && <ArrowRight className="h-4 w-4 text-violet-300" />}
                <div className="relative">
                  <img src={posterSrc(s!)} alt="" width={96} height={170} loading="lazy" className="aspect-[9/16] w-[80px] rounded-xl border border-line/10 object-cover shadow-lg sm:w-[92px]" />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">{l}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}
