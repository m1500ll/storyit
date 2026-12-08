import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useProfile } from '@/hooks/useStore';

/** Pages kept for the owner only (e.g. AI clipping since Dec 2026, Storyit focuses on AI fruit videos):
 *  any other account is sent to the Creative Studio. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { data: profile, loading } = useProfile();
  if (loading && !profile) return null;
  if ((profile as { is_admin?: boolean } | null)?.is_admin) return <>{children}</>;
  return <Navigate to="/app/prompts" replace />;
}
