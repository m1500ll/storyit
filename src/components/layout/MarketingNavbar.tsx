import { Link } from 'react-router-dom';
import { DISCORD_URL, DiscordIcon } from '@/components/community/Community';
import { useAuth } from '@/lib/auth';
import { LangSwitch, LogoMark, ThemeToggle } from '../ui';
import { useLang } from '@/lib/lang';

const LINKS = {
  fr: [['/#how', 'Comment ça marche'], ['/#examples', 'Exemples'], ['/#money', 'Résultats'], ['/#pricing', 'Tarifs'], ['/#faq', 'FAQ']],
  en: [['/en#how', 'How it works'], ['/en#examples', 'Examples'], ['/en#money', 'Results'], ['/en#pricing', 'Pricing'], ['/en#faq', 'FAQ']],
} as const;
const pill = 'touch-hit inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-sm font-semibold sm:px-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0a14]';

/** Floating dark pill bar (same look in light and dark mode): logo, centred links, white "Sign in" and violet "Sign up". */
export function MarketingNavbar({ overlay = false, langTo, studio = false }: { overlay?: boolean; langTo?: string; studio?: boolean }) {
  // studio = the light style C bar of the public pages (white glass, ink text, black button)
  const c = studio
    ? { bar: 'border-line/10 bg-ink-950/80 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)]', text: 'text-zinc-50', link: 'text-zinc-400 hover:bg-line/[0.05] hover:text-zinc-50', icon: 'border-line/15 text-zinc-400 hover:bg-line/[0.05] hover:text-zinc-50', signin: 'bg-transparent text-zinc-50 hover:bg-line/[0.05]', signup: 'bg-violet-600 text-white hover:bg-violet-500' }
    : { bar: 'border-white/10 bg-[linear-gradient(90deg,rgba(18,16,30,0.92),rgba(10,9,18,0.92))] shadow-[0_12px_40px_-12px_rgba(20,10,50,0.6)]', text: 'text-white', link: 'text-white/80 hover:bg-white/[0.06] hover:text-white', icon: 'border-white/15 text-white/80 hover:bg-white/10 hover:text-white', signin: 'bg-white text-violet-700 hover:bg-white/90', signup: 'bg-violet-600 text-white shadow-[0_0_24px_-6px_rgba(139,92,246,0.8)] hover:bg-violet-500' };
  const { session } = useAuth();
  const lang = useLang(); const fr = lang === 'fr';
  return (
    <header className={`sticky top-0 z-40 px-3 pt-3 sm:px-4 ${overlay ? '-mb-[68px] sm:-mb-[76px]' : ''}`}>
      <div className={`mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full border ${c.bar} pl-3 pr-2 backdrop-blur-xl sm:h-16 sm:pl-5`}>
        <Link to={fr ? '/' : '/en'} aria-label={fr ? 'Accueil Storyit' : 'Storyit home'} className={`flex shrink-0 items-center gap-2 rounded-full ${c.text} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400`}>
          <LogoMark className="h-8 w-8" />
          <span className={`hidden text-base font-bold tracking-tight min-[360px]:inline ${c.text}`}>storyit</span>
        </Link>
        <nav aria-label={fr ? 'Menu principal' : 'Main'} className="hidden items-center gap-1 lg:flex">
          {LINKS[lang].map(([href, label]) => (
            <a key={href} href={href} className={`rounded-full px-4 py-2 text-[15px] transition ${c.link} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400`}>{label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {langTo && <LangSwitch lang={lang} to={langTo} className={c.icon} />}
          <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" aria-label={fr ? 'Communauté Discord' : 'Discord community'} title={fr ? 'Rejoindre la communauté' : 'Join the community'}
            className={`group relative hidden h-10 w-10 place-items-center rounded-full border transition hover:border-[#5865F2] sm:grid ${c.icon} hover:bg-[#5865F2] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400`}>
            <DiscordIcon className="h-5 w-5 transition group-hover:scale-110 motion-reduce:transition-none" />
            <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
          </a>
          {!studio && <ThemeToggle className="border-white/15 text-white/70 hover:bg-white/10 hover:text-white" />}
          {session ? (
            <Link to="/app" className={`${pill} bg-violet-600 text-white hover:bg-violet-500`}>{fr ? 'Mon studio' : 'My studio'}</Link>
          ) : (
            <>
              <Link to="/login?mode=signin" className={`${pill} hidden sm:inline-flex ${c.signin}`}>{fr ? 'Connexion' : 'Sign in'}</Link>
              <Link to="/login?mode=signup" className={`${pill} ${c.signup}`}>{fr ? 'Commencer' : 'Get started'}</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
