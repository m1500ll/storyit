import { Outlet, useLocation } from 'react-router-dom';
import { useSeo } from '@/lib/seo';
import { LowCreditsBanner } from '../billing/LowCreditsBanner';
import { PaywallProvider } from '../billing/Paywall';
import { MobileNav } from './MobileNav';
import { WizardNotifier } from './WizardNotifier';
import { WelcomeIntro } from '../onboarding/WelcomeIntro';
import { PaymentsPausedNotice } from '../billing/PaymentsPaused';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SignupTracker } from '../legal/AdsConsent';

const TITLES: Record<string, string> = {
  '/app': 'Accueil', '/app/library': 'Bibliothèque vidéo', '/app/distribute': 'Diffuser', '/app/calendar': 'Calendrier', '/app/history': 'Historique',
  '/app/accounts': 'Comptes sociaux', '/app/billing': 'Offre et crédits', '/app/settings': 'Réglages', '/app/help': 'Aide', '/app/studio': 'Animated Studio', '/app/translate': 'Traduire une vidéo', '/app/characters': 'Personnages', '/app/partners': 'Partenaires', '/app/trends': 'Tendances', '/app/prompts': 'Creative Studio',
  '/app/monetisation': 'Monétisation', '/app/guide': 'Guide du créateur',
};

export function AppShell() {
  const { pathname } = useLocation();
  // The signed-in app is private: never indexed. Titles help people with many tabs open.
  useSeo({ title: TITLES[pathname] ?? 'Studio', noindex: true });
  return (
    <PaywallProvider>
      <a href="#main" className="sr-only z-50 rounded-lg bg-violet-500 px-4 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Aller au contenu</a>
      <div className="relative flex min-h-screen bg-ink-950">
        <div aria-hidden className="app-backdrop" />
        <Sidebar />
        <div className="relative z-[1] flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-8 md:px-8 lg:pb-8"><LowCreditsBanner /><div key={pathname} className="motion-safe:animate-[pagein_0.35s_ease-out]"><Outlet /></div></main>
        </div>
        <MobileNav />
        <WizardNotifier />
        <WelcomeIntro />
        <PaymentsPausedNotice />
        <SignupTracker />
      </div>
    </PaywallProvider>
  );
}
