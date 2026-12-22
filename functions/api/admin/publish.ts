import {
  decodeGitHubBase64Utf8,
  encodeUtf8ToBase64,
  getBranch,
  githubFetch,
  isAuthenticated,
  isConfigured,
  json,
  sanitizeId,
  type CFContext,
} from './_utils';

interface IncomingWork {
  id: string;
  title: string;
  year?: number | null;
  availability?: string;
  medium: string;
  dimensions: string;
  size?: { w: number; h: number };
  description?: string;
  room: string;
  order: number;
  image: string; // e.g. "/data/images/mon-tableau.jpg"
}

interface UpsertPayload {
  id: string;
  work: IncomingWork;
  imageBase64?: string; // raw base64 (no data: prefix)
  imageFilename?: string; // e.g. "mon-tableau.jpg"
}

interface RoomPayload {
  id: string;
  name: string;
  order: number;
}

interface PublishBody {
  message?: string;
  upserts?: UpsertPayload[];
  deletes?: string[];
  rooms?: RoomPayload[];
}

interface TreeEntry {
  path: string;
  mode: '100644';
  type: 'blob';
  sha: string | null;
}

const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB per optimized photo

async function createBlob(env: CFContext['env'], contentBase64: string): Promise<string> {
  const res = await githubFetch(env, '/git/blobs', {
    method: 'POST',
    body: JSON.stringify({ content: contentBase64, encoding: 'base64' }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Erreur GitHub (blob) : ${res.status} ${txt.slice(0, 180)}`);
  }
  const data = (await res.json()) as { sha: string };
  return data.sha;
}

function buildWorkJson(w: IncomingWork): string {
  const doc: Record<string, unknown> = {
    title: w.title.trim(),
    year:
      typeof w.year === 'number' && Number.isFinite(w.year) && w.year > 0
        ? Math.round(w.year)
        : "TODO: année à fournir — année de réalisation de l'œuvre",
    availability:
      typeof w.availability === 'string' && w.availability.trim() !== ''
        ? w.availability.trim()
        : "TODO: disponibilité à fournir — « Œuvre disponible » ou « Collection particulière », si l'artiste le souhaite",
    medium: w.medium.trim(),
    dimensions: w.dimensions.trim(),
  };
  if (w.size && Number(w.size.w) > 0 && Number(w.size.h) > 0) {
    doc.size = {
      w: Math.round(Number(w.size.w) * 10) / 10,
      h: Math.round(Number(w.size.h) * 10) / 10,
    };
  }
  doc.description = (w.description ?? '').trim();
  doc.room = sanitizeId(w.room) || 'marines';
  doc.order = Number.isFinite(w.order) ? Math.round(w.order) : 1;
  doc.image = w.image.startsWith('/') ? w.image : `/data/images/${w.image.replace(/^.*\//, '')}`;
  return JSON.stringify(doc, null, 2) + '\n';
}

export async function onRequestPost({ request, env }: CFContext): Promise<Response> {
  if (!isConfigured(env)) {
    return json(
      { error: 'La publication automatique n’est pas encore configurée sur cet hébergement.' },
      { status: 503 },
    );
  }
  if (!(await isAuthenticated(request, env))) {
    return json({ error: 'Votre session a expiré. Merci de vous reconnecter.' }, { status: 401 });
  }

  let body: PublishBody;
  try {
    body = (await request.json()) as PublishBody;
  } catch {
    return json({ error: 'Données invalides.' }, { status: 400 });
  }

  const upserts = Array.isArray(body.upserts) ? body.upserts : [];
  const deletes = Array.isArray(body.deletes) ? body.deletes.map(sanitizeId).filter(Boolean) : [];
  const rooms = Array.isArray(body.rooms) ? body.rooms : [];

  if (upserts.length === 0 && deletes.length === 0 && rooms.length === 0) {
    return json({ ok: true, unchanged: true });
  }

  const branch = getBranch(env);

  try {
    // 1) Resolve current branch head commit & base tree
    const refRes = await githubFetch(env, `/git/ref/heads/${encodeURIComponent(branch)}`);
    if (!refRes.ok) {
      throw new Error(`Branche GitHub introuvable (${branch}).`);
    }
    const refData = (await refRes.json()) as { object: { sha: string } };
    const headSha = refData.object.sha;

    const commitRes = await githubFetch(env, `/git/commits/${headSha}`);
    if (!commitRes.ok) {
      throw new Error('Impossible de lire le dernier état du site sur GitHub.');
    }
    const commitData = (await commitRes.json()) as { tree: { sha: string } };
    const baseTreeSha = commitData.tree.sha;

    const treeEntries: TreeEntry[] = [];

    // 2) Upsert works & optional photos
    for (const item of upserts) {
      const id = sanitizeId(item.id || item.work.title);
      if (!id) continue;

      let imagePath = item.work.image;
      if (item.imageBase64) {
        const cleanB64 = item.imageBase64.replace(/^data:image\/[a-z+]+;base64,/, '').trim();
        const approxBytes = Math.floor((cleanB64.length * 3) / 4);
        if (approxBytes > MAX_IMAGE_BYTES) {
          throw new Error(`La photo de « ${item.work.title} » est trop lourde (max 6 Mo).`);
        }
        const safeName = `${id}.jpg`;
        const blobSha = await createBlob(env, cleanB64);
        treeEntries.push({
          path: `references/${safeName}`,
          mode: '100644',
          type: 'blob',
          sha: blobSha,
        });
        imagePath = `/data/images/${safeName}`;
      }

      const workJson = buildWorkJson({ ...item.work, id, image: imagePath });
      const workBlobSha = await createBlob(env, encodeUtf8ToBase64(workJson));
      treeEntries.push({
        path: `data/works/${id}.json`,
        mode: '100644',
        type: 'blob',
        sha: workBlobSha,
      });
    }

    // 3) Upsert rooms if edited/added
    for (const room of rooms) {
      const rid = sanitizeId(room.id || room.name);
      if (!rid || !room.name.trim()) continue;
      const roomJson = JSON.stringify({ name: room.name.trim(), order: Math.round(room.order) }, null, 2) + '\n';
      const roomBlobSha = await createBlob(env, encodeUtf8ToBase64(roomJson));
      treeEntries.push({
        path: `data/rooms/${rid}.json`,
        mode: '100644',
        type: 'blob',
        sha: roomBlobSha,
      });
    }

    // 4) Delete works (and remove their reference photo when present)
    for (const delId of deletes) {
      if (upserts.some((u) => sanitizeId(u.id || u.work.title) === delId)) continue;
      const fileRes = await githubFetch(env, `/contents/data/works/${delId}.json?ref=${encodeURIComponent(branch)}`);
      if (fileRes.ok) {
        try {
          const fData = (await fileRes.json()) as { content: string };
          const parsed = JSON.parse(decodeGitHubBase64Utf8(fData.content)) as { image?: string };
          const refBase = parsed.image ? parsed.image.split('/').pop() : '';
          if (refBase) {
            const refCheck = await githubFetch(env, `/contents/references/${refBase}?ref=${encodeURIComponent(branch)}`);
            if (refCheck.ok) {
              treeEntries.push({
                path: `references/${refBase}`,
                mode: '100644',
                type: 'blob',
                sha: null,
              });
            }
          }
        } catch {
          // still delete JSON even if image lookup fails
        }
        treeEntries.push({
          path: `data/works/${delId}.json`,
          mode: '100644',
          type: 'blob',
          sha: null,
        });
      }
    }

    if (treeEntries.length === 0) {
      return json({ ok: true, unchanged: true });
    }

    // 5) Create new tree + commit + move branch ref atomically
    const newTreeRes = await githubFetch(env, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
    });
    if (!newTreeRes.ok) {
      const txt = await newTreeRes.text();
      throw new Error(`Erreur GitHub (tree) : ${newTreeRes.status} ${txt.slice(0, 180)}`);
    }
    const newTreeData = (await newTreeRes.json()) as { sha: string };

    const commitMsg = (body.message?.trim() || 'admin: mise à jour du catalogue').slice(0, 140);
    const newCommitRes = await githubFetch(env, '/git/commits', {
      method: 'POST',
      body: JSON.stringify({
        message: commitMsg,
        tree: newTreeData.sha,
        parents: [headSha],
      }),
    });
    if (!newCommitRes.ok) {
      const txt = await newCommitRes.text();
      throw new Error(`Erreur GitHub (commit) : ${newCommitRes.status} ${txt.slice(0, 180)}`);
    }
    const newCommitData = (await newCommitRes.json()) as { sha: string };

    const updateRefRes = await githubFetch(env, `/git/refs/heads/${encodeURIComponent(branch)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: newCommitData.sha, force: false }),
    });
    if (!updateRefRes.ok) {
      const txt = await updateRefRes.text();
      throw new Error(`Erreur GitHub (ref) : ${updateRefRes.status} ${txt.slice(0, 180)}`);
    }

    return json({
      ok: true,
      commitSha: newCommitData.sha,
      branch,
    });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Erreur lors de la mise en ligne.' },
      { status: 500 },
    );
  }
}
