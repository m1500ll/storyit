import type { ReactNode } from 'react';
import { MarketingNavbar } from '@/components/layout/MarketingNavbar';
import { isTodo, LEGAL } from '@/data/legal';
import { useSeo } from '@/lib/seo';

function Field({ value }: { value: string }) {
  return isTodo(value)
    ? <mark className="rounded bg-amber-500/15 px-1 text-amber-300">{value}</mark>
    : <>{value}</>;
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-12">
      <h2 className="font-display text-2xl text-zinc-50">{title}</h2>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-zinc-400 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-zinc-200 [&_a]:text-violet-300 [&_a]:underline">{children}</div>
    </section>
  );
}

const PROCESSORS = [
  ['Supabase', 'Database, authentication and file storage', 'supabase.com/privacy'],
  ['OpenAI', 'Writes scripts and prompts from the text you submit, and draws the images of automatic videos', 'openai.com/policies/privacy-policy'],
  ['xAI (Grok)', 'Animates the images of automatic videos', 'x.ai/legal/privacy-policy'],
  ['Anthropic (Claude)', 'Runs the Animated Studio conversation that shapes your video', 'www.anthropic.com/legal/privacy'],
  ['Google (Gemini API)', 'Backup writer and voices for some videos; finds the best moments of a video in the AI clipping tool (audio track only)', 'policies.google.com/privacy'],
  ['ElevenLabs', 'Voice-overs and translated voices', 'elevenlabs.io/privacy-policy'],
  ['Groq, OpenRouter', 'Backup writers, only when the main AI providers are unavailable', 'groq.com/privacy-policy'],
  ['Modal', 'Video rendering, editing and translation servers', 'modal.com/legal/privacy-policy'],
  ['Resend', 'Account and product emails', 'resend.com/legal/privacy-policy'],
  ['Google (Sign-In)', 'Only if you choose “Continue with Google”', 'policies.google.com/privacy'],
  ['Whop', 'Payments, invoices and subscriptions', 'whop.com/privacy'],
  ['Dodo Payments', 'Payments, invoices, subscriptions and sales tax (merchant of record)', 'dodopayments.com/privacy-policy'],
  ['Stripe', 'Payments, invoices and subscriptions', 'stripe.com/privacy'],
  ['TikTok', 'Only if you connect a TikTok account: login and publishing of the videos you approve', 'www.tiktok.com/legal/privacy-policy'],
  ['Meta (Instagram)', 'Only if you connect an Instagram account: login and publishing of the Reels you approve', 'privacycenter.instagram.com/policy'],
] as const;

export default function PrivacyPage() {
  useSeo({ title: 'Privacy Policy', description: 'What data Storyit collects, how TikTok and Instagram access is used, and how to delete your data.', path: '/privacy' });
  return (
    <div className="min-h-screen bg-ink-950">
      <MarketingNavbar />
      <main id="main" className="mx-auto max-w-3xl px-4 py-16 md:px-6">
        <p className="label">Legal</p>
        <h1 className="mt-3 font-display text-5xl text-zinc-50">Privacy Policy</h1>
        <p className="mt-3 text-sm text-zinc-500">Last updated: {new Date(LEGAL.lastUpdated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <p className="mt-6 text-sm leading-relaxed text-zinc-400">
          This policy explains what personal data {LEGAL.product} collects, why, who it is shared with, and the rights you have.
          We collect only what we need to run the service. We do not sell your data and we do not use advertising trackers.
        </p>

        <nav aria-label="Contents" className="surface mt-8 p-5 text-sm">
          <p className="label mb-3">Contents</p>
          <ol className="grid gap-1.5 sm:grid-cols-2">
            {[['who', 'Who we are'], ['data', 'Data we collect'], ['why', 'Why we use it'], ['sharing', 'Who we share it with'], ['ai', 'AI generation'], ['social', 'TikTok & Instagram accounts'], ['storage', 'Cookies & local storage'], ['retention', 'How long we keep it'], ['rights', 'Your rights'], ['security', 'Security'], ['changes', 'Changes & contact'], ['data-deletion', 'Delete your data']].map(([id, label], i) => (
              <li key={id}><a href={`#${id}`} className="touch-hit text-zinc-400 hover:text-violet-300">{i + 1}. {label}</a></li>
            ))}
          </ol>
        </nav>

        <Section id="who" title="1. Who we are">
          <p>The data controller is <strong><Field value={LEGAL.controller} /></strong>, <Field value={LEGAL.address} />.</p>
          <p>Contact for any privacy question: <strong><Field value={LEGAL.contactEmail} /></strong>.</p>
        </Section>

        <Section id="data" title="2. Data we collect">
          <ul>
            <li><strong>Account data</strong> — your email address, a display name, and your password (stored only as a secure hash by our authentication provider). If you sign in with Google, we receive your name, email address and profile picture from Google.</li>
            <li><strong>Content you create</strong> — your story ideas, selected concepts, characters, scenes, prompts, edits and approvals.</li>
            <li><strong>Credits & billing</strong> — your plan, Story Credit balance and transaction history. Payments are handled by Whop and Stripe: <strong>we never see or store your card number</strong>. We keep their customer and subscription identifiers linked to your account.</li>
            <li><strong>Videos you import</strong> — the video files you upload to your library, their title, notes and tags, and the captions and schedule you set for each post.</li>
            <li><strong>Connected social accounts</strong> — see section 6.</li>
            <li><strong>Technical data</strong> — standard server logs (IP address, browser, timestamps, errors) kept by our hosting providers for security and debugging.</li>
          </ul>
        </Section>

        <Section id="why" title="3. Why we use it (legal bases)">
          <ul>
            <li><strong>To provide the service</strong> you signed up for — accounts, generating and storing your episodes, credits, payments (performance of a contract).</li>
            <li><strong>To keep the service secure</strong> and prevent abuse or fraud (legitimate interest).</li>
            <li><strong>To meet legal obligations</strong>, such as keeping invoices for accounting (legal obligation).</li>
            <li><strong>To email you about your account</strong> — confirmations, password resets, receipts. We only send marketing emails if you explicitly opt in (consent), and you can unsubscribe at any time.</li>
          </ul>
        </Section>

        <Section id="sharing" title="4. Who we share it with">
          <p>We use the following service providers (“processors”), only for the purposes listed:</p>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full min-w-[480px] text-left">
              <thead className="label"><tr><th className="pb-2 font-medium">Provider</th><th className="pb-2 font-medium">Purpose</th><th className="pb-2 font-medium">Policy</th></tr></thead>
              <tbody className="divide-y divide-line/5">
                {PROCESSORS.map(([name, purpose, url]) => (
                  <tr key={name}><td className="py-2.5 pr-4 text-zinc-200">{name}</td><td className="py-2.5 pr-4">{purpose}</td><td className="py-2.5"><a href={`https://${url}`} target="_blank" rel="noreferrer">{url}</a></td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Some of these providers are based in the United States. Where data leaves the European Economic Area, transfers rely on the EU–US Data Privacy Framework or the European Commission’s Standard Contractual Clauses.</p>
          <p>We may also disclose data if required by law. We never sell personal data.</p>
        </Section>

        <Section id="ai" title="5. AI generation">
          <p>When you generate stories, scripts, images, voices or videos, the text and images you submit (your idea, the chosen story and characters) are sent to the AI providers listed above to produce the result. Do not include personal or sensitive information about real people in your ideas.</p>
          <p><strong>OpenAI:</strong> Storyit takes part in OpenAI’s data-sharing programme. The text sent to OpenAI’s writing models (your ideas, stories and scripts) may be used by OpenAI to improve and train its models. Images, payment details and account data are not part of it.</p>
          <p><strong>AI clipping:</strong> the video you clip never leaves your device. It is kept in your browser (IndexedDB) and cut and exported there. Only its audio track is sent to Google Gemini to find the best moments and transcribe the captions; it is stored temporarily in our private storage and deleted right after the analysis, whether it succeeds or fails. The clips found (times, titles, captions) are saved in your account.</p>
          <p>Generated content belongs to you. <strong>We</strong> do not use your content to train AI models. Google processes it under the <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Gemini API Terms</a>{LEGAL.geminiPaidTier ? ', on a paid tier where Google does not use your prompts or results to improve its products.' : ', which may allow Google to use submitted text to improve its products.'}</p>
        </Section>

        <Section id="social" title="6. TikTok & Instagram accounts">
          <p>If you connect a TikTok or Instagram account, you log in on the platform’s own page; <strong>we never see your password</strong>. With your authorization we receive and store:</p>
          <ul>
            <li>your account identifier, username, display name and profile picture, and the account type (Instagram);</li>
            <li>the permissions you granted and access tokens, which we <strong>encrypt</strong> and keep on our servers only — they are never sent to your browser;</li>
            <li>for each publication: the platform’s post identifier, its status and link.</li>
          </ul>
          <p>We use this access <strong>only to publish the videos you scheduled and approved</strong>, to the accounts you selected, and to check their publishing status. We do not read your messages, followers or other content, and we do not post anything you did not approve.</p>
          <p>You can disconnect an account at any time from Social accounts in Storyit (this deletes its tokens and cancels its pending posts), and also revoke access from TikTok or Instagram settings. Your use of these platforms is also governed by their own terms and privacy policies.</p>
        </Section>

        <Section id="storage" title="7. Cookies & local storage">
          <p>We use only what is strictly necessary for the service to work: your browser stores a login session token (local storage) so you stay signed in. Our payment providers (Whop, Stripe) set their own cookies on their payment pages to prevent fraud.</p>
          <p>Advertising measurement (Meta Pixel): only if you click “Accept” on the cookie banner, we load Meta’s pixel to measure our Facebook and Instagram ads (pages visited, account created, payment started or completed, with the plan and its price). Meta receives this together with its own cookies and may use it under its own privacy policy. If you refuse, nothing is loaded and the site works the same. Your choice is stored in your browser; clear your site data to be asked again.</p>
          <p>Where you came from: when you arrive through one of our links (an ad, a post) or from another website, we keep in your browser the name of that source (for example “facebook, ad A”, never your browsing history) and attach it to your account when you sign up, to know which of our campaigns work. Nothing is shared with anyone.</p>
        </Section>

        <Section id="retention" title="8. How long we keep it">
          <ul>
            <li>Account and content: for as long as your account exists. To delete your account, email us (address above); we delete your data within 30 days, and backups roll over within a further 30 days.</li>
            <li>Billing records: as long as accounting law requires.</li>
            <li>Social account tokens: deleted as soon as you disconnect the account or delete your Storyit account.</li>
            <li>Server logs: kept by our providers for a limited period, typically under 90 days.</li>
          </ul>
        </Section>

        <Section id="rights" title="9. Your rights">
          <p>Under the GDPR you can: access your data, correct it, delete it, receive a copy in a portable format, object to or restrict certain processing, and withdraw consent at any time.</p>
          <p>To exercise these rights, email <strong><Field value={LEGAL.contactEmail} /></strong>. We answer within one month. You can also export your storyboards at any time from the episode page.</p>
          <p>If you believe your rights are not respected, you can lodge a complaint with your data protection authority — in France, the <a href={LEGAL.supervisoryAuthority.url} target="_blank" rel="noreferrer">{LEGAL.supervisoryAuthority.name}</a>.</p>
          <p>{LEGAL.product} is not intended for children under 15.</p>
        </Section>

        <Section id="security" title="10. Security">
          <p>Data is encrypted in transit (HTTPS). Social account tokens are also encrypted at rest. Access to each user’s data is restricted at the database level so that accounts can only read their own content. Secret keys (AI and payment providers) are kept on the server and never sent to your browser.</p>
        </Section>

        <Section id="changes" title="11. Changes & contact">
          <p>If we change this policy in a meaningful way, we will update the date above and notify signed-in users. Questions: <strong><Field value={LEGAL.contactEmail} /></strong>.</p>
        </Section>

        <Section id="data-deletion" title="12. Delete your data">
          <ul>
            <li><strong>One social account</strong>: Storyit → Social accounts → Disconnect. Its tokens are deleted immediately and its pending posts are cancelled. Posts already published stay on the platform; delete them there if you wish.</li>
            <li><strong>Everything</strong>: email <strong><Field value={LEGAL.contactEmail} /></strong> from your account address asking for deletion. We delete your account, videos, tokens and history within 30 days and confirm by email.</li>
            <li>You can also remove Storyit’s access from TikTok (Settings → Security → Manage app permissions) or Instagram (Settings → Apps and websites).</li>
          </ul>
        </Section>
      </main>
    </div>
  );
}
