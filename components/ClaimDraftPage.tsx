import React, { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import type { AuthUser } from '../types';
import { supabase } from '../lib/supabase';

interface OutletCtx {
  user: AuthUser | null;
  onOpenAuth: () => void;
}

interface DraftResponse {
  modelo?: string;
  estado?: string;
  visibility?: string;
  borrador?: Record<string, unknown>;
  claim_link?: string;
  nota?: string;
  error?: string;
  reclamado?: boolean;
}

export const ClaimDraftPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { user, onOpenAuth } = useOutletContext<OutletCtx>();
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ ruta?: string; nota?: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/v1/onboarding/borrador/${encodeURIComponent(token)}`, { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const raw = await response.text();
        let body: DraftResponse = {};
        try {
          body = JSON.parse(raw) as DraftResponse;
        } catch {
          throw new Error('No se pudo leer el borrador. Inténtalo de nuevo más tarde.');
        }
        if (!response.ok) throw new Error(body.error || 'No se pudo leer el borrador.');
        setDraft(body);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'No se pudo leer el borrador.'));
  }, [token]);

  const claim = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const access = data.session?.access_token;
      if (!access) {
        onOpenAuth();
        return;
      }
      const response = await fetch('/api/v1/onboarding/reclamar', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ token }),
      });
      const raw = await response.text();
      let body: { error?: string; ruta?: string; nota?: string } = {};
      try {
        body = JSON.parse(raw) as { error?: string; ruta?: string; nota?: string };
      } catch {
        throw new Error('No se pudo reclamar el alta. Inténtalo de nuevo más tarde.');
      }
      if (!response.ok) throw new Error(body.error || 'No se pudo reclamar el alta.');
      setDone({ ruta: body.ruta, nota: body.nota });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo reclamar el alta.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5 py-6">
      <p className="text-xs font-bold uppercase tracking-wide text-terreta-accent">Claim Link</p>
      <h1 className="font-serif text-3xl font-bold text-terreta-dark">Reclamar un alta</h1>
      <p className="text-sm leading-relaxed text-terreta-dark/75">
        Un agente puede preparar el borrador. Solo una persona inicia sesión y confirma el alta. Terreta Hub no reclama
        perfiles ni empresas de forma automática.
      </p>

      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}

      {draft ? (
        <div className="space-y-3 rounded-2xl border border-terreta-border bg-terreta-card p-5">
          <p className="text-sm text-terreta-dark/70">
            Modelo: <strong>{draft.modelo}</strong> · Estado: <strong>{draft.estado}</strong> · Visibilidad:{' '}
            <strong>{draft.visibility}</strong>
          </p>
          <pre className="overflow-x-auto rounded-xl bg-terreta-sidebar p-3 text-xs text-terreta-dark">
            {JSON.stringify(draft.borrador || {}, null, 2)}
          </pre>
          <p className="text-sm text-terreta-dark/70">{draft.nota}</p>
        </div>
      ) : null}

      {done ? (
        <div className="space-y-3 rounded-2xl border border-terreta-border bg-terreta-card p-5">
          <p className="text-sm text-terreta-dark/80">{done.nota}</p>
          {done.ruta ? (
            <Link to={done.ruta} className="inline-flex rounded-full bg-terreta-accent px-4 py-2 text-sm font-bold text-white">
              Ver la ficha
            </Link>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={claim}
          disabled={busy || Boolean(draft?.reclamado)}
          className="rounded-full bg-terreta-accent px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
        >
          {user ? (busy ? 'Reclamando…' : 'Reclamar y completar') : 'Entrar para reclamar'}
        </button>
      )}

      <p className="text-xs text-terreta-dark/55">
        Perfil de usuario: <Link to="/miembros">/p/tu-usuario</Link>. Entidad del directorio:{' '}
        <Link to="/directorio">/directorio/:id</Link>.
      </p>
    </section>
  );
};
