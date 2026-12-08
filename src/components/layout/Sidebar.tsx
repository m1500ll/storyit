import {
  BarChart3, BookOpen, CalendarDays, Clapperboard, Handshake, Languages, Coins, CreditCard, FolderOpen, History, LayoutDashboard, LifeBuoy, Link2, Loader2, Scissors, Send, Settings, TrendingUp, UsersRound, Wand2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useClipProjects, useCredits, useProfile } from '@/hooks/useStore';
import { useAnyJobBusy } from '@/services/clipJobs';
import { CommunityLink } from '@/components/community/Community';
import { creditLevel, projectsFor, formatCredits } from '@/services/credits';
import { cn } from '@/lib/cn';

import { usePaywall } from '../billing/Paywall';
import { Logo } from '../ui';

interface Item { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean; badge?: React.ReactNode; locked?: boolean }

function NavItem({ to, label, icon: Icon, end, badge, locked }: Item) {
  if (locked) return (
    <span aria-disabled="true" title="Bientôt disponible" className="flex cursor-not-allowed select-none items-center gap-3 rounded-xl px-3 py-2 text-sm text-zinc-600">
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{label}</span>
    </span>
  );
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => cn(
        'flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition',
        isActive ? 'border border-violet-400/40 bg-gradient-to-r from-violet-600/35 to-fuchsia-600/20 text-zinc-50 shadow-[0_0_24px_-8px_rgba(168,85,247,0.8)]' : 'border border-transparent text-zinc-400 hover:bg-line/[0.04] hover:text-zinc-200',
      )}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1">{label}</span>
      {badge}
    </NavLink>
  );
}

export function Sidebar() {
  const { balance, known } = useCredits();
  const level = known ? creditLevel(balance) : 'ok'; // unknown yet: neutral look, never "empty"
  const openPaywall = usePaywall();
  const { data: profile } = useProfile();
  const isAdmin = !!(profile as { is_admin?: boolean } | null)?.is_admin;
  const clipBusy = useAnyJobBusy();
  const { data: clipProjects } = useClipProjects();
  const clipCount = clipProjects?.length ?? 0;

  // AI clipping is hidden from customers since Dec 2026 (Storyit focuses on AI fruit videos): the owner keeps it
  const CLIP_ENTRY: Item = { to: '/app/clips', label: 'Découper une vidéo', icon: Scissors, badge: clipBusy
          ? <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-300 motion-reduce:animate-none" aria-label="Analyse en cours" />
          : clipCount ? <span className="text-[11px] tabular-nums text-zinc-500">{clipCount}</span> : <span className="rounded-full bg-violet-500/15 px-1.5 text-[11px] text-violet-300">Nouveau</span> };
  const sections: { title: string; items: Item[] }[] = [
    {
      title: 'Créer',
      items: [
        ...(isAdmin ? [CLIP_ENTRY] : []),
        { to: '/app/prompts', label: 'Creative Studio', icon: Wand2, badge: <span className="rounded-full bg-coral-500/15 px-1.5 text-[11px] text-coral-300">Vidéo IA</span> },
        { to: '/app/characters', label: 'Personnages', icon: UsersRound },
        { to: '/app/translate', label: 'Traduire une vidéo', icon: Languages, badge: <span className="rounded-full bg-violet-500/15 px-1.5 text-[11px] text-violet-300">Nouveau</span> },
      ],
    },
    {
      title: 'Diffuser',
      items: [
        { to: '/app', label: 'Accueil', icon: LayoutDashboard, end: true },
        { to: '/app/library', label: 'Bibliothèque vidéo', icon: FolderOpen },
        { to: '/app/distribute', label: 'Diffuser', icon: Send },
        { to: '/app/calendar', label: 'Calendrier', icon: CalendarDays },
        { to: '/app/history', label: 'Historique', icon: History },
        { to: '/app/accounts', label: 'Comptes sociaux', icon: Link2 },
      ],
    },
    {
      title: 'Grandir',
      items: [
        { to: '/app/monetisation', label: 'Monétisation', icon: TrendingUp },
        { to: '/app/guide', label: 'Guide du créateur', icon: BookOpen },
      ],
    },
    {
      title: 'Compte',
      items: [
        { to: '/app/billing', label: 'Offre et crédits', icon: CreditCard },
        { to: '/app/settings', label: 'Réglages', icon: Settings },
        { to: '/app/help', label: 'Aide', icon: LifeBuoy },
        ...(isAdmin ? [{ to: '/app/admin', label: 'Tableau de bord', icon: BarChart3 }, { to: '/app/studio', label: 'Animated Studio (caché)', icon: Clapperboard }, { to: '/app/partners', label: 'Partenaires', icon: Handshake }, { to: '/app/outreach', label: 'Prospection', icon: Send }, { to: '/app/trends', label: 'Tendances', icon: TrendingUp }] : []),
      ],
    },
  ];

  return (
    <aside className="sticky top-0 z-[1] hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-violet-400/[0.12] bg-ink-950/80 px-4 py-5 backdrop-blur-md lg:flex">
      <Logo to="/app" />
      <nav className="mt-8 space-y-6" aria-label="Menu principal">
        {sections.map((s) => (
          <div key={s.title}>
            <p className="label mb-1.5 px-3 text-[11px]">{s.title}</p>
            <div className="space-y-0.5">{s.items.map((i) => <NavItem key={i.to} {...i} />)}</div>
          </div>
        ))}
      </nav>
      <CommunityLink className="mt-6" />
      <div className="mt-auto pt-6">
        <div className={cn('surface p-4', level === 'low' && 'border-amber-500/40', level === 'empty' && 'border-coral-500/40')}>
          <p className="label flex items-center gap-1.5 text-[11px]"><Coins className="h-3 w-3" /> Crédits</p>
          <p className={cn('mt-1 font-display text-3xl tabular-nums', level === 'ok' ? 'text-zinc-50' : level === 'low' ? 'text-amber-300' : 'text-coral-300')}>{known ? formatCredits(balance) : '…'}</p>
          <p className="text-[11px] text-zinc-500">
            {level === 'empty' ? 'Plus de crédits : rechargez pour continuer à créer.' : level === 'low' ? 'Bientôt à court.' : `≈ ${projectsFor(balance)} vidéo${projectsFor(balance) > 1 ? 's' : ''} de 30 s`}
          </p>
          <button onClick={() => openPaywall()}
            className="touch-hit mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#c2410c] to-[#b45309] py-2 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral-400/60">
            <Coins className="h-3.5 w-3.5" aria-hidden /> Acheter des crédits
          </button>
        </div>
      </div>
    </aside>
  );
}
