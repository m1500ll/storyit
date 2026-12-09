# Storyit — passation entre sessions (état au 15/11/2026)

À lire en entier avant toute action. Le propriétaire est débutant et parle français : réponses simples, une action par
étape. Il veut être prévenu avant toute dépense payante (OpenAI, Grok, Stripe…), et il doit voir les mails « [APERÇU] »
avant tout envoi à des clients.

## Règles permanentes
- Ne lance aucune dépense payante (génération d'images/vidéos, débit Stripe) sans accord explicite du propriétaire.
- Secrets uniquement dans les secrets des Edge Functions / réseau de l'environnement. Jamais dans le chat, jamais en `VITE_`.
  Plus besoin du MAILING_TOKEN : mails et campagnes passent par `scripts/send-branded-mail.py` / `scripts/call-function.py` (jeton cron du coffre).
- Aucun fichier avec des e-mails clients dans le dépôt. Pas d'identifiant de modèle dans les commits.
- CLAUDE.md : skills `storyit-ux` + `ui-ux-pro-max` avant toute UI ; données via `src/services` ; vérifier avec
  `npx tsc -b && npm run build`, `npx vitest run` et une capture Playwright (ordinateur + iPhone) avant de pousser.
- Pousser sur `feat/animated-studio` ET `fix/gemini-models-tts` (Vercel déploie la prod) :
  `git push -q origin feat/animated-studio && git push -q origin feat/animated-studio:fix/gemini-models-tts`
- Le worker Modal se redéploie tout seul (GitHub Action) quand `render-engine/**` change.
- Mails d'aperçu au propriétaire : toujours « [APERÇU] » dans le titre (`test_to` le fait automatiquement).

## Accès techniques
- Supabase projet `hubkgvfiiszthzqyfguf`. SQL : `POST https://api.supabase.com/v1/projects/hubkgvfiiszthzqyfguf/database/query`
  (le jeton est injecté par le proxy ; il avait expiré le 14/11 et a été remplacé).
- Déployer une fonction : `SUPABASE_ACCESS_TOKEN=sbp_000…(factice, le proxy remplace) npx supabase functions deploy <fn>
  --project-ref hubkgvfiiszthzqyfguf --use-api --yes` + `--no-verify-jwt` pour : prompts, prompt-videos, mailing,
  stripe-webhook, affiliate, llm-health, trial-convert, auto-topup, (characters : JWT vérifié, normal).
- Appeler une fonction protégée par le jeton cron : via SQL `net.http_post/http_get` avec
  `(select decrypted_secret from vault.decrypted_secrets where name='publisher_cron_token')`, puis lire `net._http_response`.
- `llm-health` (jeton cron) : `?balances=1` (soldes fournisseurs), `?stripe_customer=cus_…` (abonnements + factures),
  `?stripe_webhooks=1` / `?stripe_webhook_add=<event>`, `?stripe_methods=1`, `?image=1` (POST {prompt,size,quality} :
  génère une image OpenAI, renvoie du base64 — payant).
- OpenAI n'est pas joignable directement depuis la session : passer par `llm-health?image=1`.

## Envoyer un e-mail (IMPORTANT : jamais de texte brut improvisé)
- Depuis le 15/11, **tous** les mails de `mailing` (campagnes, automatiques, branded, direct) ont par défaut
  `reply_to` = e-mail du propriétaire (`REPLY_TO`, modifiable par le secret `MAIL_REPLY_TO`) : « Répondre » arrive chez lui.
- **Un mail à une personne** (partenariat, client, test) : `python3 scripts/send-branded-mail.py mail.json`.
  Le mail sort au style Storyit (bannière noire, carte blanche, boutons violets #7c3aed, encadrés #f4f0ff, signature
  « À très vite, L'équipe Storyit »), depuis hello@storyit.fun. Les blocs HTML à copier sont en tête du script.
  Toujours un **aperçu au propriétaire d'abord** (« [APERÇU] » devant le sujet), envoi réel seulement après son « envoie ».
  `reply_to` = l'e-mail du propriétaire (table auth.users, id 433ced9f-142d-4daf-92f2-40cabbaba0f0) pour qu'il reçoive les réponses.
- **Une campagne à tous les inscrits** : l'ajouter dans `CAMPAIGNS` (`supabase/functions/mailing/index.ts`, mêmes blocs
  + lien de désinscription via `shell(inner, unsub)`), déployer, puis
  `python3 scripts/call-function.py mailing '{"campaign":"<id>","test_to":"<email du propriétaire>"}'` (aperçu étiqueté
  automatiquement), et seulement après accord : `'{"campaign":"<id>"}'` (jamais deux fois à la même personne).
- Appeler n'importe quelle fonction avec le jeton cron : `python3 scripts/call-function.py <fn> '<json>'` ou `--get '<query>'`.
  Plus besoin du MAILING_TOKEN.

## Produit (ce qui est en ligne)
- **Storytelling (15/11)** : les phases créatives (3 idées, script, relecture-critique) sont écrites par **Claude Opus 5.5**
  (`_shared/claudeWriter.ts`, effort `low` pour tenir dans les ~135 s d'une requête, ~66 s mesurées, ~0,15 $ par script),
  avec la méthode « salle des scénaristes », la BIBLIOTHÈQUE DE HOOKS et les PLANS MINUTÉS du MASTER_PROMPT. Les phases
  techniques (images, Grok, légende) restent sur gpt-5-mini. Échec Claude = repli automatique. Coupure : secret
  `CLAUDE_WRITER=off`. Test opérateur payant : `scripts/call-function.py llm-health '' --get 'writer_test=1'`.
- Vidéos : dialogues ~3,3 mots/s, une intonation (`tone`) par réplique transmise à Grok, règles anti-hallucinations
  (2 personnages par clip, caméra fluide, liste d'interdits « FAISABLE PAR L'IA »).

- **Animated Studio : en pause** (`src/components/layout/AnimatedPause.tsx`, `ANIMATED_PAUSED = true`). Caché partout,
  admins seulement (« Animated Studio (caché) » dans le menu admin). Ne pas le remettre sans demande.
- **Creative Studio** (ex « Prompt Studio », renommé partout) = produit principal, 1er dans le menu, onglet « Créer » sur mobile.
  - Page `/app/prompts` = **parcours en 5 étapes** (`src/components/prompts/CreateWizard.tsx`) : Univers → Personnages →
    Durée (30/45/60 s) → Personnalise (sous-titres + musique) → Ton histoire + récap crédits → « Générer ».
    Aperçu téléphone animé (`WizardPreview.tsx`). Mode avancé (ancien studio) : `/app/prompts?mode=avance`.
  - « Générer » = **tout automatique** côté serveur : la fonction `prompts` débite projet (1 500) + vidéo, puis enchaîne
    review → images → videos → pack → commande vidéo via `queue_prompt_step` (migration 0041, pg_net) ; 2 réessais par
    étape puis remboursement de la vidéo. Progression : `data.auto` du projet, affichée par `AutoProgress.tsx`.
  - Univers (`supabase/functions/_shared/characters.ts`, `UNIVERSES`) : realiste, matieres, fruits, humains, animaux,
    objets, horreur, pate, anime, perso. Règle : visages d'ADULTES réalistes, grands (≈7,5 têtes), jamais de bébé cartoon.
    Images des cases : `public/studio/universes/*.webp` (scènes, parcours) et `public/characters/universes/*.webp` (persos).
  - Règle « images grand public » ajoutée à tous les scripts (pas de sang, arme, cadavre, enfant). Le worker adoucit
    automatiquement une scène refusée par le filtre et réessaie (4 essais, `soften()` dans `render-engine/promptvideo/run.py`).
- **Personnages** (`/app/characters`, `CharactersPage.tsx`) : univers + une phrase (+ photo avec consentement),
  1 000 crédits (`CHARACTER_COST`), planche dessinée en arrière-plan, remboursée si échec. Table `user_characters`,
  bucket privé `characters` (migration 0040), fonction `characters`. Bibliothèque Storyit `LIBRARY` : **vide** (le
  propriétaire n'a pas aimé les premiers essais ; à refaire seulement avec son accord et dans le nouveau style).
  Les personnages choisis sont figés dans le projet (`cast_chars`) et leurs planches jointes à chaque image.
- **Sous-titres** (karaoke / simple / italique / none) brûlés par le worker depuis les minutages du script ; **musique**
  mixée sous les voix (loudnorm + ducking). Bibliothèque `MUSIC_TRACKS` (`_shared/promptVideo.ts`, fichiers
  `public/music/*.mp3`) : 5 sons fournis par le propriétaire (il déclare en avoir les droits) — yara-yara (défaut),
  batida-funk, meow-meow, deep-slowed, la-polizia — + 6 musiques originales (`render-engine/scripts/make_music.py`).
  « Importer ma musique » : bucket privé `music` (migration 0042), lien signé pour le worker.
- **Prix vidéo** (Éco seulement) : 30 s = 4 500, 45 s = 7 000, 60 s = 9 000 ; + projet 1 500. Compteurs du site
  (`videosFor`) = projet + vidéo 30 s (6 000 crédits).
- **Essai 1 $** : 3 jours, 7 000 crédits ; passe à l'abonnement dès qu'il reste **1 500 crédits ou moins** (migration 0043,
  `TRIAL.switchAt = 1500`) ou au bout de 3 jours. Le parcours choisit 30 s si le solde ne paie pas 45 s.
- **Paiement échoué** : webhook `invoice.payment_failed` → mail « Votre paiement Storyit n'est pas passé » avec le lien
  Stripe pour payer / changer de carte. Stripe : relances intelligentes par défaut.
- **Communauté Discord** : https://discord.gg/S3A9Jg5xe — bouton dans le menu, carte sur l'accueil appli, bandeau
  landing, icône navbar (`src/components/community/Community.tsx`). Campagne mail `discord_launch` envoyée à 73 comptes.
  Annoncé : « offres exclusives bientôt réservées aux membres du Discord » (à concrétiser : code promo Stripe ?).
- Partenaires : 15 % du premier paiement (7 jours après le clic), lien `storyit.fun/?via=code`, tableau de bord, paiement
  des commissions au choix (crypto USDT recommandé, virement UE, PayPal) quand le partenaire le demande.

## Fait le 15/11
- Jeton Supabase : secret réseau de l'environnement (hôte `api.supabase.com`, en-tête Authorization, préfixe Bearer). Plus
  besoin d'en-tête dans curl, le proxy l'ajoute.
- **Panne vidéo du 14/11 ~20 h → 15/11 12 h : limite de dépense Modal atteinte (7 $).** Le propriétaire l'a montée à 20 $.
  Symptôme : `prompt_videos` en `queued` avec `attempts = 0`. Commande Animated bloquée annulée et remboursée.
- Migration 0044 appliquée (+ `email_key` rempli pour les anciens comptes). Attention : « Confirm email » est désactivé
  dans Supabase Auth (`mailer_autoconfirm = true`), donc la condition « e-mail confirmé » ne filtre rien ; les règles
  jetable + alias gmail fonctionnent. Crédits retirés (accord) : hamzaboudouaia29, hamzaboudouaia011, motivationnouhan.
- Migration 0045 : alerte au propriétaire si une vidéo n'est pas finie 50 min après la commande (cron 10 min, 1 mail / 3 h,
  via `notify-signup` mode `alert`, propriétaire uniquement).
- `MAILING_TOKEN` régénéré (accord). Ne plus le régénérer : depuis le 15/11 au soir, `mailing` accepte aussi le jeton cron
  (campagnes + mails « branded »), voir la section « Envoyer un e-mail ». Aperçus aux beaux couleurs : rendre le
  HTML avec `shell()` de `mailing/index.ts`, l'envoyer au propriétaire via `notify-signup` `{alert:{subject:"[APERÇU] …",html}}`.
- Relance « Votre paiement n'est pas passé » envoyée à Baptiste et Nouhan (paiement de 29 $ refusé le 13/11, avant que le
  mail automatique existe).

## En attente / à faire
1. ~~Migration 0044~~ (faite le 15/11). Ancienne note : **Migration 0044 anti-abus NON appliquée** (`supabase/migrations/0044_welcome_bonus_guard.sql`) : crédits de bienvenue
   seulement après confirmation de l'e-mail, pas d'e-mail jetable, une fois par vraie boîte (alias gmail). Le propriétaire
   a signalé quelqu'un qui crée plusieurs comptes. L'appliquer via l'API SQL, puis repérer les doublons
   (`email_key`) et demander au propriétaire s'il faut retirer les crédits.
2. Dire d'où viennent les derniers inscrits (métadonnées `via`, `affiliate_id`, fournisseur Google/e-mail).
3. Un client « s'est abonné » (à vérifier : créateur TikTok partenaire ? Baptiste / Nouhan, dont le paiement de 29 $
   avait échoué ?).
4. Vérifier le rendu réel des univers (seule vidéo test : « 3h17 », Horreur, réussie après correctif).
5. Côté propriétaire : descripteur Stripe « STORYIT », Google OAuth, recharge Gemini (légendes), ImprovMX pour
   hello@storyit.fun, résultat de la validation de l'app TikTok.

## Fichiers clés
`supabase/functions/prompts/index.ts` (phases + chaîne auto + story_idea), `_shared/promptStudio.ts` (prompts, univers,
casting), `_shared/promptVideo.ts` (prix, plan vidéo, musiques, sous-titres), `_shared/characters.ts`,
`supabase/functions/prompt-videos/index.ts`, `render-engine/promptvideo/run.py` (worker), `supabase/functions/mailing/index.ts`,
`supabase/functions/stripe-webhook/index.ts`, `supabase/functions/billing/index.ts`, `src/pages/PromptStudioPage.tsx`,
`src/components/prompts/*`, `src/components/characters/*`, `src/pages/CharactersPage.tsx`, `brand-logo/` (logos, bannières, pdp).

## AI clipping ("Découper une vidéo", Nov 17 2026)
- Ported from the owner's Clipit app (m1500ll/clipit). Routes `/app/clips`, `/app/clips/new`, `/app/clips/:projectId`, `/app/clips/:projectId/:clipId`.
- The video stays in the browser (IndexedDB `storyit-clips`); ffmpeg.wasm extracts the audio (mono 16 kHz, 24 kbps), uploaded to the private
  `clip-audio` bucket; the `clips-analyze` Edge Function (Gemini, inline audio) returns 2-8 moments, saves them, charges
  `CREDIT_COSTS.clipMinute` (100 credits per started minute, owner's choice) only on success via `charge_credits`, and deletes the audio.
- Migration 0046 (applied): `clip_projects`, `clips`, `credit_transactions.clip_project_id`, `charge_credits`, bucket, RLS, realtime.
- ONE shared ffmpeg engine and queue: `src/lib/ffmpeg.ts` (assemble.ts and compress.ts go through `exclusive`).
- Needs Gemini credit (the prepaid balance was empty on Nov 17): without it the analysis fails cleanly, no credits charged.

## Two Stripe accounts (Nov 17 2026)
- 'legacy' = original account (STRIPE_SECRET_KEY, STRIPE_PRICE_*, STRIPE_WEBHOOK_SECRET); 'new' = company account ETO Core - F.Z.E
  (same names + _NEW; key is a restricted rk_live, "full access except sensitive operations"). Helper: `_shared/stripeAccount.ts`.
- `profiles.stripe_account` (migration 0047, applied): null with a customer id = legacy. New customers go to 'new' only when
  the secret STRIPE_NEW_ACCOUNT_LIVE is not 'off' (set to on Nov 17: the new account can charge; the legacy one is restricted). The legacy account is abandoned (owner, Nov 17): billing moves any legacy customer to a new customer on the new account at their next action; legacy subscriptions will not renew.
- The webhook verifies with both signing secrets; billing, auto-topup, trial-convert pick the customer's account.
- New account catalogue/webhook/portal created by `llm-health?stripe_setup_new=1` (idempotent). Status: `llm-health?stripe_account_status=1`.
- To finish: when the new account can charge, set STRIPE_NEW_ACCOUNT_LIVE to 'on'; later ask Stripe to migrate customers, then
  move subscriptions and set stripe_account='new'. admin-stats still reads only the legacy account.

## Auth e-mails and confirmation (Nov 17 2026)
- E-mail confirmation is ON (`mailer_autoconfirm=false`). Every auth e-mail (sign-up confirmation, reset, e-mail change) goes through the Send Email hook → Edge Function `auth-email` (Resend, Storyit look, FR/EN from `user_metadata.lang`). Deploy with `--no-verify-jwt`. Hook secret: `SEND_EMAIL_HOOK_SECRET` (function secret) = `hook_send_email_secrets` (auth config). Email rate limit: 300/h.
- AuthPage: "Renvoyer l'e-mail" button after sign-up or on "Email not confirmed".
- Clipping access: subscribers only, 1 video during the $1 trial, admins unlimited (`clips-analyze` + `src/lib/clipAccess.ts`).
- Google sign-in: the button shows automatically once the Google provider is enabled in Supabase (owner creates the OAuth client in Google Cloud; callback `https://hubkgvfiiszthzqyfguf.supabase.co/auth/v1/callback`).

## AI clipping, clipper look (Nov 18 2026)
- Analysed @liuclipper. New defaults for clips: title `tiktok` (TikTok Sans SemiBold on white bands, AI writes the clipper-style title with CAPS + emojis), captions `clipper` + `word` (Anton, one word at a time, AI keywords in yellow, *REACTION* tags where nobody speaks), layout `auto`.
- Layouts (`src/lib/clipLayout.ts`, one plan drawn by the canvas preview AND the ffmpeg export): auto, split (facecam top + gameplay), stack (2 cams + gameplay), track (follows who speaks), zoom (4:5 on blur), fill, fit. Neon divider option.
- Face analysis runs in the browser (`src/lib/clipFraming.ts`, MediaPipe Face Landmarker: wasm from jsdelivr pinned 1.2.2, model in `public/models/face_landmarker.task`); corners are zoomed to find small facecams; result saved in `clips.framing` (migration 0050).
- Playwright: route `cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.2/wasm/*` to node_modules (the sandbox blocks jsdelivr).

## Conversion (Nov 18 2026)
- "Your video is ready" sheet (Paywall reason `video`): $1 trial, Stripe `return_to` brings the customer back to their video; wizard draft kept in localStorage.
- Reminder e-mails (`mailing` → `nudges`, hourly cron `storyit-nudges`, migration 0051): nudge_video_1 (2 h after a story without video), nudge_video_2 (+24 h), nudge_start_1 (24 h after sign-up, nothing made). LIVE since Nov 18 (secret NUDGES_LIVE=on); first run sent 13. Dry run: `{"nudges":{"dry":true}}`.
- Google Pay on (new Stripe account). Wow moments: WelcomeIntro (once, accounts < 3 days) and StoryTrailer on the project page (no AI cost).
- Owner refused: free first video (cost), landing page changes for partner traffic.

## Payments, Nov 19 2026
- **$1 trial removed** everywhere (front `TRIAL_ENABLED=false`; billing ignores `trial` unless the secret `TRIAL_ENABLED=true`; old $1 campaigns refused by mailing). New users: 3,000 free credits, then plans at full price.
- Stripe (new account) paused for review; Whop live for card payments (`BILLING_PROVIDER=whop`) but payouts blocked: its business verification form fails with "Failed to submit" (bug reported to Whop support).
- **Paddle** (merchant of record) integrated and waiting for Paddle's account verification: `_shared/paddle.ts`, `paddle-webhook`, migration 0054, page `/pay` (Paddle.js overlay). Products/prices/webhook/client token created (`llm-health?paddle_setup=1`, ids in integration_settings). Operator passthrough: `llm-health?paddle_api=/path` (POST with `&paddle_method=POST` and a JSON body). Webhook tested with a Paddle simulation (signature OK). **To switch once Paddle approves: secret `BILLING_PROVIDER=paddle`**, then a real test purchase.
- Legal: `/refunds` (14-day money-back), `/pricing`, terms with Paddle reseller wording, operator = ETO Core - F.Z.E (Ajman Free Zone address).
- Storage cleanup: worker deletes its working frames/clips after each job (renders bucket 1.7 GB → 0.18 GB). Library (customers' final videos, ~1.5 GB) kept; Supabase Pro needed to go over 1 GB.
- Nov 19 later: **Paddle refused** Storyit (generative AI not allowed by its policy) and **Stripe closed the new account**. **Dodo Payments** integrated (AI-friendly MoR): `_shared/dodo.ts`, `dodo-webhook` (Standard Webhooks, tested), migration 0055, 8 products + webhook created (`llm-health?dodo_setup=1`), passthrough `llm-health?dodo_api=/path`. Waiting for Dodo's verification (API answers MERCHANT_NOT_LIVE). **Switch: secret `BILLING_PROVIDER=dodo`**, then a real test purchase. Terms/refunds/privacy now name Dodo + Whop.
- Payments were paused on Nov 19, **reopened the same day on Whop** (PAYMENTS_PAUSED=false, secret BILLING_PAUSED deleted). Earlier note: **Payments paused** (Nov 19): front `PAYMENTS_PAUSED=true` in src/services/billing.ts (buttons open a maintenance notice) + secret `BILLING_PAUSED=true` (billing refuses checkouts). To reopen: set both back (false / delete the secret) once Dodo is live and `BILLING_PROVIDER=dodo`.
- **Free 3-day trial with card (Nov 20)**: front `TRIAL_ENABLED=true`, `TRIAL.price=0`; secret `TRIAL_ENABLED=true`; server `TRIAL.feeCents=0`. Whop checkout: initial_price 0, trial_period_days 3, then plan price. whop-webhook grants the 7,000 trial credits on `membership.activated` (metadata trial=1) or a $0 `payment.succeeded` (claimed once via trial_used), never full credits for a $0 payment. Reminder e-mail the day before still sent by the hourly cron. Old $1 campaigns always refused.
- **Trial abuse (Nov 21)**: one person opened 6 trials in 1 h 40 (same iPhone/IPv6 2a0d:e487:54f:179a:…, throwaway e-mails, invalid card numbers that a $0 trial never checks). Their 6 accounts were set to free with 0 credits and the 6 Whop memberships cancelled. Guards (migration 0057, `_shared/trialGuard.ts`): trial only for mainstream mailboxes (`trial_email_ok`), one trial per device/network (IPv6: 1, IPv4: 3 in 30 days) checked at checkout (billing, request IP) and again at trial start (whop-webhook, Whop's payment IP + card), one per card; a refused trial start is cancelled at Whop with no credits. Trial checkouts require 3-D Secure (`three_ds_level: mandate_challenge`). Trial credits now only on the $0 payment.succeeded (it carries IP and card). Operator: `llm-health?whop_cancel=mem_…`, `whop_get=/path`.
- **Security audit (Nov 21)**: checked RLS on every table (all on; users can only update display_name/onboarding on profiles, never credits/plan/is_admin), SECURITY DEFINER functions (consume_credits only debits the caller, positive amounts; grant/charge_credits service-role only), storage (private buckets, own folder only), media/publication guards, webhook signatures and dedupe, durations used for pricing (clipping uses the file size, dubbing re-probed by the worker), no secret in the front bundle. Added: per-user AI rate limits (migration 0058 `hit_rate_limit`, `_shared/rateLimit.ts`: prompts 60/h & 300/day, animated chat 40/h & 150/day, captions 20/h), anon can't write profiles, password min 8. Open: CAPTCHA on sign-up needs a Cloudflare Turnstile key from the owner; leaked-password check needs Supabase Pro; Whop refunds/disputes are not auto-handled (check the member's credit history before refunding).
- **Trial guard v2 (Nov 22)**: the same person came back (rayslmc7765@proton.me: new IPv6 from the same operator 2a0d:e487::/32, same iPhone UA, proton.me, a real 3-D Secure virtual card) — trial cancelled, account set to free. Guard now: IPv6 same /64 → refused; same /32 + same user agent within 7 days → refused; IPv4 3 others, or 1 with the same UA; same card. UA stored in trial_claims (migration 0059, backfilled). proton.me/protonmail removed from trial mailboxes. Fixed: the old Stripe low-credit trigger cleared trial_ends_at of Whop trials (no reminder e-mail) — now Stripe-only, and the end dates were restored.
- **Dashboard truth (Nov 22)**: admin-stats now reads Whop directly (all memberships + payments, paginated): status from the membership (trialing/active/past_due/canceled, cancel_at_period_end), money = succeeded payments over $0 minus refunds, MRR from active non-cancelling memberships. A Stripe subscription counts as "Abonné" only if a payment of $5+ came in for its current period (closed accounts, old $1 trials that never paid $29 now show "Impayé").
- **Trial guard v3 (Nov 22)**: "Nicolas Kereselidze" got a trial on a 3rd account with the same card after a failed (3-D Secure timeout) attempt left no trace — 3 accounts neutralised, membership cancelled. Now failed trial payments are recorded too (`whop_failed`, from payment.failed), and the card holder name (normalised, word order ignored) blocks a second trial like a card does (migration 0060, backfilled). The /32 + user agent rule ignores Chrome-on-Android's frozen UA ("Android 10; K"), which is the same on every phone.
- **Manual plans (Nov 22)**: a plan sold by hand (one-off Whop payment, no membership) = `billing_provider='manual'` + `plan_renews_at`; hourly cron `storyit-expire-manual-plans` (migration 0061) returns it to free after that date. First one: nicolocokereselidze@gmail.com, Creator 43,000 credits until Dec 22 (paid $29 at 11:54 on Nov 22). The dashboard shows manual plans as "Abonné · a résilié" until the end date, and links hand-made Whop payments to the account through the checkout e-mail of the customer's other payments.
- **Owner actions (Nov 22)**: the member sheet in the admin dashboard (click an e-mail) has Actions: add/remove credits (with a reason, written in the credit history), offer a plan for N days (manual plan, optional plan credits; or remove the plan), ban/unban (Supabase auth ban, plan/credits removed, Whop membership cancelled; admins can't be banned). admin-stats `act: credits|plan|ban|unban`, logged in `admin_actions` (migration 0062, profiles.banned_at/ban_reason). Banned members show a red "Banni" badge.
- **New pricing (Nov 22)**: Creative Studio project 1,000 credits (was 1,500), Éco video 30 s 2,500 / 45 s 3,800 / 1 min 5,000 (was 4,500/7,000/9,000) → a finished 30 s video = 3,500, 1 min = 6,000. Plans: Creator 50,000 (14 videos of 30 s / 8 of 1 min), Pro 120,000 (34/20), Studio 220,000 (62/36); yearly = 12×. Cost side: clip start frames drawn in `low` quality (`frame_quality`, sheet and cover stay `medium`), Pro/Studio videos in 720p (Grok Lite +$0.01/s, `buildVideoPlan(d, q, accountPlan)`). Estimated cost to us: 30 s ≈ $0.75 (480p) / $0.90 (720p), 1 min ≈ $1.45 / $1.75. Welcome bonus 3,000 stays below one video (3,500). Onboarding pace 10/20/40/60. Landing, FAQ, e-mails, Dodo descriptions updated.
- **Clipping fix (Nov 22)**: Gemini returned empty answers on a reaction to the GTA VI trailer (most likely RECITATION: the verbatim transcript quoted the song's lyrics). Now: models gemini-3.8-flash → 3.7-flash → 3.5-flash (2.5-flash is refused to new users, 3.8-flash-lite doesn't exist; list with `llm-health?gemini_models=1`); a blocked answer (SAFETY/RECITATION/PROHIBITED) is retried at once with a light schema without transcript and a "never quote lyrics" rule (captions come from Whisper anyway); 404s and raw JSON never reach the customer. Debug: `llm-health?gemini_audio_probe=<clip-audio path>&model=…` (POST {schema} optional). A 21-min audio works on all three models.
- **Pricing v2 (Nov 22, owner's choice: ≥ 50 % margin at full use)**: Pro 90,000 credits (25 videos of 30 s / 15 of 1 min), Studio 175,000 (50 / 29), Creator 50,000 unchanged; 720p removed (`HD_PLANS = []`), everyone 480p.
- **Clipping rebuilt for long videos (Nov 22)**: Gemini only picks the moments (light schema, never a verbatim transcript; Whisper makes the captions). If Google blocks or fails, the moments are picked from the Whisper transcript (Gemini text, then OpenAI gpt-5-mini); a blocked audio goes straight to OpenAI. Failed audio is kept in clip-audio for replay. Live tests on storyit.fun with qa-test@storyit.fun (Creator, manual plan): 2-min video → 2 clips; 21-min → 8 clips in 1 min 27; 21-min with Gemini forced down → 3 clips in under 2 min.
- **Free story (Nov 22)**: Creative Studio projects cost 0 (`PROJECT_COST`/`PROMPT_PROJECT_COST` = 0); the video price includes the story: Éco 30 s 3,400 / 45 s 4,600 / 1 min 5,900 (was 1,000 + 2,500/3,800/5,000). Daily allowance of new stories without an ordered video: free 5, Creator 20, Pro 40, Studio 60 (`free_story` rate limit). Plans: Creator 14 videos (8 of 1 min), Pro 26 (15), Studio 51 (29); every plan ≥ 50 % margin on net revenue at full use. Welcome 3,000 stays below one video. Verified live: a story written with the QA account left the balance unchanged.
- **TikTok outreach (Nov 22)**: admin page /app/outreach ("Prospection"): creators to invite into the partner programme (15 % of the first payment within 7 days), AI-written personalised DMs (Gemini, then OpenAI), "Copier + ouvrir TikTok" (copy + open profile, status → contacted), follow-up proposed 3 days later (max 2), statuses, notes. Table outreach_creators (migration 0063, service-role only) via Edge Function `outreach` (admin check, --no-verify-jwt). No automated DMs on purpose (TikTok forbids them; accounts get banned). Seeded with the 10 creators the owner sent (existing partners excluded).
- **Trial credits (Nov 23)**: the free trial gives 3,500 credits (was 7,000): one 30 s video (3,400), not two. The video sheet only offers the trial when it covers what is missing.

## 2026-11-23 — Welcome bonus 1,000
- `grant_welcome_bonus` now grants 1,000 (migration 0064, applied). All site/email texts say 1 000 / 1,000.
- Trial (Whop): `grant_credits(p_reset: true)` sets the balance to greatest(balance, 3,500) — never additive. A new free account (1,000) taking the trial ends at 3,500.

## 2026-11-23 — Dashboard: free-trial panel
- `admin-stats` returns `trials` (Whop memberships with metadata trial=1): ongoing / cancelled (still running) / converted (paid on the membership or the member paid after the trial start) / lost (ended unpaid, e.g. past_due) / blocked (banned, never granted, or cut before its end date by Storyit; left out of rates).
- `TrialsPanel` (src/components/admin): conversion rate = converted / (converted + lost + cancelled), "si tous les essais en cours paient", revenue from trials, list.

## 2026-11-24 — Free trial removed
- Owner: no more free trial. Secret `TRIAL_ENABLED` deleted (billing refuses trial checkouts); front `TRIAL_ENABLED = false` hides every trial UI (PlanPicker, Paywall, LowCreditsBanner, WelcomeIntro).
- Trials already running continue normally (they convert or end; reminder emails still go out).
- WelcomeIntro end screen for free accounts: the 3 plans (recommended one pre-selected) + "Commencer dès maintenant" (checkout of the chosen plan), small "Plus tard" link.
- Navbar "Essai gratuit" → "Commencer"; SEO descriptions no longer say "Essai gratuit".
- Mailing refuses `first_video_free` and `free_trial_nov` (trial campaigns). `upgrade_after_trial` (Creator) is still valid, not sent yet.
- Welcome bonus stays 1,000 credits.

## 2026-11-25 — Starter plan ($9/month)
- Conversion study (14 days): 312 sign-ups, ~10 payers. Members who got a finished video paid 26 % (8/31) vs 0.7 % (2/304) without. Partner traffic (fruitsia, alva, zizo) = 54 % of sign-ups, pays ~1 % vs 5 % direct. Only 8/312 came back after day 1.
- Owner chose B: Starter $9/month, 12,000 credits (3 × 30 s or 2 × 1 min), 10 free stories/day, 2 social accounts, 100 library videos, monthly only. Migration 0065 (plan check + plan_limits row, applied).
- Product key `starter` in GRANTS / WHOP_PRICES / Dodo descriptions / billing PRODUCTS. Free plan display name is now "Gratuit".
- Moving up from Starter on Whop: billing opens a new checkout (not the manage page); whop-webhook cancels the old Starter membership once the new plan is paid.
- Landing pricing: free card removed, banner "Petit budget ? Starter à 9 $/mois"; Starter card in the monthly view only. Live Whop checkout verified: renewal $9 / 30 days.
- Proposed, not done: A (one free watermarked first video), C (next-day email).

## 2026-11-25 — No double charge after a trial
- Whop: a member in a free trial can pay a plan now (billing `checkout` or `end_trial` opens a new checkout). When a plan payment arrives on a NEW membership, whop-webhook `stopPrevious` cancels the previous membership right away (trial or Starter) and stores the new manage link. The trial is never charged at its end.
- Deployed (billing, whop-webhook). Not yet tested end-to-end with a signed event.

## 2026-11-25 — Demo video in the sign-up flow
- Owner's idea: show a finished video without paying for a render. WelcomeIntro: quiz → thinking → **demo** (pick 1 of 3 Fruit Drama ideas: banane-honnete, chevelure-sans-fin, plaque-de-cuisson) → **making** (4 steps describing how Storyit makes it) → **reveal** (the real /public/showcase/<slug>.mp4 with sound) → plan + offers. "Passer" skips to the plan.
- Honesty rule (agreed): it is always presented as an example Storyit made from that idea ("Exemple réalisé avec Storyit…"), never as a video generated live for the customer, and there is no free-text idea field in the demo. Zero AI cost.

## 2026-11-26 — Retention: cancel screen, nudges, "why leaving" email
- `ManageBilling` (Billing page): "Gérer la facturation" now opens a menu: invoices/card → provider portal; "Résilier" → reason (6 choices + note) → offer: Starter $9 for Creator/Pro/Studio (too expensive / not using / no views / other), Discord help for bug/quality → "Non merci, résilier" opens the portal. Answers stored in `cancel_feedback` (migration 0066, billing action `cancel_feedback`).
- Down to Starter on Whop: billing opens a Starter checkout (`downToStarter`); whop-webhook `stopPrevious` cancels the old plan once Starter is paid; credits kept (grant_credits reset = greatest).
- `Modal` now renders through a portal on <body> (it was trapped inside cards with a backdrop blur).
- Nudge emails (video1/video2) now lead with Starter $9 (Creator mentioned second). They were already live (cron storyit-nudges, NUDGES_LIVE).
- Campaign `why_leaving` (audience 'list': only the user ids passed in `only`). Preview sent to the owner; 14 targets (churned or cancelling, alfred excluded: manual plan). Ids in scratchpad why_ids.json. Not sent yet.

## 2026-11-26 — "Comment as-tu connu Storyit ?"
- why_leaving sent to the 14 (sent 14, failed 0).
- Sources: 200/360 sign-ups carry a partner link (alva 86, fruitsia 81, zizo 32, fruya 1), 2 member referrals, 158 unknown (no referrer/UTM tracking).
- New first question in WelcomeIntro (`source`: tiktok, google, youtube, instagram, friend, other), saved in profiles.onboarding. admin-stats returns kpis.sources / sourcesPaying; dashboard card "D'où viennent les inscrits" + "via X" on each member line.

## 2026-11-26 — Trial review, manual-plan fix
- Alfred: the $29 at 10:55 was an off-session one-time charge on his saved card (not his checkout), 2 h before his trial ended; he asked for a refund and deleted his Whop account. Owner told to refund; then remove his 50,000 credits (balance 50,100, plan already free).
- whop-webhook: a membership event no longer ends a manual plan (billing_provider manual and no linked membership) — it had reset Alfred to free.
- Trial results (Whop $0 trial, Nov 20–24): 17 real trials (+11 blocked fraud), 6 "converted" (5 real once Alfred is refunded), 10 lost (card declined at the end, past_due). ~31 % of decided trials paid; ~42k credits used by lost trials.
- Owner: Whop account verified (status active, payouts active). Alfred refunded by the owner; owner chose to LET HIM KEEP the 50,000 credits (balance 50,100, plan free).

## 2026-11-27 — Free trial back (Creator, Pro, Studio), Starter without trial
- Secret TRIAL_ENABLED=true, front TRIAL_ENABLED=true. billing: `wantsTrial` only for creator/pro/studio monthly (never starter, yearly, packs).
- PlanPicker: "Essayer gratuitement" on Creator/Pro/Studio, Starter keeps a normal paid button. WelcomeIntro: offers list shows "3 jours gratuits" on trial plans; the button reads "Essayer <plan> gratuitement 3 jours" (or "Commencer dès maintenant" for Starter). Landing pricing banner is now the free trial (Starter banner removed).
- New protection (whop-webhook): first charge after a trial declined (payment.failed not subscription_create, or membership past_due) while profile.trial_ends_at is set → membership cancelled now, plan free. No more late surprise charges.
- The 10 older trials already past_due (Nov 20–23) are NOT cancelled yet: waiting for the owner's decision.
- Owner approved: the 9 past_due trial memberships (Nov 20–24) were cancelled at Whop (profiles back to free). admin-stats trial list now carries `membership` and `uid`.
- Loay was charged twice (Creator bought during his trial on Nov 22 + trial conversion $28.99 on Nov 25, before the stopPrevious protection). His trial membership is set to cancel at period end; he got a manual Pro offer on Nov 25. Suggested to the owner: refund the $28.99.

## 2026-11-27 — Real trial conversion, low-credit upsell
- Dashboard trial panel now counts PEOPLE since the beginning (admin-stats `trials.people`): received trial credits ("Essai gratuit…" since Nov 20 and the $1 "Essai N jours…" Nov 8–18) and paid ≥ $5 net of Whop refunds. Today: 39 took a trial, 10 paid (free 6/27, $1 4/12); Alfred still counts as paid because Whop's API still shows his $29 (pay_7JB9…) not refunded. Loay's $28.99 was refunded through a Whop dispute (substatus resolution_lost).
- Low-credit email (DB trigger low_credits_email: paid plans, below 5,000 credits, once until topped up above 5,000; skipped for trials and auto top-up): now an upsell to the plan above (Starter→Creator, Creator→Pro, Pro→Studio; Studio: packs), packs and auto top-up second. `preview_to` sends an [APERÇU] copy only.

## 2026-11-30 — Weekly TikTok trend watch
- 18 accounts (no new big FR fruit account found by web search; lenivuniconnu and furot.ai47 returned 0 videos). Data in scratchpad veille_2026-11-30.
- Added to MASTER_PROMPT: Modèle n°21 LE DÉCALÉ DANS LE TEMPS (premise in the first line; parts 2–4 each > 500k), hook 40 « Je prends les trois », À éviter: re-using a punchline that just went viral elsewhere (563k original vs 8k copy).
- Deployed prompts and prompt-videos.

## 2026-11-30 — Many more subtitle choices (Creative Studio videos)
- Asked by a collaborator. `_shared/promptVideo.ts`: 14 presets (karaoke, mot-actif, pop, encadre, un-mot, bd, neon, affiche, jaune, boite, marqueur, minimal, simple, + legacy italique) and fine-tuning `SubtitleOptions` (6 fonts, 11 colours, active-word colour, 4 sizes, 3 positions, 1–4 words at a time, capitals, 7 animations, 5 outlines). `normalizeSubtitleOptions` validates; `subtitleLook` resolves to hex/px into `plan.subtitle_look`.
- prompts: wizard sends `auto.subtitle_opts` → `data.options.subtitle_opts`.
- Worker `subtitles_ass` rewritten (karaoke \k, per-word highlight / box events, pop/bounce/fade transforms, glow/box/shadow outlines, positions); older plans without subtitle_look keep their look. Fonts added (OFL/Apache): Anton, Bebas Neue, Luckiest Guy, Bangers, Permanent Marker in render-engine/public/fonts and public/fonts/sub (+ LICENSE).
- UI: `src/components/prompts/SubtitleLook.tsx` (SubtitleText animated preview, SubtitlePicker), CreateWizard step 3, WizardPreview follows the look and position. Verified: every preset burned with ffmpeg/libass; wizard screenshot.
- Gifted plans (billing_provider manual, e.g. terxjean: Starter offered until Dec 29): moving to a paid plan is a NEW Whop checkout at full price (server already did this). PlanPicker now says « S’abonner à Pro (59 $/mois) » instead of « (+50 $) » for gifted plans. On payment the webhook sets billing_provider whop, so the manual-plan expiry cron no longer touches it.

## 2026-12-08 — Health check after the break
- Every Creative Studio video failed since Dec 3 (41 videos, 5 customers, credits refunded) and character drawings since Dec 2: OpenAI retired `gpt-image-1.5` ("model does not exist"). Switched to `gpt-image-2` (same price, ~$0.041 medium portrait) in promptVideo.ts, characters, llm-health; deployed prompts, prompt-videos, characters. llm-health `?openai_models=1` lists the key's image models.
- admin-stats trial panel: Whop now ends a trial at once when the customer cancels, so "cancelled before the end" no longer means fraud; blocked = banned / never granted / "Essai retiré".
- Supabase org is on Pro now (storage ~3.3 GB). Crons all green, pg_net calls 200. Partner clicks fell from ~100/day (late Nov) to ~10/day → sign-ups from ~25/day to ~5/day.
- Owner (Dec 8): focus 100 % on AI fruit videos. AI clipping hidden from customers: routes /app/clips* wrapped in `AdminOnly` (redirects to /app/prompts), sidebar/mobile entries admin-only, dashboard clipping block admin-only, landing ClipFeature + navbar link + FAQ/Help entries removed, plan perks and trial/paywall texts no longer mention clips. clips-analyze refuses non-admins unless secret CLIPPING_PUBLIC=true. Code kept for the owner.
- Verified a real QA video end to end with gpt-image-2 (done).
- Weekly trend watch (Dec 8): added Modèle n°22 L'OUTSIDER QU'ON SOUS-ESTIME (1.2M ep. 1, never mock the difference) and, in L'ENGAGEMENT, end each part to trigger « la suite ?! » comments (next part posted as a reply: 120k–530k views per reply). No new big FR fruit account found.
- Comeback email: 194 sent on Dec 8, then Resend daily quota reached; the rest goes in batches (`batch` param) — follow-up scheduled Dec 9.

## 2026-12-08 — Ambassador programme
- Public page /ambassadeur (src/pages/AmbassadorPage.tsx): sign-up form (first name, e-mail, TikTok, time, 18+) → affiliate function `apply` creates an affiliate kind 'ambassador', commission_rate 0.30 (first payment of each customer, 7-day click window, as record_affiliate_payment does) and returns the link + dashboard (/partner/<secret>); then the guide (3 scripts, rules: « collaboration commerciale », no earnings promise). Migration 0067 (kind, email, tiktok, availability; unique e-mail per ambassador). Owner's choice: say « 30 % sur chaque client que tu ramènes »; the rules state it is the first payment.
- Ambassador scripts rewritten from 7 TikToks promoting another AI video SaaS (7k–298k views): best = phone filming the screen + word-by-word captions + « pépite » hook + result shown fast + « Commente X pour le lien » (298k, 3,092 comments); face-cam pain hook tutorial; « Génère-moi… » montage with the site name at the end; beginner vs expert. 16–67 s, best 36–55 s. Avoided: fake income claims.

## Dec 8 2026: public redesign "Style C" (editorial, light)
- `.theme-studio` (src/index.css) = warm off-white #FAFAF7, ink #111, ONE accent cherry #E3342F (mapped on violet-200..400), black pill buttons (violet-500/600 = ink). Owner rejected neon/violet palettes as "very AI".
- `VideoWall` (src/components/landing/VideoWall.tsx): transparent drifting wall of real video posters, used behind the landing Hero (PC 7 cols, mobile 4) and the login page.
- Landing root + `MarketingNavbar studio` (light bar), AuthPage single centred white card over the wall (AuthShowcase no longer used).
- UniverseGrid: picture framed at the images' real ratio (2:3 scenes, 3:4 characters), label below, no cropped heads.
- Phase 2 DONE (same day, owner asked for the dashboard too): Style C is now the ONLY theme of the whole site. index.html + src/lib/theme.tsx always set `data-theme="light"` + class `theme-studio` on <html> (so portals/modals get it too); the light palette in index.css IS the studio palette; theme toggle removed (Topbar, Settings). Neon leftovers neutralised globally in index.css (violet→fuchsia gradients = flat ink, gradient text = cherry, blurred halos hidden, fuchsia text/border mapped). Sidebar active = white pill; buy-credits button = black pill; WelcomeIntro switched to light.
- The old dark palette (`:root` block) is unused now; neon backdrop `.app-backdrop` hidden by the light rule.

## Dec 8 2026: Meta Pixel (for Meta Ads)
- `src/lib/metaPixel.ts` + `src/components/legal/AdsConsent.tsx` (banner in App, `SignupTracker` in AppShell). Pixel loads ONLY after "Accepter" (CNIL); choice in localStorage `storyit:ads-consent`.
- Events: PageView (each route), CompleteRegistration (account < 1 day, once per browser), InitiateCheckout (billingService.checkout before redirect, product + $ value), back with `?checkout=success` → StartTrial (trial) or Subscribe+Purchase (plan) or Purchase (pack).
- Pixel ID: `META_PIXEL_ID` (VITE_META_PIXEL_ID or the constant). Empty = nothing loads, no banner. Privacy page section 7 updated.
- Later idea: Conversions API from whop-webhook (server-side Purchase with real amounts) once ads run.

## Scenes picked by the customer + every clip kept (Dec 8 2026)
- Wizard step « Durée »: « Découpage en scènes » (`ScenePicker.tsx`): Automatique (default) or « Je choisis mes scènes »
  (2 to 9 scenes of 6/10/15 s, total within `LENGTH_RANGE`, presets Rythmé / Équilibré / Plans longs in `SCENE_PRESETS`).
  Sent as `scenes` to `prompts` (phase script) → `data.scenes`; the script prompt imposes the cut (`lengthRule`), and
  `applyScenes` forces each clip's exact length when the count matches. Dropped when the length changes.
- The worker keeps each animated clip (no subtitles/music) in `library/{uid}/{asset}-clips/sceneN.mp4`, paths in
  `prompt_videos.clip_paths` (migration 0068, applied). `prompt-videos` action `clips` → watch + download links;
  `SceneClips.tsx` shows them next to the finished video (videos made before: nothing shown).
- Not done: deleting a library video does not delete its scene clips.

## Cancellation fixed + reasons visible (Dec 8 2026)
- RULE: any data collected for the owner must have a screen to see it, and the owner is told when it starts arriving.
  (The cancel survey from migration 0066 stored answers for 2 weeks with no screen and nobody told the owner.)
- `billing` action `cancel_plan` { reason, details }: cancels right here at the end of the paid period (Whop
  `/memberships/{id}/cancel` with cancel_at_period_end=true; Stripe cancel_at_period_end; manual = never renews;
  Dodo/Paddle → `portal: true`). Idempotent (already cancelling → no new answer, no e-mail). Stores the answer
  (outcome cancel) and e-mails the owner via `notify-signup` alert. Before: customers were sent to Whop's page and
  3 out of 4 tried 4 to 8 times.
- ManageBilling: « Résilier mon abonnement » is a real button now; « C'est fait » screen with the end date; on error,
  a link to the payment page.
- Admin dashboard: `CancelsPanel` (« Pourquoi ils résilient ») from admin-stats `cancels` (one line per person,
  number of tries, videos made, comment). First answers (Nov 27 to Dec 3): 4 people, all cancelled on sign-up day
  during the trial (1 video each, except 5 failed videos for one on Dec 3: OpenAI image model refused). Owner said:
  no apology bonus.

## Where customers come from (Dec 9 2026)
- `src/lib/attribution.ts`: on arrival, utm_source/medium/campaign/content, fbclid/ttclid/gclid or the referring site
  (sign-in / payment pages ignored) kept in localStorage `storyit:attribution` (30 days; an ad link replaces a plain
  visit, never the reverse). `SignupTracker` calls `repository.setAttribution` → RPC `set_attribution` (migration 0069,
  applied): stored once in `profiles.attribution`, accounts under 3 days old only.
- Admin: members show « vient de facebook · pubA »; card « D'où viennent les clients (liens suivis) » = admin-stats
  `kpis.channels` (sign-ups, made a video, paid). Meta ads use `utm_source=facebook&utm_content=pubA|pubB|pubC`.
- Privacy page mentions it. Accounts made before Dec 9 have no tracked source.
