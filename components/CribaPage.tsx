import React, { useEffect, useMemo, useState } from 'react';
import { bandaFromScore, SLOPORNOT_BANDS } from '../contracts/slopornot';
import { useLikes } from '../hooks/useLikes';
import {
  CRIBA_DAILY_LIMIT,
  excerptOf,
  remainingToday,
  scoreFromGesture,
  temaOf,
  votesTodayCount,
  type CribaSource,
} from '../lib/criba';
import { parseSlopOrNotExport, type SlopJsonItem } from '../lib/slopJson';
import { supabase } from '../lib/supabase';
import type { AuthUser } from '../types';

interface CribaPageProps {
  user: AuthUser | null;
  onOpenAuth: () => void;
}

interface CribaCard {
  key: string;
  source: CribaSource;
  targetId: string | null;
  url: string | null;
  authorKey: string;
  authorLabel: string;
  excerpt: string;
  tema: string;
  likes: number;
  route: string | null;
}

interface OwnProject {
  id: string;
  name: string;
}

const missingTable = (message?: string) =>
  Boolean(message && /does not exist|schema cache|could not find|criba_/i.test(message));

const AgoraActions: React.FC<{
  postId: string;
  userId: string;
  likes: number;
  onReply: (text: string) => Promise<void>;
}> = ({ postId, userId, likes, onReply }) => {
  const { likeType, likesCount, isLiking, handleLike } = useLikes({
    entityType: 'post',
    entityId: postId,
    likesCount: likes,
    userId,
  });
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  return (
    <div className="space-y-3 rounded-shell border border-terreta-border bg-terreta-card p-3">
      <p className="text-m-sm text-terreta-secondary">En el Ágora lo tocás vos. Nada se publica solo.</p>
      <button
        type="button"
        onClick={() => handleLike()}
        disabled={isLiking}
        className={`min-h-11 w-full rounded-shell border px-3 text-m-sm ${
          likeType === 'like' ? 'border-terreta-accent text-terreta-accent' : 'border-terreta-border text-terreta-dark'
        }`}
      >
        Me gusta · {likesCount}
      </button>
      <label className="block text-m-sm text-terreta-secondary">
        Responder en el Ágora
        <textarea
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          rows={3}
          className="mt-1 w-full rounded-shell border border-terreta-border bg-terreta-bg px-3 py-2 text-m-base text-terreta-dark"
        />
      </label>
      <button
        type="button"
        disabled={sending || !reply.trim()}
        onClick={async () => {
          setSending(true);
          await onReply(reply.trim());
          setReply('');
          setSending(false);
        }}
        className="min-h-11 w-full rounded-shell bg-terreta-accent px-3 text-m-sm text-white disabled:opacity-50"
      >
        Publicar respuesta
      </button>
    </div>
  );
};

export const CribaPage: React.FC<CribaPageProps> = ({ user, onOpenAuth }) => {
  const [cards, setCards] = useState<CribaCard[]>([]);
  const [index, setIndex] = useState(0);
  const [usedToday, setUsedToday] = useState(0);
  const [optIn, setOptIn] = useState(false);
  const [projects, setProjects] = useState<OwnProject[]>([]);
  const [projectId, setProjectId] = useState('');
  const [comment, setComment] = useState('');
  const [scorePick, setScorePick] = useState(false);
  const [linkDraft, setLinkDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const current = cards[index] || null;
  const left = remainingToday(usedToday);

  const load = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [{ data: voteRows, error: voteError }, { data: prefRow }, { data: muteRows }, { data: posts }, { data: ownProjects }] =
        await Promise.all([
          supabase.from('criba_votes').select('item_key, created_at').eq('user_id', user.id),
          supabase.from('criba_prefs').select('sumar_a_corrientes').eq('user_id', user.id).maybeSingle(),
          supabase.from('criba_mutes').select('source, author_key').eq('user_id', user.id),
          supabase
            .from('agora_posts')
            .select('id, author_id, content, tags, likes_count, created_at')
            .order('created_at', { ascending: false })
            .limit(80),
          supabase.from('projects').select('id, name').eq('author_id', user.id).limit(40),
        ]);

      if (voteError && missingTable(voteError.message)) {
        setError('Falta aplicar la migración de la criba. Mientras tanto no se guardan votos.');
      }

      const voted = new Set((voteRows || []).map((row: { item_key: string }) => row.item_key));
      setUsedToday(votesTodayCount((voteRows || []) as Array<{ created_at?: string }>));
      setOptIn(Boolean(prefRow?.sumar_a_corrientes));
      setProjects((ownProjects || []) as OwnProject[]);

      const muted = new Set(
        (muteRows || []).map((row: { source: string; author_key: string }) => `${row.source}:${row.author_key}`)
      );

      const authorIds = [...new Set((posts || []).map((post: { author_id: string }) => post.author_id))];
      const { data: profiles } = authorIds.length
        ? await supabase.from('profiles').select('id, name, username').in('id', authorIds)
        : { data: [] };
      const names = new Map((profiles || []).map((row: { id: string; name: string }) => [row.id, row.name]));

      const agoraCards: CribaCard[] = (posts || [])
        .map((post: { id: string; author_id: string; content: string; tags?: string[]; likes_count?: number }) => ({
          key: `agora:${post.id}`,
          source: 'agora' as const,
          targetId: post.id,
          url: null,
          authorKey: post.author_id,
          authorLabel: names.get(post.author_id) || 'Miembro',
          excerpt: excerptOf(post.content || ''),
          tema: temaOf(post.tags, 'comunidad'),
          likes: post.likes_count || 0,
          route: `/agora/post/${post.id}`,
        }))
        .filter((card) => !voted.has(card.key) && !muted.has(`agora:${card.authorKey}`));

      setCards((prev) => [...prev.filter((card) => card.source !== 'agora'), ...agoraCards]);
      setIndex(0);
    } catch {
      setError('No pude cargar la criba. Probá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const saveVote = async (score: number) => {
    if (!user || !current) return;
    if (left <= 0) {
      setNotice(`Llegaste a ${CRIBA_DAILY_LIMIT} publicaciones por hoy.`);
      return;
    }
    const banda = bandaFromScore(score);
    if (!banda) return;
    const payload = {
      user_id: user.id,
      source: current.source,
      item_key: current.key,
      target_id: current.source === 'agora' ? current.targetId : null,
      url: current.source === 'agora' ? null : current.url,
      author_label: current.source === 'agora' ? null : current.authorLabel.slice(0, 80),
      excerpt: current.source === 'agora' ? null : excerptOf(current.excerpt),
      tema: current.tema,
      score,
      banda,
      comentario: comment.trim() || null,
      project_id: projectId || null,
    };
    const { error: saveError } = await supabase.from('criba_votes').upsert(payload, { onConflict: 'user_id,item_key' });
    if (saveError) {
      setError(missingTable(saveError.message) ? 'Falta aplicar la migración de la criba.' : 'No pude guardar el voto.');
      return;
    }
    setUsedToday((value) => value + 1);
    setNotice('Voto guardado.');
    setCards((rows) => rows.filter((card) => card.key !== current.key));
    setComment('');
    setProjectId('');
    setScorePick(false);
    setIndex(0);
  };

  const toggleOptIn = async () => {
    if (!user) return;
    const next = !optIn;
    const { error: prefError } = await supabase.from('criba_prefs').upsert({
      user_id: user.id,
      sumar_a_corrientes: next,
      updated_at: new Date().toISOString(),
    });
    if (prefError) {
      setError('No pude guardar el interruptor.');
      return;
    }
    setOptIn(next);
  };

  const muteAuthor = async () => {
    if (!user || !current) return;
    const { error: muteError } = await supabase.from('criba_mutes').upsert({
      user_id: user.id,
      source: current.source,
      author_key: current.authorKey,
    });
    if (muteError) {
      setError('No pude silenciar a ese autor.');
      return;
    }
    setCards((rows) => rows.filter((card) => !(card.source === current.source && card.authorKey === current.authorKey)));
    setIndex(0);
    setNotice('Ese autor queda en silencio solo en tu criba.');
  };

  const addLink = () => {
    const url = linkDraft.trim();
    if (!/^https?:\/\//i.test(url)) {
      setNotice('Pegá un enlace que empiece por http.');
      return;
    }
    let host = 'enlace';
    try {
      host = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      setNotice('Ese enlace no se entiende.');
      return;
    }
    const card: CribaCard = {
      key: `enlace:${url}`,
      source: 'enlace',
      targetId: null,
      url,
      authorKey: host,
      authorLabel: host,
      excerpt: excerptOf(url),
      tema: 'enlace',
      likes: 0,
      route: url,
    };
    setCards((rows) => [card, ...rows.filter((row) => row.key !== card.key)]);
    setIndex(0);
    setLinkDraft('');
    setNotice('Enlace sumado a tu criba.');
  };

  const importJson = async (file: File | null) => {
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = parseSlopOrNotExport(raw);
      if (parsed.error) {
        setNotice(parsed.error);
        return;
      }
      const imported: CribaCard[] = parsed.items.map((item: SlopJsonItem) => ({
        key: `slopornot:${item.id}`,
        source: 'slopornot',
        targetId: null,
        url: item.url,
        authorKey: item.autor,
        authorLabel: item.autor.slice(0, 80),
        excerpt: excerptOf(item.texto),
        tema: temaOf(item.tags, 'slopornot'),
        likes: 0,
        route: item.url,
      }));
      setCards((rows) => [...imported, ...rows.filter((row) => !imported.some((item) => item.key === row.key))]);
      setIndex(0);
      setNotice(`${imported.length} publicaciones de Slop or Not listas para cribar.`);
    } catch {
      setNotice('Ese JSON no se puede leer.');
    }
  };

  const replyAgora = async (text: string) => {
    if (!user || !current?.targetId) return;
    const { error: replyError } = await supabase.from('agora_comments').insert({
      post_id: current.targetId,
      author_id: user.id,
      content: text,
    });
    if (replyError) setError('No pude publicar la respuesta.');
    else setNotice('Respuesta publicada en el Ágora.');
  };

  const bandLabel = useMemo(() => {
    if (!current) return '';
    return current.source === 'agora' ? 'Ágora' : current.source === 'enlace' ? 'Enlace' : 'Slop or Not';
  }, [current]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-8">
        <h1 className="font-display text-m-xl text-terreta-dark">Criba</h1>
        <p className="mt-2 text-m-base text-terreta-secondary">Entrá con tu sesión para cribar lo que te llega.</p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 min-h-11 w-full rounded-shell bg-terreta-accent px-4 text-white"
        >
          Iniciar sesión
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-4 pb-24">
      <header className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-m-xl text-terreta-dark">Criba</h1>
            <p className="text-m-sm text-terreta-secondary">Una publicación por vez. Hasta {CRIBA_DAILY_LIMIT} por día.</p>
          </div>
          <p className="text-m-sm text-terreta-secondary">
            {usedToday}/{CRIBA_DAILY_LIMIT}
          </p>
        </div>
        <label className="flex min-h-11 items-center justify-between gap-3 rounded-shell border border-terreta-border bg-terreta-card px-3">
          <span className="text-m-sm text-terreta-dark">Sumar mis votos a las corrientes</span>
          <input type="checkbox" checked={optIn} onChange={toggleOptIn} />
        </label>
      </header>

      {error ? <p className="rounded-shell border border-terreta-border bg-terreta-card p-3 text-m-sm text-terreta-dark">{error}</p> : null}
      {notice ? <p className="text-m-sm text-terreta-secondary">{notice}</p> : null}

      {loading ? (
        <p className="text-m-sm text-terreta-secondary">Cargando…</p>
      ) : current && left > 0 ? (
        <article className="space-y-4 rounded-shell border border-terreta-border bg-terreta-card p-4 shadow-shell">
          <p className="text-m-sm text-terreta-secondary">
            {bandLabel} · {current.tema}
          </p>
          <h2 className="font-display text-m-lg text-terreta-dark">{current.authorLabel}</h2>
          <p className="text-m-base text-terreta-dark">{current.excerpt}</p>
          {current.route ? (
            <a href={current.route} className="text-m-sm text-terreta-accent" target={current.source === 'agora' ? undefined : '_blank'} rel="noreferrer">
              Abrir
            </a>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => saveVote(scoreFromGesture('slop') || 2)} className="min-h-12 rounded-shell border border-terreta-border text-m-base">
              Slop
            </button>
            <button type="button" onClick={() => saveVote(scoreFromGesture('not') || 8)} className="min-h-12 rounded-shell bg-terreta-accent text-m-base text-white">
              Not
            </button>
          </div>
          <button type="button" onClick={() => setScorePick((value) => !value)} className="min-h-11 w-full rounded-shell border border-terreta-border text-m-sm">
            Nota del 1 al 12
          </button>
          {scorePick ? (
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((score) => (
                <button
                  key={score}
                  type="button"
                  onClick={() => saveVote(score)}
                  className="min-h-11 rounded-shell border border-terreta-border text-m-sm"
                  title={SLOPORNOT_BANDS.find((band) => score >= band.min && score <= band.max)?.etiqueta}
                >
                  {score}
                </button>
              ))}
            </div>
          ) : null}

          <label className="block text-m-sm text-terreta-secondary">
            Vincular a un proyecto propio
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-shell border border-terreta-border bg-terreta-bg px-3 text-terreta-dark"
            >
              <option value="">Sin vincular</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-m-sm text-terreta-secondary">
            Comentario privado
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              className="mt-1 w-full rounded-shell border border-terreta-border bg-terreta-bg px-3 py-2 text-m-base text-terreta-dark"
            />
          </label>

          {current.source === 'agora' && current.targetId ? (
            <AgoraActions postId={current.targetId} userId={user.id} likes={current.likes} onReply={replyAgora} />
          ) : null}

          <button type="button" onClick={muteAuthor} className="min-h-11 w-full text-m-sm text-terreta-secondary">
            Silenciar a este autor
          </button>
        </article>
      ) : (
        <p className="rounded-shell border border-terreta-border bg-terreta-card p-4 text-m-base text-terreta-dark">
          {left <= 0 ? `Llegaste a ${CRIBA_DAILY_LIMIT} por hoy.` : 'No queda nada por cribar ahora.'}
        </p>
      )}

      <section className="space-y-3 rounded-shell border border-terreta-border bg-terreta-card p-4">
        <h2 className="font-display text-m-lg text-terreta-dark">Sumar a tu criba</h2>
        <label className="block text-m-sm text-terreta-secondary">
          Pegá un enlace
          <input
            value={linkDraft}
            onChange={(event) => setLinkDraft(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-shell border border-terreta-border bg-terreta-bg px-3 text-terreta-dark"
            placeholder="https://"
          />
        </label>
        <button type="button" onClick={addLink} className="min-h-11 w-full rounded-shell border border-terreta-border text-m-sm">
          Añadir enlace
        </button>
        <label className="block text-m-sm text-terreta-secondary">
          JSON de Slop or Not
          <input
            type="file"
            accept="application/json,.json"
            className="mt-1 block w-full text-m-sm"
            onChange={(event) => importJson(event.target.files?.[0] || null)}
          />
        </label>
      </section>
    </div>
  );
};
