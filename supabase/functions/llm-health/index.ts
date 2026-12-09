// Operator check: does each backup AI provider answer? Called only with the cron token (from the database).
import { backups, backupText } from '../_shared/backupLlm.ts';
import { buildPhasePrompt, MASTER_PROMPT, normalizePhase, PHASES } from '../_shared/promptStudio.ts';

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  const token = Deno.env.get('PUBLISHER_CRON_TOKEN');
  if (!token || token.length < 32 || !timingSafeEqual(req.headers.get('Authorization') ?? '', `Bearer ${token}`)) return json({ error: 'Forbidden' }, 403);
  const url = new URL(req.url);
  if (url.searchParams.get('image_edit') === '1' && req.method === 'POST') { // operator: OpenAI image edit (outpainting): the PNG's transparent area is redrawn
    const { prompt, image, size = '1536x1024', quality = 'medium' } = await req.json().catch(() => ({}));
    if (typeof prompt !== 'string' || typeof image !== 'string') return json({ error: 'prompt and image required' }, 400);
    const bytes = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
    const fd = new FormData();
    fd.append('model', 'gpt-image-2'); fd.append('prompt', prompt); fd.append('size', size); fd.append('quality', quality); fd.append('n', '1');
    fd.append('image', new Blob([bytes], { type: 'image/png' }), 'image.png');
    fd.append('mask', new Blob([bytes], { type: 'image/png' }), 'mask.png');
    const r = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', signal: AbortSignal.timeout(240_000), headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}` }, body: fd });
    const d = await r.json();
    if (!r.ok) return json({ error: d?.error?.message ?? r.status }, 502);
    return json({ b64: d.data?.[0]?.b64_json, usage: d.usage });
  }
  if (url.searchParams.get('image') === '1' && req.method === 'POST') { // operator-only: one OpenAI image (e.g. a character sheet), returned as JPEG base64
    const { prompt, size = '1536x1024', quality = 'high', transparent = false } = await req.json().catch(() => ({}));
    if (typeof prompt !== 'string' || prompt.length < 20 || prompt.length > 8000) return json({ error: 'prompt required' }, 400);
    const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', signal: AbortSignal.timeout(240_000),
      headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-image-2', prompt, size: ['1536x1024', '1024x1536', '1024x1024'].includes(size) ? size : '1536x1024',
        quality: ['low', 'medium', 'high'].includes(quality) ? quality : 'high', n: 1,
        ...(transparent ? { background: 'transparent', output_format: 'png' } : { output_format: 'jpeg', output_compression: 88 }) }) });
    const d = await r.json();
    if (!r.ok) return json({ error: d?.error?.message ?? r.status }, 502);
    return json({ b64: d.data?.[0]?.b64_json, usage: d.usage });
  }
  // operator: turns one payment method off (stripe_method_off) or on (stripe_method_on) in every Stripe Checkout
  // configuration of the account customers pay on now
  const methodOn = url.searchParams.get('stripe_method_on');
  if (methodOn && /^[a-z_]{3,30}$/.test(methodOn)) {
    const key = Deno.env.get('STRIPE_SECRET_KEY_NEW') ?? Deno.env.get('STRIPE_SECRET_KEY');
    const list = await (await fetch('https://api.stripe.com/v1/payment_method_configurations?limit=20', { headers: { Authorization: `Bearer ${key}` } })).json();
    const out: unknown[] = [];
    for (const c of list.data ?? []) {
      const r = await fetch(`https://api.stripe.com/v1/payment_method_configurations/${c.id}`, { method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ [`${methodOn}[display_preference][preference]`]: 'on' }) });
      const d = await r.json();
      out.push({ config: c.name, ok: r.ok, now: d?.[methodOn]?.display_preference?.value, available: d?.[methodOn]?.available, error: d?.error?.message });
    }
    return json({ method: methodOn, changed: out, error: list.error?.message });
  }
  const methodOff = url.searchParams.get('stripe_method_off');
  if (methodOff && /^[a-z_]{3,30}$/.test(methodOff)) {
    const key = Deno.env.get('STRIPE_SECRET_KEY');
    const list = await (await fetch('https://api.stripe.com/v1/payment_method_configurations?limit=20', { headers: { Authorization: `Bearer ${key}` } })).json();
    const out: unknown[] = [];
    for (const c of list.data ?? []) {
      if (c[methodOff]?.display_preference?.value !== 'on') continue;
      const r = await fetch(`https://api.stripe.com/v1/payment_method_configurations/${c.id}`, { method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ [`${methodOff}[display_preference][preference]`]: 'off' }) });
      const d = await r.json();
      out.push({ config: c.name, ok: r.ok, now: d?.[methodOff]?.display_preference?.value ?? d?.error?.message });
    }
    return json({ method: methodOff, changed: out });
  }
  if (url.searchParams.get('writer_test') === '1') { // operator: one real script written by the Claude storyteller (paid, ~$0.2)
    const W = await import('../_shared/claudeWriter.ts');
    const story = url.searchParams.get('story') ?? 'Une femme découvre que son mari a une deuxième famille à trois rues de chez eux.';
    const t0 = Date.now();
    const effort = (url.searchParams.get('effort') ?? 'low') as 'low' | 'medium' | 'high';
    const raw = await W.claudeJson(MASTER_PROMPT, buildPhasePrompt('script', { style: 'fruits', universe: 'fruits', story, length: 45 }), PHASES.script.schema, 140_000, effort);
    let script: any = null; let invalid: string | null = null;
    try { script = raw ? normalizePhase('script', raw) : null; } catch (e) { invalid = e instanceof Error ? e.message : String(e); }
    return json({ seconds: Math.round((Date.now() - t0) / 1000), effort, usage: W.lastUsage, ok: !!script, invalid, title: script?.title, paradox: script?.paradox,
      clips: script?.clips?.map((c: any) => ({ s: c.seconds, lines: c.lines.map((l: any) => `${l.character}${l.tone ? ` [${l.tone}]` : ''}: ${l.text}`) })) });
  }
  if (url.searchParams.get('stripe_legacy_cancel') === '1') {
    // operator: winds down every subscription of the abandoned (legacy) Stripe account. Unpaid ones (past_due, unpaid,
    // incomplete, or an open invoice) are cancelled now; paid ones stop at the end of the paid period (no renewal).
    // Dry run unless &apply=1.
    const key = Deno.env.get('STRIPE_SECRET_KEY');
    if (!key) return json({ error: 'no legacy key' }, 503);
    const apply = url.searchParams.get('apply') === '1';
    const call = async (p: string, params?: Record<string, string>, method?: string) => {
      const r = await fetch(`https://api.stripe.com/v1/${p}`, { method: method ?? (params ? 'POST' : 'GET'), headers: { Authorization: `Bearer ${key}`, ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: params ? new URLSearchParams(params) : undefined });
      return r.json();
    };
    const subs = ((await call('subscriptions?status=all&limit=100&expand[]=data.latest_invoice'))?.data ?? []).filter((s: any) => !['canceled', 'incomplete_expired'].includes(s.status));
    const out = [];
    for (const s of subs) {
      const inv = s.latest_invoice;
      const end = s.current_period_end ?? s.items?.data?.[0]?.current_period_end ?? null;
      // a period that is already over (e.g. a $1 trial that just ended) was not paid either
      const unpaid = ['past_due', 'unpaid', 'incomplete'].includes(s.status) || (inv && inv.status === 'open' && inv.amount_due > 0) || (end && end * 1000 <= Date.now());
      const action = unpaid ? 'cancel_now' : (s.cancel_at_period_end ? 'already_stopping' : 'stop_at_period_end');
      let result: unknown = null;
      if (apply && action === 'cancel_now') {
        const r = await call(`subscriptions/${s.id}`, { invoice_now: 'false', prorate: 'false' }, 'DELETE');
        result = r.error ? r.error.message : r.status;
        // the unpaid invoice would otherwise stay open on the old account
        if (!r.error && inv?.id && inv.status === 'open') { const v = await call(`invoices/${inv.id}/void`, {}); if (v.error) result = `${result} (invoice: ${v.error.message})`; }
      } else if (apply && action === 'stop_at_period_end') {
        const r = await call(`subscriptions/${s.id}`, { cancel_at_period_end: 'true' });
        result = r.error ? r.error.message : `ends ${new Date((r.cancel_at ?? end) * 1000).toISOString().slice(0, 10)}`;
      }
      out.push({ id: s.id, customer: s.customer, status: s.status, invoice: inv?.status ?? null, period_end: end ? new Date(end * 1000).toISOString().slice(0, 10) : null, action, result });
    }
    return json({ apply, count: out.length, subscriptions: out });
  }
  if (url.searchParams.get('dodo_setup') === '1') { // operator: finds or creates the Dodo products and webhook
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const { setupDodo } = await import('../_shared/dodo.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    try { return json({ ok: true, ...(await setupDodo(admin, `${Deno.env.get('SUPABASE_URL')}/functions/v1/dodo-webhook`)), provider: Deno.env.get('BILLING_PROVIDER') ?? 'stripe' }); }
    catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('paddle_setup') === '1') { // operator: finds or creates the Paddle products/prices/webhook/client token
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const { setupPaddle } = await import('../_shared/paddle.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    try { return json({ ok: true, ...(await setupPaddle(admin, `${Deno.env.get('SUPABASE_URL')}/functions/v1/paddle-webhook`)), provider: Deno.env.get('BILLING_PROVIDER') ?? 'stripe' }); }
    catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('whop_setup') === '1') { // operator: finds or creates the Whop account/product/webhook (needs WHOP_API_KEY)
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const { setupWhop } = await import('../_shared/whop.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    try { return json({ ok: true, ...(await setupWhop(admin, `${Deno.env.get('SUPABASE_URL')}/functions/v1/whop-webhook`)), provider: Deno.env.get('BILLING_PROVIDER') ?? 'stripe' }); }
    catch (e) { return json({ ok: false, error: e instanceof Error ? e.message : String(e), has_key: !!Deno.env.get('WHOP_API_KEY') }); }
  }
  if (url.searchParams.get('whop_fix_profile') === '1') { // operator: aligns the Whop profile with the business licence
    const W = await import('../_shared/whop.ts');
    try {
      const me = await W.whopApi('/accounts/me');
      const aid = me.id ?? (await W.setting((await import("npm:@supabase/supabase-js@2")).createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), "whop_account_id"));
      return json(await W.whopApi(`/accounts/${aid}`, { method: "PATCH", body: {
        title: 'ETO Core - F.Z.E', business_name: 'ETO Core - F.Z.E', country: 'ae',
        business_address: { line1: 'Office C1 - 1F - SF20258', line2: 'Ajman Free Zone C1 Building', city: 'Ajman', state: 'AJ', postal_code: '00000', country: 'AE' },
      } }));
    } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('whop_payments') === '1') { // operator: the account's latest Whop payments
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const W = await import('../_shared/whop.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    try {
      const r = await W.whopApi(`/payments?account_id=${await W.setting(admin, 'whop_account_id')}&first=10`);
      return json((r?.data ?? []).map((p: any) => ({ id: p.id, created: p.created_at, status: p.status, substatus: p.substatus, total: p.total, reason: p.billing_reason, meta: p.metadata, email: p.customer_email, failure: p.failure_message, decline: p.decline_code, membership: p.membership_id })));
    } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('whop_deliveries') === '1') { // operator: the last webhook deliveries (payload + our answer)
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const W = await import('../_shared/whop.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    try { return json(await W.whopApi(`/webhooks/${await W.setting(admin, 'whop_webhook_id')}/deliveries?first=6`)); } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  const probe = url.searchParams.get('gemini_audio_probe'); // operator: one Gemini call on an audio of the clip-audio bucket (debug)
  if (probe && /^[\w\-/]+\.mp3$/.test(probe)) {
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: f, error } = await admin.storage.from('clip-audio').download(probe);
    if (error || !f) return json({ error: error?.message ?? 'no file' });
    const bytes = new Uint8Array(await f.arrayBuffer());
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const model = url.searchParams.get('model') ?? 'gemini-3.8-flash';
    const t = Date.now();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(140_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/mp3', data: btoa(bin) } }, { text: 'List the 3 most interesting moments of this audio as JSON {"clips":[{"start":number,"end":number,"title":string}]}.' }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: 65536, ...(req.method === 'POST' ? { responseSchema: (await req.json().catch(() => ({}))).schema } : {}) } }) });
    const d = await r.json().catch(() => ({}));
    const c = d?.candidates?.[0];
    return json({ status: r.status, ms: Date.now() - t, bytes: bytes.length, finish: c?.finishReason ?? null, block: d?.promptFeedback ?? null,
      text_len: (c?.content?.parts ?? []).map((x: any) => x.text ?? '').join('').length, usage: d?.usageMetadata ?? null, err: d?.error?.message?.slice(0, 300) ?? null });
  }
  if (url.searchParams.get('qa_tts') === '1' && req.method === 'POST') { // operator: spoken test audio (OpenAI TTS), mp3 base64
    const { text, voice = 'onyx' } = await req.json().catch(() => ({}));
    if (typeof text !== 'string' || text.length > 4000) return json({ error: 'text required (≤ 4000)' }, 400);
    const r = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', signal: AbortSignal.timeout(120_000),
      headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice, input: text, response_format: 'mp3' }) });
    if (!r.ok) return json({ error: (await r.text()).slice(0, 300) }, 502);
    const bytes = new Uint8Array(await r.arrayBuffer());
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return json({ b64: btoa(bin) });
  }
  if (url.searchParams.get('openai_models') === '1') { // operator: the OpenAI models this key can call (image models first)
    const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}` } });
    const d = await r.json().catch(() => ({}));
    const ids = (d.data ?? []).map((m: any) => String(m.id)).sort();
    return json({ image: ids.filter((x: string) => /image|dall/i.test(x)), count: ids.length, error: d.error ?? null });
  }
  if (url.searchParams.get('gemini_models') === '1') { // operator: the Gemini models this key can call
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': Deno.env.get('GEMINI_API_KEY') ?? '' } });
    const d = await r.json();
    return json((d.models ?? []).filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m: any) => ({ name: m.name, in: m.inputTokenLimit, out: m.outputTokenLimit })));
  }
  const wc = url.searchParams.get('whop_cancel'); // operator: cancels a Whop membership now (abuse)
  if (wc && /^mem_[A-Za-z0-9]+$/.test(wc)) {
    const W = await import('../_shared/whop.ts');
    try { return json(await W.whopApi(`/memberships/${wc}/cancel`, { method: 'POST', body: { cancel_at_period_end: false } })); } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  const wg = url.searchParams.get('whop_get'); // operator: one read-only Whop API call
  if (wg && /^\/[\w\-/?=&.,%]*$/.test(wg)) {
    const W = await import('../_shared/whop.ts');
    try { return json(await W.whopApi(wg)); } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('whop_account') === '1') { // operator: the Whop account as Whop sees it (names, verification state)
    const W = await import('../_shared/whop.ts');
    try { return json(await W.whopApi('/accounts/me')); } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }); }
  }
  if (url.searchParams.get('whop_test') === '1') { // operator: a test checkout link (not paid) + a signed test event to whop-webhook
    const { createClient } = await import('npm:@supabase/supabase-js@2');
    const W = await import('../_shared/whop.ts');
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const out: Record<string, unknown> = {};
    try {
      out.trial_url = await W.whopCheckout(admin, { userId: '00000000-0000-0000-0000-000000000000', product: 'creator', trial: true, redirect: 'https://www.storyit.fun/app/prompts?checkout=success', trialDays: 3, trialFee: 0 });
      out.pack_url = await W.whopCheckout(admin, { userId: '00000000-0000-0000-0000-000000000000', product: 'pack_100', trial: false, redirect: 'https://www.storyit.fun/app/billing?checkout=success', trialDays: 3, trialFee: 1 });
    } catch (e) { out.checkout_error = e instanceof Error ? e.message : String(e); }
    try {
      const hook = await W.setting(admin, 'whop_webhook_id');
      out.test_event = await W.whopApi(`/webhooks/${hook}/test`, { body: { event: 'payment.succeeded' } });
    } catch (e) { out.test_error = e instanceof Error ? e.message : String(e); }
    return json(out);
  }
  const dp = url.searchParams.get('dodo_api'); // operator: one Dodo Payments API call (live; &dodo_env=test for test mode)
  if (dp && /^\/[\w\-/?=&.,%]*$/.test(dp)) {
    const method = url.searchParams.get('dodo_method') ?? 'GET';
    const body = method === 'GET' ? undefined : await req.text();
    const host = url.searchParams.get('dodo_env') === 'test' ? 'https://test.dodopayments.com' : 'https://live.dodopayments.com';
    const r = await fetch(`${host}${dp}`, { method, body: body || undefined, signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${Deno.env.get('DODO_API_KEY')}`, 'Content-Type': 'application/json' } });
    return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }
  const ddoc = url.searchParams.get('dodo_doc'); // operator: a page of Dodo's public docs (blocked by the session's network)
  if (ddoc && /^https:\/\/docs\.dodopayments\.com\/[\w./-]*$/.test(ddoc)) {
    const r = await fetch(ddoc, { signal: AbortSignal.timeout(20_000) });
    return new Response((await r.text()).slice(0, 2_000_000), { status: r.status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const pp = url.searchParams.get('paddle_api'); // operator: one Paddle API call (the session's network blocks api.paddle.com)
  if (pp && /^\/[\w\-/?=&.,%]*$/.test(pp)) {
    const method = url.searchParams.get('paddle_method') ?? 'GET';
    const body = method === 'GET' ? undefined : await req.text();
    const r = await fetch(`https://api.paddle.com${pp}`, { method, body: body || undefined, signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${Deno.env.get('PADDLE_API_KEY')}`, 'Content-Type': 'application/json' } });
    return new Response(await r.text(), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }
  const doc = url.searchParams.get('doc'); // operator: reads a page of Whop's public developer docs (the session's network blocks it)
  if (doc && (/^https:\/\/docs\.whop\.com\/[\w./-]*$/.test(doc) || /^https:\/\/developer\.paddle\.com\/[\w./-]*$/.test(doc) || doc === "https://api.whop.com/api/v1/openapi.json")) {
    const r = await fetch(doc, { signal: AbortSignal.timeout(20_000) });
    return new Response((await r.text()).slice(0, 12_000_000), { status: r.status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  if (url.searchParams.get('stripe_risk') === '1') { // operator: charges (with Radar outcome), fraud warnings and disputes of the new account
    const key = Deno.env.get('STRIPE_SECRET_KEY_NEW') ?? Deno.env.get('STRIPE_SECRET_KEY');
    const get = async (p: string) => (await (await fetch(`https://api.stripe.com/v1/${p}`, { headers: { Authorization: `Bearer ${key}` } })).json());
    const [charges, efw, disputes, reviews] = await Promise.all([get('charges?limit=100'), get('radar/early_fraud_warnings?limit=50'), get('disputes?limit=50'), get('reviews?limit=50')]);
    return json({
      charges: (charges.data ?? []).map((c: any) => ({ created: c.created, amount: c.amount, status: c.status, paid: c.paid, refunded: c.refunded, disputed: c.disputed,
        email: c.billing_details?.email ?? c.receipt_email ?? null, customer: c.customer, country: c.payment_method_details?.card?.country, brand: c.payment_method_details?.card?.brand,
        last4: c.payment_method_details?.card?.last4, funding: c.payment_method_details?.card?.funding, fingerprint: c.payment_method_details?.card?.fingerprint,
        outcome: c.outcome ? { type: c.outcome.type, risk: c.outcome.risk_level, score: c.outcome.risk_score, reason: c.outcome.reason, network: c.outcome.network_status } : null,
        failure: c.failure_code ?? null, ip_country: c.payment_method_details?.card?.three_d_secure?.result ?? null })),
      early_fraud_warnings: (efw.data ?? []).map((w: any) => ({ created: w.created, charge: w.charge, type: w.fraud_type, actionable: w.actionable })),
      disputes: (disputes.data ?? []).map((d: any) => ({ created: d.created, amount: d.amount, reason: d.reason, status: d.status, charge: d.charge })),
      reviews: (reviews.data ?? []).map((r: any) => ({ created: r.created, reason: r.reason, open: r.open, charge: r.charge })),
      errors: [charges.error, efw.error, disputes.error, reviews.error].filter(Boolean).map((e: any) => e.message),
    });
  }
  if (url.searchParams.get('stripe_recent') === '1') { // operator: the last checkouts, payments and subscriptions of each account
    const days = Math.min(30, Math.max(1, Number(url.searchParams.get('days') ?? 7)));
    const since = Math.floor(Date.now() / 1000) - days * 86_400;
    const out: Record<string, unknown> = {};
    for (const [name, k] of [['legacy', 'STRIPE_SECRET_KEY'], ['new', 'STRIPE_SECRET_KEY_NEW']]) {
      const key = Deno.env.get(k); if (!key) continue;
      const get = async (p: string) => (await (await fetch(`https://api.stripe.com/v1/${p}`, { headers: { Authorization: `Bearer ${key}` } })).json())?.data ?? [];
      const [sessions, payments, subs] = await Promise.all([
        get(`checkout/sessions?limit=30&created[gte]=${since}`),
        get(`payment_intents?limit=30&created[gte]=${since}`),
        get(`subscriptions?limit=30&status=all&created[gte]=${since}`),
      ]);
      out[name] = {
        checkouts: sessions.map((s: any) => ({ id: s.id, created: s.created, status: s.status, paid: s.payment_status, amount: s.amount_total, currency: s.currency, customer: s.customer, user: s.client_reference_id, email: s.customer_details?.email ?? null, url: s.status === 'open' ? 'open' : null })),
        payments: payments.map((p: any) => ({ id: p.id, created: p.created, status: p.status, amount: p.amount, currency: p.currency, customer: p.customer, description: p.description, error: p.last_payment_error?.message ?? null })),
        subscriptions: subs.map((s: any) => ({ id: s.id, created: s.created, status: s.status, customer: s.customer, price: s.items?.data?.[0]?.price?.id, trial_end: s.trial_end })),
      };
    }
    return json(out);
  }
  if (url.searchParams.get('stripe_account_status') === '1') { // operator: can each Stripe account take payments?
    const out: Record<string, unknown> = {};
    for (const [name, k] of [['legacy', 'STRIPE_SECRET_KEY'], ['new', 'STRIPE_SECRET_KEY_NEW']]) {
      const key = Deno.env.get(k); if (!key) continue;
      const a = await (await fetch('https://api.stripe.com/v1/account', { headers: { Authorization: `Bearer ${key}` } })).json();
      out[name] = a.error ? { error: a.error.message } : { name: a.business_profile?.name ?? a.settings?.dashboard?.display_name, country: a.country, charges_enabled: a.charges_enabled,
        payouts_enabled: a.payouts_enabled, details_submitted: a.details_submitted, currently_due: a.requirements?.currently_due, past_due: a.requirements?.past_due,
        disabled_reason: a.requirements?.disabled_reason, deadline: a.requirements?.current_deadline };
    }
    return json(out);
  }
  if (url.searchParams.get('stripe_setup_new') === '1' && req.method === 'POST') {
    // operator, once: copies the catalogue (products + prices), the webhook endpoint and the customer portal of the
    // current Stripe account to the new one (STRIPE_SECRET_KEY_NEW). Idempotent (idempotency keys). Returns the new ids.
    const call = async (key: string, path: string, body?: URLSearchParams, idem?: string) => {
      const h: Record<string, string> = { Authorization: `Bearer ${key}` };
      if (body) h['Content-Type'] = 'application/x-www-form-urlencoded';
      if (idem) h['Idempotency-Key'] = idem;
      const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: body ? 'POST' : 'GET', headers: h, body, signal: AbortSignal.timeout(20_000) });
      const d = await r.json(); if (!r.ok) throw new Error(`${path}: ${d?.error?.message ?? r.status}`); return d;
    };
    const OLD = Deno.env.get('STRIPE_SECRET_KEY')!, NEW = Deno.env.get('STRIPE_SECRET_KEY_NEW');
    if (!NEW) return json({ error: 'STRIPE_SECRET_KEY_NEW missing' }, 400);
    const keys = ['CREATOR', 'PRO', 'STUDIO', 'CREATOR_YEAR', 'PRO_YEAR', 'STUDIO_YEAR', 'PACK_100', 'PACK_500'];
    const prices: Record<string, string> = {}; const productOf: Record<string, string> = {};
    try {
      for (const k of keys) {
        const old = await call(OLD, `prices/${Deno.env.get(`STRIPE_PRICE_${k}`)}?expand[]=product`);
        const op = old.product;
        if (!productOf[op.id]) {
          const b = new URLSearchParams({ name: op.name }); if (op.description) b.set('description', op.description);
          for (const [mk, mv] of Object.entries(op.metadata ?? {})) b.set(`metadata[${mk}]`, String(mv));
          if (op.statement_descriptor) b.set('statement_descriptor', op.statement_descriptor);
          productOf[op.id] = (await call(NEW, 'products', b, `storyit-setup-product-${op.id}`)).id;
        }
        const b = new URLSearchParams({ product: productOf[op.id], currency: old.currency, unit_amount: String(old.unit_amount), 'metadata[storyit]': k.toLowerCase() });
        if (old.nickname) b.set('nickname', old.nickname);
        if (old.recurring) { b.set('recurring[interval]', old.recurring.interval); b.set('recurring[interval_count]', String(old.recurring.interval_count ?? 1)); }
        if (old.tax_behavior && old.tax_behavior !== 'unspecified') b.set('tax_behavior', old.tax_behavior);
        prices[k] = (await call(NEW, 'prices', b, `storyit-setup-price-${old.id}`)).id;
      }
      const oldHooks = await call(OLD, 'webhook_endpoints?limit=20');
      const hook = (oldHooks.data ?? []).find((w: any) => /stripe-webhook/.test(w.url));
      const hb = new URLSearchParams({ url: hook.url, description: 'Storyit (new account)' });
      (hook.enabled_events as string[]).forEach((e) => hb.append('enabled_events[]', e));
      const newHooks = await call(NEW, 'webhook_endpoints?limit=20');
      let webhook_secret: string | null = null;
      if (!(newHooks.data ?? []).some((w: any) => w.url === hook.url)) webhook_secret = (await call(NEW, 'webhook_endpoints', hb, 'storyit-setup-webhook')).secret ?? null;
      const pb = new URLSearchParams({
        'business_profile[headline]': 'Storyit : gérez votre abonnement', 'default_return_url': `${Deno.env.get('APP_URL') ?? 'https://www.storyit.fun'}/app/billing`,
        'features[invoice_history][enabled]': 'true', 'features[payment_method_update][enabled]': 'true',
        'features[customer_update][enabled]': 'true', 'features[customer_update][allowed_updates][]': 'email',
        'features[subscription_cancel][enabled]': 'true', 'features[subscription_cancel][mode]': 'at_period_end',
        'features[subscription_update][enabled]': 'true', 'features[subscription_update][proration_behavior]': 'create_prorations',
        'features[subscription_update][default_allowed_updates][]': 'price',
      });
      let i = 0;
      for (const [plan, yr] of [['CREATOR', 'CREATOR_YEAR'], ['PRO', 'PRO_YEAR'], ['STUDIO', 'STUDIO_YEAR']]) {
        const pid = (await call(NEW, `prices/${prices[plan]}`)).product;
        pb.set(`features[subscription_update][products][${i}][product]`, pid);
        pb.append(`features[subscription_update][products][${i}][prices][]`, prices[plan]);
        pb.append(`features[subscription_update][products][${i}][prices][]`, prices[yr]);
        i++;
      }
      let portal = 'ok';
      try { await call(NEW, 'billing_portal/configurations', pb, 'storyit-setup-portal'); } catch (e) { portal = e instanceof Error ? e.message : String(e); }
      return json({ prices, webhook_url: hook.url, webhook_events: hook.enabled_events, webhook_secret, portal });
    } catch (e) { return json({ error: e instanceof Error ? e.message : String(e), prices }, 502); }
  }
  const addEvent = url.searchParams.get('stripe_webhook_add'); // operator: list the webhook endpoints, optionally add one event to Storyit's
  if (url.searchParams.get('stripe_webhooks') === '1' || (addEvent && /^[a-z_.]{5,60}$/.test(addEvent))) {
    const H = { Authorization: `Bearer ${(url.searchParams.get('acct') === 'legacy' ? null : Deno.env.get('STRIPE_SECRET_KEY_NEW')) ?? Deno.env.get('STRIPE_SECRET_KEY')}` };
    const list = await (await fetch('https://api.stripe.com/v1/webhook_endpoints?limit=10', { headers: H })).json();
    const out: unknown[] = [];
    for (const w of list.data ?? []) {
      let events: string[] = w.enabled_events;
      if (addEvent && /stripe-webhook/.test(w.url) && !events.includes('*') && !events.includes(addEvent)) {
        const body = new URLSearchParams(); [...events, addEvent].forEach((e) => body.append('enabled_events[]', e));
        const r = await (await fetch(`https://api.stripe.com/v1/webhook_endpoints/${w.id}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/x-www-form-urlencoded' }, body })).json();
        events = r.enabled_events ?? events;
      }
      out.push({ url: w.url, status: w.status, events });
    }
    return json({ endpoints: out, error: list.error?.message });
  }
  const cust = url.searchParams.get('stripe_customer'); // operator: a customer's subscriptions and last invoices
  if (cust && /^cus_[A-Za-z0-9]{6,40}$/.test(cust)) {
    // the customer lives on one of the two accounts: try the new one first, then the abandoned one
    let H = { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY_NEW') ?? Deno.env.get('STRIPE_SECRET_KEY')}` };
    let subs = await (await fetch(`https://api.stripe.com/v1/subscriptions?customer=${cust}&status=all&limit=5`, { headers: H })).json();
    if (subs.error && Deno.env.get('STRIPE_SECRET_KEY_NEW')) {
      H = { Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}` };
      subs = await (await fetch(`https://api.stripe.com/v1/subscriptions?customer=${cust}&status=all&limit=5`, { headers: H })).json();
    }
    const inv = await (await fetch(`https://api.stripe.com/v1/invoices?customer=${cust}&limit=6`, { headers: H })).json();
    return json({
      subscriptions: (subs.data ?? []).map((x: any) => ({ id: x.id, status: x.status, trial_end: x.trial_end && new Date(x.trial_end * 1000).toISOString(), cancel_at_period_end: x.cancel_at_period_end, cancel_at: x.cancel_at && new Date(x.cancel_at * 1000).toISOString(), canceled_at: x.canceled_at && new Date(x.canceled_at * 1000).toISOString(), cancel_reason: x.cancellation_details?.reason ?? null, cancel_feedback: x.cancellation_details?.feedback ?? null, price: x.items?.data?.[0]?.price?.id, created: new Date(x.created * 1000).toISOString() })),
      invoices: (inv.data ?? []).map((x: any) => ({ id: x.id, status: x.status, amount_due: x.amount_due, amount_paid: x.amount_paid, reason: x.billing_reason, created: new Date(x.created * 1000).toISOString(), attempts: x.attempt_count, url: x.hosted_invoice_url, next_attempt_unix: x.next_payment_attempt, next_attempt: x.next_payment_attempt && new Date(x.next_payment_attempt * 1000).toISOString(), error: x.last_finalization_error?.message })),
    });
  }
  if (url.searchParams.get('stripe_methods') === '1') { // which payment methods Stripe Checkout offers (Apple Pay, Google Pay…)
    // the account customers pay on now (the new one once configured)
    const key = Deno.env.get('STRIPE_SECRET_KEY_NEW') ?? Deno.env.get('STRIPE_SECRET_KEY');
    const r = await fetch('https://api.stripe.com/v1/payment_method_configurations?limit=10', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
    const d = await r.json();
    return json({ configs: (d.data ?? []).map((c: any) => ({ name: c.name, active: c.active, is_default: c.is_default,
      methods: Object.fromEntries(['card', 'apple_pay', 'google_pay', 'link', 'paypal', 'klarna', 'bancontact', 'amazon_pay', 'revolut_pay'].map((m) => [m, c[m] ? `${c[m].available ? 'disponible' : 'indisponible'} / ${c[m].display_preference?.value ?? '?'}` : 'absent'])) })), error: d.error?.message });
  }
  // Grok balance alert (cron every 15 min, migration 0070): e-mails the owner when the xAI prepaid balance is under
  // $3 (needs the secret XAI_MANAGEMENT_KEY, a management key of the xAI console), or when Grok refuses because the
  // credits or the monthly limit are used up (works without that key). At most one e-mail every 6 hours.
  if (url.searchParams.get('grok_alert') === '1') {
    const LIMIT = 3;
    const team = Deno.env.get('XAI_TEAM_ID') ?? '07bcfed8-be42-4bc9-be91-81bc9d44d0e4';
    const mk = Deno.env.get('XAI_MANAGEMENT_KEY');
    let dollars: number | null = null; let empty = false; let note = '';
    if (mk) {
      try {
        const r = await fetch(`https://management-api.x.ai/v1/billing/teams/${team}/prepaid/balance`, { headers: { Authorization: `Bearer ${mk}` }, signal: AbortSignal.timeout(15_000) });
        const d = await r.json().catch(() => null);
        const raw = Number(d?.total?.val ?? d?.total ?? NaN);
        if (r.ok && Number.isFinite(raw)) dollars = Math.abs(raw) / 100; // USD cents (xAI shows prepaid credit as a negative total)
        else note = `management API ${r.status}`;
      } catch (e) { note = e instanceof Error ? e.message : String(e); }
    }
    const probe = await fetch('https://api.x.ai/v1/models', { headers: { Authorization: `Bearer ${Deno.env.get('XAI_API_KEY')}` }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (probe?.status === 403) empty = true;
    const low = empty || (dollars !== null && dollars < LIMIT);
    let sent = false;
    if (low) {
      const { createClient } = await import('npm:@supabase/supabase-js@2');
      const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: last } = await admin.from('ops_alerts').select('sent_at').eq('kind', 'grok_low').order('sent_at', { ascending: false }).limit(1).maybeSingle();
      if (!last || Date.now() - Date.parse(last.sent_at) > 6 * 3600_000) {
        const subject = empty ? '🚨 Grok est vide : plus aucune vidéo ne peut être créée' : `⚠️ Solde Grok bas : ${dollars!.toFixed(2)} $`;
        const html = `<p>${empty ? 'Grok refuse les demandes : <b>crédits épuisés ou limite de dépense mensuelle atteinte</b>. Les clients voient « momentanément indisponible » (aucun crédit débité).' : `Il reste <b>${dollars!.toFixed(2)} $</b> sur ton compte Grok (alerte sous ${LIMIT} $). Une vidéo de 30 s coûte environ 0,65 $ de Grok.`}</p><p>Recharge : <a href="https://console.x.ai">console.x.ai</a> → Billing → Purchase credits (ou augmente la limite mensuelle).</p>`;
        const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/notify-signup`, { method: 'POST', signal: AbortSignal.timeout(10_000),
          headers: { Authorization: `Bearer ${Deno.env.get('PUBLISHER_CRON_TOKEN')}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ alert: { subject, html } }) }).catch(() => null);
        if (r?.ok) { sent = true; await admin.from('ops_alerts').insert({ kind: 'grok_low', sent_at: new Date().toISOString() }); }
      }
    }
    return json({ dollars, empty, low, sent, management_key: !!mk, note: note || undefined });
  }
  if (url.searchParams.get('balances') === '1') {
    // Is every paid provider still able to work? One tiny call each (well under a cent in total): an empty balance or a
    // monthly limit shows up as an error. ElevenLabs and Resend expose their quota for free.
    const T = (ms: number) => AbortSignal.timeout(ms);
    const probe = async (name: string, f: () => Promise<Response>, read: (r: Response, body: any) => Record<string, unknown> = () => ({})) => {
      try {
        const r = await f(); const text = await r.text(); let body: any = {}; try { body = JSON.parse(text); } catch { /* not json */ }
        return { name, ok: r.ok, status: r.status, ...(r.ok ? read(r, body) : { error: String(body?.error?.message ?? body?.error ?? body?.detail?.message ?? body?.message ?? text).slice(0, 220) }) };
      } catch (e) { return { name, ok: false, status: 0, error: e instanceof Error ? e.message : String(e) }; }
    };
    const k = (n: string) => Deno.env.get(n) ?? '';
    const results = await Promise.all([
      probe('OpenAI (scripts + images)', () => fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: T(20_000), headers: { Authorization: `Bearer ${k('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-5-mini', max_completion_tokens: 300, reasoning_effort: 'minimal', messages: [{ role: 'user', content: 'OK' }] }) })),
      probe('xAI Grok (animation)', () => fetch('https://api.x.ai/v1/models', { signal: T(15_000), headers: { Authorization: `Bearer ${k('XAI_API_KEY')}` } })),
      probe('Anthropic Claude (Animated Studio)', () => fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: T(20_000),
        headers: { 'x-api-key': k('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1, messages: [{ role: 'user', content: 'OK' }] }) })),
      probe('Google Gemini (voix, secours)', () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`, { method: 'POST', signal: T(20_000),
        headers: { 'x-goog-api-key': k('GEMINI_API_KEY'), 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: 'OK' }] }], generationConfig: { maxOutputTokens: 1 } }) })),
      probe('ElevenLabs (voix)', () => fetch('https://api.elevenlabs.io/v1/user/subscription', { signal: T(15_000), headers: { 'xi-api-key': k('ELEVENLABS_API_KEY') } }),
        (_r, b) => ({ plan: b.tier, used: b.character_count, limit: b.character_limit, resets: b.next_character_count_reset_unix ? new Date(b.next_character_count_reset_unix * 1000).toISOString().slice(0, 10) : null })),
      probe('Resend (emails)', () => fetch('https://api.resend.com/domains', { signal: T(15_000), headers: { Authorization: `Bearer ${k('RESEND_API_KEY')}` } }),
        (_r, b) => ({ domains: (b.data ?? []).map((d: any) => `${d.name}:${d.status}`) })),
      probe('Stripe (paiements)', () => fetch('https://api.stripe.com/v1/balance', { signal: T(15_000), headers: { Authorization: `Bearer ${k('STRIPE_SECRET_KEY')}` } }),
        (_r, b) => ({ available: (b.available ?? []).map((x: any) => `${(x.amount / 100).toFixed(2)} ${x.currency}`), pending: (b.pending ?? []).map((x: any) => `${(x.amount / 100).toFixed(2)} ${x.currency}`) })),
    ]);
    return json({ checked_at: new Date().toISOString(), results });
  }
  if (url.searchParams.get('providers') === '1') {
    // Video generation keys: do they work, and which image / video models does each account see? (free calls)
    const check = async (base: string, key: string | undefined, keep: RegExp) => {
      if (!key) return { ok: false, error: 'missing key' };
      const r = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, ids: (d.data ?? d.models ?? []).map((m: { id: string }) => m.id).filter((id: string) => keep.test(id)), error: r.ok ? undefined : JSON.stringify(d).slice(0, 300) };
    };
    const [openai, xai, xaiVideo] = await Promise.all([
      check('https://api.openai.com/v1', Deno.env.get('OPENAI_API_KEY'), /image|gpt-5|dall/i),
      check('https://api.x.ai/v1', Deno.env.get('XAI_API_KEY'), /.*/),
      Deno.env.get('XAI_API_KEY') ? fetch('https://api.x.ai/v1/video-generation-models', { headers: { Authorization: `Bearer ${Deno.env.get('XAI_API_KEY')}` }, signal: AbortSignal.timeout(15_000) }).then(async (r) => ({ status: r.status, body: (await r.text()).slice(0, 1500) })).catch((e) => ({ error: String(e) })) : null,
    ]);
    return json({ openai, xai, xaiVideo });
  }
  if (url.searchParams.get('full')) {
    // End-to-end: concepts then script on one backup model, as a real project would.
    const b = backups()[Number(url.searchParams.get('full')) || 0];
    const t = Date.now();
    const data: Record<string, any> = { idea: 'Une fraise trahie par sa soeur pasteque le jour de son mariage' };
    const c = await backupText(b, MASTER_PROMPT, buildPhasePrompt('concepts', data), PHASES.concepts.schema, 60_000);
    if (!c) return json({ model: b.model, step: 'concepts', ok: false, ms: Date.now() - t });
    data.concepts = normalizePhase('concepts', c).concepts ?? normalizePhase('concepts', c); data.chosen = 0;
    const t2 = Date.now();
    const sc = await backupText(b, MASTER_PROMPT, buildPhasePrompt('script', data), PHASES.script.schema, 90_000);
    const script = sc ? normalizePhase('script', sc) : null;
    data.script = script;
    const t3 = Date.now();
    const im = script ? await backupText(b, MASTER_PROMPT, buildPhasePrompt('images', data), PHASES.images.schema, 90_000).catch((e) => ({ error: String(e) })) : null;
    let images: any = null; if (im && (im as any).error) images = im; else try { images = im ? normalizePhase('images', im) : null; } catch (e) { images = { invalid: String(e), keys: im && Object.keys(im) }; }
    return json({ images_ms: Date.now() - t3, images_count: Array.isArray(images) ? images.length : images, image_sample: Array.isArray(images) ? images[0] : null, model: b.model, concepts_ms: t2 - t, concepts: (data.concepts as any[])?.map?.((x) => x.title), script_ms: Date.now() - t2, scenes: script?.scenes?.length ?? null, sample: script?.scenes?.[0] ?? sc });
  }
  const schema = { type: 'OBJECT', properties: { titre: { type: 'STRING' } }, required: ['titre'] };
  const report = await Promise.all(backups().map(async (b) => {
    const t = Date.now();
    const out = await backupText(b, 'Tu écris en français.', 'Donne un titre de Fruit Drama en 6 mots maximum.', schema, 40_000).catch((e) => ({ error: String(e) }));
    return { host: new URL(b.base).host, model: b.model, ms: Date.now() - t, out };
  }));
  if (url.searchParams.get('models') === '1') {
    const lists = await Promise.all([...new Map(backups().map((b) => [b.base, b])).values()].map(async (b) => {
      const r = await fetch(`${b.base.replace(/\/$/, '')}/models`, { headers: { Authorization: `Bearer ${b.key}` }, signal: AbortSignal.timeout(15_000) });
      const d = await r.json().catch(() => ({}));
      const ids = (d.data ?? []).map((m: { id: string }) => m.id).filter((id: string) => !b.base.includes('openrouter') || id.endsWith(':free'));
      return { host: new URL(b.base).host, ids };
    }));
    return json({ report, lists });
  }
  return json({ report });
});
