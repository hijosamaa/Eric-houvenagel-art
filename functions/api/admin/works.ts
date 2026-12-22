import {
  decodeGitHubBase64Utf8,
  getBranch,
  githubFetch,
  isAuthenticated,
  isConfigured,
  json,
  type CFContext,
} from './_utils';

interface GitHubDirItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
}

interface GitHubFileResponse {
  content: string;
  encoding: string;
}

async function readJsonFromRepo<T>(env: CFContext['env'], path: string, branch: string): Promise<T | null> {
  const res = await githubFetch(env, `/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}?ref=${encodeURIComponent(branch)}`);
  if (!res.ok) return null;
  const body = (await res.json()) as GitHubFileResponse;
  return JSON.parse(decodeGitHubBase64Utf8(body.content)) as T;
}

async function listJsonFiles(env: CFContext['env'], dir: string, branch: string): Promise<GitHubDirItem[]> {
  const res = await githubFetch(env, `/contents/${dir}?ref=${encodeURIComponent(branch)}`);
  if (!res.ok) return [];
  const items = (await res.json()) as GitHubDirItem[];
  return Array.isArray(items) ? items.filter((i) => i.type === 'file' && i.name.endsWith('.json')) : [];
}

export async function onRequestGet({ request, env }: CFContext): Promise<Response> {
  if (!isConfigured(env)) {
    return json({ error: 'Non configuré.' }, { status: 503 });
  }
  if (!(await isAuthenticated(request, env))) {
    return json({ error: 'Connexion requise.' }, { status: 401 });
  }

  const branch = getBranch(env);
  try {
    const [roomFiles, workFiles, publicWorks] = await Promise.all([
      listJsonFiles(env, 'data/rooms', branch),
      listJsonFiles(env, 'data/works', branch),
      readJsonFromRepo<{ works?: Array<{ id: string; image?: string; lqip?: string; ratio?: number }> }>(
        env,
        'public/data/works.json',
        branch,
      ),
    ]);

    const rooms = (
      await Promise.all(
        roomFiles.map(async (f) => {
          const r = await readJsonFromRepo<{ name?: string; order?: number }>(env, f.path, branch);
          if (!r) return null;
          return {
            id: f.name.replace(/\.json$/, ''),
            name: r.name ?? f.name,
            order: typeof r.order === 'number' ? r.order : 0,
          };
        }),
      )
    )
      .filter((r): r is { id: string; name: string; order: number } => Boolean(r))
      .sort((a, b) => a.order - b.order);

    const metaById = new Map((publicWorks?.works ?? []).map((w) => [w.id, w]));

    const works = (
      await Promise.all(
        workFiles.map(async (f) => {
          const w = await readJsonFromRepo<Record<string, unknown>>(env, f.path, branch);
          if (!w) return null;
          const id = f.name.replace(/\.json$/, '');
          const pub = metaById.get(id);
          return {
            id,
            title: String(w.title ?? id),
            year: typeof w.year === 'number' ? w.year : 0,
            availability: typeof w.availability === 'string' && !/^TODO\b/i.test(w.availability.trim()) ? w.availability : '',
            medium: String(w.medium ?? ''),
            dimensions: String(w.dimensions ?? ''),
            size:
              w.size && typeof w.size === 'object' && Number((w.size as { w?: number }).w) > 0 && Number((w.size as { h?: number }).h) > 0
                ? { w: Number((w.size as { w: number }).w), h: Number((w.size as { h: number }).h) }
                : undefined,
            description: String(w.description ?? ''),
            room: String(w.room ?? rooms[0]?.id ?? 'marines'),
            order: typeof w.order === 'number' ? w.order : 0,
            image: String(w.image ?? ''),
            previewUrl: pub?.image ? `/${pub.image.replace(/^\//, '')}` : pub?.lqip || '',
            ratio: pub?.ratio ?? 1,
          };
        }),
      )
    ).filter((w): w is NonNullable<typeof w> => Boolean(w));

    const roomOrder = new Map(rooms.map((r, i) => [r.id, i]));
    works.sort(
      (a, b) =>
        (roomOrder.get(a.room) ?? 99) - (roomOrder.get(b.room) ?? 99) ||
        a.order - b.order ||
        a.id.localeCompare(b.id),
    );

    return json({ rooms, works, branch });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Impossible de lire les œuvres sur GitHub.' },
      { status: 500 },
    );
  }
}
