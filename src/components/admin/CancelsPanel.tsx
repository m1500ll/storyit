import { useState } from 'react';
import { Card } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { CancelAnswer } from '@/services/adminStats';

const REASON: Record<string, string> = {
  too_expensive: 'C’est trop cher', not_using: 'Je ne l’utilise pas assez', no_views: 'Pas assez de vues',
  quality: 'Les vidéos ne plaisent pas', bug: 'Problème technique', other: 'Autre raison',
};
const OUTCOME: Record<string, { label: string; cls: string }> = {
  cancel: { label: 'A résilié', cls: 'bg-coral-500/10 text-coral-300' },
  downgrade: { label: 'Passé à Starter', cls: 'bg-emerald-500/15 text-emerald-300' },
  stayed: { label: 'Est resté', cls: 'bg-emerald-500/15 text-emerald-300' },
};
const day = (v: number | null) => (v ? new Date(v).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '—');

/** "Pourquoi ils résilient": the survey shown before cancelling, one line per person. */
export function CancelsPanel({ list }: { list: CancelAnswer[] }) {
  const [showAll, setShowAll] = useState(false);
  const counts = new Map<string, number>();
  for (const c of list) for (const r of c.reasons) counts.set(r, (counts.get(r) ?? 0) + 1);
  const max = Math.max(1, ...counts.values());
  const kept = list.filter((c) => c.outcome !== 'cancel').length;
  const rows = showAll ? list : list.slice(0, 8);

  return (
    <Card>
      <h2 className="text-base font-semibold text-zinc-100">Pourquoi ils résilient</h2>
      <p className="mt-0.5 text-xs text-zinc-400">
        Le questionnaire avant la résiliation · {list.length} personne{list.length > 1 ? 's' : ''}{kept ? ` · ${kept} retenue${kept > 1 ? 's' : ''} (restée ou passée à Starter)` : ''}
      </p>
      {list.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">Personne n’a encore résilié.</p>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => (
              <li key={r} className="grid grid-cols-[minmax(0,10rem)_1fr_2rem] items-center gap-3 text-sm">
                <span className="truncate text-zinc-300">{REASON[r] ?? r}</span>
                <span className="h-2 overflow-hidden rounded-full bg-line/[0.06]"><span className="block h-full rounded-full bg-violet-400" style={{ width: `${(n / max) * 100}%` }} /></span>
                <span className="text-right tabular-nums text-zinc-100">{n}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] text-zinc-500">
                <tr><th className="py-2 pr-3 font-medium">Date</th><th className="py-2 pr-3 font-medium">Client</th><th className="py-2 pr-3 font-medium">Raison</th><th className="py-2 pr-3 font-medium">Choix</th><th className="py-2 pr-3 font-medium">Vidéos</th><th className="py-2 font-medium">Commentaire</th></tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={`${c.email}-${c.at}`} className="border-t border-line/[0.06] align-top">
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-zinc-400">{day(c.at)}</td>
                    <td className="max-w-[14rem] py-2 pr-3">
                      <span className="block truncate text-zinc-100">{c.email || '—'}</span>
                      <span className="text-[11px] text-zinc-500">{c.plan}{c.signedUpAt && day(c.signedUpAt) === day(c.at) ? ' · inscrit le jour même' : c.signedUpAt ? ` · inscrit le ${day(c.signedUpAt)}` : ''}{c.tries > 1 ? ` · ${c.tries} essais pour résilier` : ''}</span>
                    </td>
                    <td className="py-2 pr-3 text-zinc-300">{c.reasons.map((r) => REASON[r] ?? r).join(', ')}</td>
                    <td className="py-2 pr-3"><span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', OUTCOME[c.outcome]?.cls ?? 'bg-line/[0.06] text-zinc-400')}>{OUTCOME[c.outcome]?.label ?? c.outcome}</span></td>
                    <td className="py-2 pr-3 tabular-nums text-zinc-300">{c.videos}</td>
                    <td className="py-2 text-zinc-400 [overflow-wrap:anywhere]">{c.details ? `« ${c.details} »` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {list.length > 8 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="touch-hit mt-3 text-xs text-violet-300 hover:text-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50">
              {showAll ? 'Voir moins' : `Voir les ${list.length} réponses`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
