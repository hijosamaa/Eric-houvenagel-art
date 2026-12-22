import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  ImagePlus,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { RoomMeta } from '../types';
import { fetchGalleryData, withBase } from '../lib/data';
import { PhotoEditor } from './PhotoEditor';
import { loadImageFile, loadImageFromUrl, type PreparedPhoto } from './imageProcessing';

interface AdminWork {
  id: string;
  title: string;
  year: number;
  availability: string;
  medium: string;
  dimensions: string;
  size?: { w: number; h: number };
  description: string;
  room: string;
  order: number;
  image: string;
  previewUrl: string;
  ratio: number;
}

interface PendingUpsert {
  id: string;
  work: AdminWork;
  imageBase64?: string;
  isNew?: boolean;
}

interface StatusResponse {
  configured: boolean;
  authenticated: boolean;
  branch?: string;
}

const MEDIUM_PRESETS = [
  'Huile sur toile',
  'Huile sur lin',
  'Huile sur panneau',
  'Acrylique sur toile',
  'Aquarelle sur papier',
];

const AVAILABILITY_OPTIONS = [
  { value: '', label: 'Non précisée' },
  { value: 'Œuvre disponible', label: 'Disponible' },
  { value: 'Collection particulière', label: 'Collection particulière' },
];

const DEMO_STORAGE_KEY = 'eha_admin_demo_works_v1';

function slugifyTitle(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function makeUniqueId(baseTitle: string, existingIds: Set<string>): string {
  const base = slugifyTitle(baseTitle) || 'nouveau-tableau';
  if (!existingIds.has(base)) return base;
  let n = 2;
  while (existingIds.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

function formatDimensions(wStr: string, hStr: string): string {
  const w = Number(wStr.replace(',', '.'));
  const h = Number(hStr.replace(',', '.'));
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return '';
  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : String(v).replace('.', ','));
  return `${fmt(w)} × ${fmt(h)} cm`;
}

function renumberWorksByRoom(list: AdminWork[], rooms: RoomMeta[]): AdminWork[] {
  const roomIndex = new Map(rooms.map((r, i) => [r.id, i]));
  const grouped = new Map<string, AdminWork[]>();
  for (const w of list) {
    const arr = grouped.get(w.room) ?? [];
    arr.push(w);
    grouped.set(w.room, arr);
  }
  const result: AdminWork[] = [];
  for (const [, arr] of grouped) {
    arr.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    arr.forEach((w, idx) => result.push({ ...w, order: idx + 1 }));
  }
  result.sort(
    (a, b) =>
      (roomIndex.get(a.room) ?? 99) - (roomIndex.get(b.room) ?? 99) ||
      a.order - b.order ||
      a.id.localeCompare(b.id),
  );
  return result;
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [branch, setBranch] = useState<string | undefined>(undefined);
  const [demoMode, setDemoMode] = useState(false);

  // Login form state
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Data & filters
  const [rooms, setRooms] = useState<RoomMeta[]>([]);
  const [works, setWorks] = useState<AdminWork[]>([]);
  const [filterRoom, setFilterRoom] = useState<string>('all');

  // Pending batch queue (so reordering 5 paintings triggers ONE single Cloudflare build!)
  const [pendingUpserts, setPendingUpserts] = useState<Map<string, PendingUpsert>>(new Map());
  const [pendingDeletes, setPendingDeletes] = useState<Set<string>>(new Set());
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Confirmation modal for deletion
  const [deleteTarget, setDeleteTarget] = useState<AdminWork | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  // Add / Edit 3-step wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<'add' | 'edit'>('add');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [preparedPhoto, setPreparedPhoto] = useState<PreparedPhoto | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formRoom, setFormRoom] = useState('marines');
  const [formMedium, setFormMedium] = useState('Huile sur toile');
  const [formWidthCm, setFormWidthCm] = useState('');
  const [formHeightCm, setFormHeightCm] = useState('');
  const [formYear, setFormYear] = useState('');
  const [formAvailability, setFormAvailability] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadFromDemo = useCallback(async () => {
    const data = await fetchGalleryData();
    setRooms(data.rooms);
    const saved = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as AdminWork[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWorks(renumberWorksByRoom(parsed, data.rooms));
          return;
        }
      } catch {
        // fallback to live works.json
      }
    }
    const mapped: AdminWork[] = data.works.map((w) => ({
      id: w.id,
      title: w.title,
      year: w.year > 0 ? w.year : 0,
      availability: w.availability && !/^TODO\b/i.test(w.availability) ? w.availability : '',
      medium: w.medium,
      dimensions: w.dimensions,
      size: w.size,
      description: w.description,
      room: w.room,
      order: w.order,
      image: w.imageFull ? `/${w.imageFull.replace(/^\//, '')}` : `/data/images/${w.id}.jpg`,
      previewUrl: w.image ? withBase(w.image) : w.lqip,
      ratio: w.ratio || 1,
    }));
    setWorks(renumberWorksByRoom(mapped, data.rooms));
  }, []);

  const loadFromGitHub = useCallback(async () => {
    const res = await fetch('/api/admin/works', { credentials: 'include' });
    if (res.status === 401) {
      setAuthenticated(false);
      return;
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Impossible de charger les tableaux.');
    }
    const data = (await res.json()) as { rooms: RoomMeta[]; works: AdminWork[]; branch?: string };
    setRooms(data.rooms);
    setWorks(renumberWorksByRoom(data.works, data.rooms));
    setBranch(data.branch);
    setPendingUpserts(new Map());
    setPendingDeletes(new Set());
  }, []);

  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        const res = await fetch('/api/admin/status', { credentials: 'include' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const st = (await res.json()) as StatusResponse;
          if (!active) return;
          setConfigured(st.configured);
          setAuthenticated(st.authenticated);
          setBranch(st.branch);
          if (st.configured) {
            if (st.authenticated) {
              await loadFromGitHub();
            }
          } else {
            setDemoMode(true);
            await loadFromDemo();
          }
        } else {
          // Local Vite/Vercel preview without Cloudflare Pages Functions
          if (!active) return;
          setConfigured(false);
          setDemoMode(true);
          await loadFromDemo();
        }
      } catch {
        if (!active) return;
        setConfigured(false);
        setDemoMode(true);
        await loadFromDemo();
      } finally {
        if (active) setLoading(false);
      }
    };
    boot();
    return () => {
      active = false;
    };
  }, [loadFromDemo, loadFromGitHub]);

  // Persist demo state to localStorage (only metadata + small previews so quota stays safe)
  const saveDemoWorks = useCallback((nextWorks: AdminWork[]) => {
    try {
      const compact = nextWorks.map((w) => ({
        ...w,
        previewUrl:
          w.previewUrl.startsWith('data:') && w.previewUrl.length > 350_000 ? '' : w.previewUrl,
      }));
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors in demo mode
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; branch?: string };
      if (!res.ok) {
        setLoginError(data.error || 'Mot de passe incorrect.');
        return;
      }
      setAuthenticated(true);
      setBranch(data.branch);
      setPassword('');
      await loadFromGitHub();
    } catch {
      setLoginError('Impossible de se connecter. Vérifiez votre connexion internet.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' }).catch(() => undefined);
    setAuthenticated(false);
    setWorks([]);
    setPendingUpserts(new Map());
    setPendingDeletes(new Set());
  };

  const pendingCount = pendingUpserts.size + pendingDeletes.size;

  const publishBatch = useCallback(
    async (
      upserts: PendingUpsert[],
      deletes: string[],
      message: string,
      clearQueue = true,
    ): Promise<boolean> => {
      if (demoMode) {
        setNotice({
          kind: 'success',
          text: 'Modification enregistrée en mode démonstration (dans ce navigateur). Branchez Cloudflare Pages pour publier automatiquement sur internet.',
        });
        if (clearQueue) {
          setPendingUpserts(new Map());
          setPendingDeletes(new Set());
        }
        return true;
      }
      setPublishing(true);
      setNotice(null);
      try {
        const res = await fetch('/api/admin/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            message,
            upserts: upserts.map((u) => ({
              id: u.id,
              work: {
                id: u.work.id,
                title: u.work.title,
                year: u.work.year > 0 ? u.work.year : undefined,
                availability: u.work.availability,
                medium: u.work.medium,
                dimensions: u.work.dimensions,
                size: u.work.size,
                description: u.work.description,
                room: u.work.room,
                order: u.work.order,
                image: u.work.image,
              },
              imageBase64: u.imageBase64,
            })),
            deletes,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setNotice({ kind: 'error', text: data.error || 'La mise en ligne a échoué. Réessayez.' });
          return false;
        }
        if (clearQueue) {
          setPendingUpserts(new Map());
          setPendingDeletes(new Set());
        }
        setNotice({
          kind: 'success',
          text: 'Bravo ! Vos modifications sont envoyées. Elles apparaîtront sur le site et dans la galerie 3D dans environ 1 minute.',
        });
        return true;
      } catch {
        setNotice({
          kind: 'error',
          text: 'Connexion interrompue pendant l’envoi. Aucune donnée n’est perdue, réessayez.',
        });
        return false;
      } finally {
        setPublishing(false);
      }
    },
    [demoMode],
  );

  const openAddWizard = () => {
    setWizardMode('add');
    setWizardStep(1);
    setEditingId(null);
    setSourceImage(null);
    setPreparedPhoto(null);
    setPhotoChanged(false);
    setFormTitle('');
    setFormRoom(filterRoom !== 'all' ? filterRoom : rooms[0]?.id ?? 'marines');
    setFormMedium('Huile sur toile');
    setFormWidthCm('');
    setFormHeightCm('');
    setFormYear('');
    setFormAvailability('');
    setFormDescription('');
    setFormError(null);
    setWizardOpen(true);
  };

  const openEditWizard = (work: AdminWork) => {
    setWizardMode('edit');
    setWizardStep(2); // open directly on fields so editing a typo takes 2 seconds!
    setEditingId(work.id);
    setSourceImage(null);
    setPreparedPhoto(null);
    setPhotoChanged(false);
    setFormTitle(work.title);
    setFormRoom(work.room);
    setFormMedium(work.medium || 'Huile sur toile');
    setFormWidthCm(work.size?.w ? String(work.size.w) : '');
    setFormHeightCm(work.size?.h ? String(work.size.h) : '');
    setFormYear(work.year > 0 ? String(work.year) : '');
    setFormAvailability(work.availability || '');
    setFormDescription(work.description || '');
    setFormError(null);
    setWizardOpen(true);
  };

  const handlePickPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    try {
      const img = await loadImageFile(file);
      setSourceImage(img);
      setPhotoChanged(true);
      // Suggest sensible default size based on orientation if empty
      if (!formWidthCm && !formHeightCm) {
        const isLandscape = img.naturalWidth > img.naturalHeight * 1.15;
        const isPortrait = img.naturalHeight > img.naturalWidth * 1.15;
        if (isLandscape) {
          setFormWidthCm('80');
          setFormHeightCm('60');
        } else if (isPortrait) {
          setFormWidthCm('60');
          setFormHeightCm('80');
        } else {
          setFormWidthCm('80');
          setFormHeightCm('80');
        }
      }
      setWizardStep(1);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Impossible de lire cette photo.');
    }
  };

  const handleCropCurrentPhoto = async () => {
    if (!editingId) return;
    const work = works.find((w) => w.id === editingId);
    if (!work?.previewUrl) return;
    try {
      const img = await loadImageFromUrl(work.previewUrl);
      setSourceImage(img);
      setPhotoChanged(true);
    } catch {
      setFormError('Cliquez plutôt sur « Choisir une autre photo » pour la recadrer.');
    }
  };

  const handlePreparedPhotoChange = useCallback((photo: PreparedPhoto) => {
    setPreparedPhoto(photo);
  }, []);

  const validateFields = (): boolean => {
    if (!formTitle.trim()) {
      setFormError('Veuillez indiquer le titre du tableau.');
      return false;
    }
    const w = Number(formWidthCm.replace(',', '.'));
    const h = Number(formHeightCm.replace(',', '.'));
    if (formWidthCm.trim() || formHeightCm.trim()) {
      if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(h) || h <= 0) {
        setFormError('Veuillez saisir deux nombres positifs en centimètres (exemple : 80 et 100).');
        return false;
      }
    }
    setFormError(null);
    return true;
  };

  const handleSaveWizard = async (publishNow: boolean) => {
    if (!validateFields()) {
      setWizardStep(2);
      return;
    }
    if (wizardMode === 'add' && !preparedPhoto) {
      setFormError('Veuillez d’abord choisir une photo du tableau.');
      setWizardStep(1);
      return;
    }

    const existingIds = new Set(works.map((w) => w.id));
    const id =
      wizardMode === 'edit' && editingId
        ? editingId
        : makeUniqueId(formTitle, existingIds);

    const prev = works.find((w) => w.id === id);
    const wNum = Number(formWidthCm.replace(',', '.'));
    const hNum = Number(formHeightCm.replace(',', '.'));
    const hasSize = Number.isFinite(wNum) && wNum > 0 && Number.isFinite(hNum) && hNum > 0;
    const roomWorks = works.filter((w) => w.room === formRoom && w.id !== id);
    const nextOrder =
      prev && prev.room === formRoom ? prev.order : roomWorks.length + 1;

    const updatedWork: AdminWork = {
      id,
      title: formTitle.trim(),
      year: formYear.trim() && Number(formYear) > 0 ? Math.round(Number(formYear)) : 0,
      availability: formAvailability.trim(),
      medium: formMedium.trim() || 'Huile sur toile',
      dimensions: hasSize ? formatDimensions(formWidthCm, formHeightCm) : prev?.dimensions ?? '',
      size: hasSize ? { w: wNum, h: hNum } : prev?.size,
      description: formDescription.trim(),
      room: formRoom,
      order: nextOrder,
      image: `/data/images/${id}.jpg`,
      previewUrl:
        photoChanged && preparedPhoto
          ? preparedPhoto.dataUrl
          : prev?.previewUrl ?? preparedPhoto?.dataUrl ?? '',
      ratio:
        photoChanged && preparedPhoto
          ? preparedPhoto.ratio
          : prev?.ratio ?? preparedPhoto?.ratio ?? 1,
    };

    const nextList = renumberWorksByRoom(
      wizardMode === 'edit'
        ? works.map((w) => (w.id === id ? updatedWork : w))
        : [...works, updatedWork],
      rooms,
    );

    const entry: PendingUpsert = {
      id,
      work: nextList.find((w) => w.id === id) ?? updatedWork,
      imageBase64: photoChanged && preparedPhoto ? preparedPhoto.base64 : undefined,
      isNew: wizardMode === 'add',
    };

    if (publishNow) {
      // Include any previously queued room order updates if the painting changed rooms
      const batchMap = new Map(pendingUpserts);
      batchMap.set(id, entry);
      const ok = await publishBatch(
        Array.from(batchMap.values()),
        Array.from(pendingDeletes),
        wizardMode === 'add'
          ? `admin: ajout de « ${updatedWork.title} »`
          : `admin: modification de « ${updatedWork.title} »`,
      );
      if (ok) {
        setWorks(nextList);
        if (demoMode) saveDemoWorks(nextList);
        setWizardOpen(false);
      }
    } else {
      setWorks(nextList);
      if (demoMode) saveDemoWorks(nextList);
      setPendingUpserts((prevMap) => {
        const nextMap = new Map(prevMap);
        nextMap.set(id, entry);
        return nextMap;
      });
      setWizardOpen(false);
      setNotice({
        kind: 'info',
        text: `« ${updatedWork.title} » est prêt. Cliquez sur « Enregistrer en ligne » pour publier toutes vos modifications.`,
      });
    }
  };

  const handleMoveWork = (work: AdminWork, direction: -1 | 1) => {
    const sameRoom = works
      .filter((w) => w.room === work.room)
      .sort((a, b) => a.order - b.order);
    const idx = sameRoom.findIndex((w) => w.id === work.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sameRoom.length) return;

    const a = sameRoom[idx];
    const b = sameRoom[swapIdx];
    const swappedOrderA = b.order;
    const swappedOrderB = a.order;

    const nextList = renumberWorksByRoom(
      works.map((w) => {
        if (w.id === a.id) return { ...w, order: swappedOrderA };
        if (w.id === b.id) return { ...w, order: swappedOrderB };
        return w;
      }),
      rooms,
    );
    setWorks(nextList);
    if (demoMode) saveDemoWorks(nextList);

    const prevOrderById = new Map(works.map((w) => [w.id, w.order]));
    setPendingUpserts((prevMap) => {
      const nextMap = new Map(prevMap);
      for (const item of nextList) {
        if (item.room === work.room && prevOrderById.get(item.id) !== item.order) {
          const existing = nextMap.get(item.id);
          nextMap.set(item.id, {
            id: item.id,
            work: item,
            imageBase64: existing?.imageBase64,
            isNew: existing?.isNew,
          });
        }
      }
      return nextMap;
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const nextList = renumberWorksByRoom(
      works.filter((w) => w.id !== target.id),
      rooms,
    );
    setWorks(nextList);
    if (demoMode) saveDemoWorks(nextList);

    setPendingUpserts((prevMap) => {
      const nextMap = new Map(prevMap);
      const wasNew = nextMap.get(target.id)?.isNew;
      nextMap.delete(target.id);
      if (!wasNew) {
        setPendingDeletes((prevDel) => {
          const nextDel = new Set(prevDel);
          nextDel.add(target.id);
          return nextDel;
        });
      }
      return nextMap;
    });
    setNotice({
      kind: 'info',
      text: `« ${target.title} » a été retiré de la liste. Cliquez sur « Enregistrer en ligne » pour valider.`,
    });
  };

  const handleDiscardPending = async () => {
    if (demoMode) {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
      await loadFromDemo();
    } else {
      await loadFromGitHub();
    }
    setPendingUpserts(new Map());
    setPendingDeletes(new Set());
    setNotice(null);
  };

  const filteredWorks = useMemo(
    () => (filterRoom === 'all' ? works : works.filter((w) => w.room === filterRoom)),
    [works, filterRoom],
  );

  const getRoomLabel = (roomId: string) =>
    rooms.find((r) => r.id === roomId)?.name ?? roomId;

  const currentEditingWork = editingId ? works.find((w) => w.id === editingId) : undefined;
  const previewSrc =
    (photoChanged && preparedPhoto?.dataUrl) || currentEditingWork?.previewUrl || '';
  const previewRatio =
    (photoChanged && preparedPhoto?.ratio) || currentEditingWork?.ratio || 1;
  const previewDims = formatDimensions(formWidthCm, formHeightCm);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-6">
        <p className="text-[18px] text-muted">Ouverture de votre espace…</p>
      </div>
    );
  }

  // Login screen when Cloudflare Pages backend is configured
  if (configured && !authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-[440px] border border-line bg-white p-8 sm:p-10">
          <a
            href="/"
            className="mb-8 inline-flex min-h-[44px] items-center gap-2 text-[15px] text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
            <span>Retour au site</span>
          </a>

          <h1 className="font-serif text-[32px] font-medium leading-tight tracking-[-0.02em] text-ink">
            Gestion de la galerie
          </h1>
          <p className="mt-2 text-[16px] leading-relaxed text-muted">
            Entrez votre mot de passe pour ajouter, modifier ou ranger vos tableaux.
          </p>

          <form onSubmit={handleLogin} className="mt-7 space-y-5">
            <label className="block space-y-2">
              <span className="text-[15px] font-medium text-ink">Mot de passe</span>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoFocus
                  required
                  placeholder="Tapez votre mot de passe"
                  className="h-[54px] w-full border border-line bg-white pl-4 pr-14 text-[17px] text-ink outline-none transition-colors focus:border-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer' : 'Afficher'}
                  className="absolute right-0 top-0 flex h-[54px] w-[54px] cursor-pointer items-center justify-center text-muted hover:text-ink"
                >
                  {showPwd ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </label>

            {loginError && (
              <p className="border-l-2 border-[#B42318] bg-[#FEF3F2] px-4 py-3 text-[15px] text-[#912018]">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center bg-ink px-6 text-[16px] font-medium text-white transition-colors hover:bg-accent disabled:opacity-60"
            >
              {loginBusy ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-28 text-ink">
      {/* Calm high-contrast top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <div className="flex items-center gap-4">
            <a
              href="/"
              className="inline-flex min-h-[46px] items-center gap-2 border border-line px-4 text-[15px] font-medium text-ink transition-colors hover:border-ink"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
              <span>Voir le site</span>
            </a>
            <div className="hidden sm:block">
              <h1 className="font-serif text-[22px] font-medium leading-tight tracking-[-0.02em] text-ink">
                Gestion des tableaux
              </h1>
              <p className="text-[13.5px] text-muted">
                {works.length} {works.length > 1 ? 'tableaux' : 'tableau'}
                {branch ? ` · en ligne` : ' · aperçu local'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Aide"
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 border border-line bg-white px-4 text-[15px] text-ink hover:border-ink"
            >
              <HelpCircle className="h-4 w-4 text-accent" strokeWidth={1.8} />
              <span className="hidden sm:inline">Aide</span>
            </button>

            <button
              type="button"
              onClick={openAddWizard}
              className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 bg-ink px-5 text-[15.5px] font-medium text-white transition-colors hover:bg-accent"
            >
              <Plus className="h-5 w-5" strokeWidth={2} />
              <span>Ajouter un tableau</span>
            </button>

            {configured && authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Se déconnecter"
                title="Se déconnecter"
                className="inline-flex min-h-[46px] min-w-[46px] cursor-pointer items-center justify-center border border-line text-muted hover:border-ink hover:text-ink"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-8">
        {/* Friendly demo banner when Cloudflare isn't wired yet */}
        {demoMode && (
          <div className="mb-6 flex flex-col justify-between gap-3 border border-[#CBD5E1] bg-white p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[16px] font-medium text-ink">
                Mode démonstration (prêt à tester)
              </p>
              <p className="mt-1 text-[15px] text-muted">
                Vous pouvez tester l’ajout, le recadrage photo, les modifications et le classement sans risque : tout reste enregistré dans ce navigateur. Une fois le site relié à Cloudflare Pages gratuit, le bouton publiera directement en ligne.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[46px] shrink-0 cursor-pointer border border-ink bg-white px-5 text-[15px] font-medium text-ink hover:bg-surface"
            >
              Comment activer ?
            </button>
          </div>
        )}

        {/* Notice banner (success / error / info) */}
        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-start justify-between gap-4 border px-5 py-4 text-[16px] ${
              notice.kind === 'success'
                ? 'border-[#166534]/30 bg-[#F0FDF4] text-[#14532D]'
                : notice.kind === 'error'
                  ? 'border-[#B42318]/30 bg-[#FEF3F2] text-[#912018]'
                  : 'border-accent/30 bg-white text-ink'
            }`}
          >
            <div className="flex items-start gap-3">
              {notice.kind === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Fermer le message"
              className="cursor-pointer p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Series filter bar */}
        <div className="mb-8 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFilterRoom('all')}
            className={`min-h-[48px] cursor-pointer border px-5 text-[15px] font-medium transition-colors ${
              filterRoom === 'all'
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-white text-ink hover:border-ink'
            }`}
          >
            Toutes ({works.length})
          </button>
          {rooms.map((room) => {
            const count = works.filter((w) => w.room === room.id).length;
            const active = filterRoom === room.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => setFilterRoom(room.id)}
                className={`min-h-[48px] cursor-pointer border px-5 text-[15px] font-medium transition-colors ${
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-white text-ink hover:border-ink'
                }`}
              >
                {room.name} ({count})
              </button>
            );
          })}
        </div>

        {/* Big uncluttered paintings grid */}
        {filteredWorks.length === 0 ? (
          <div className="border border-dashed border-line bg-white p-12 text-center">
            <p className="text-[18px] text-muted">Aucun tableau dans cette série pour le moment.</p>
            <button
              type="button"
              onClick={openAddWizard}
              className="mt-5 inline-flex min-h-[50px] cursor-pointer items-center gap-2 bg-ink px-6 text-[16px] font-medium text-white"
            >
              <Plus className="h-5 w-5" />
              <span>Ajouter un tableau</span>
            </button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWorks.map((work) => {
              const roomSiblings = works.filter((w) => w.room === work.room);
              const posInRoom = roomSiblings.findIndex((w) => w.id === work.id);
              const isDirty = pendingUpserts.has(work.id);

              return (
                <article
                  key={work.id}
                  className={`flex flex-col border bg-white transition-shadow ${
                    isDirty ? 'border-accent ring-1 ring-accent/25' : 'border-line'
                  }`}
                >
                  <div className="relative flex aspect-square w-full items-center justify-center bg-[#F4F3EF] p-6">
                    {work.previewUrl ? (
                      <img
                        src={work.previewUrl}
                        alt={work.title}
                        className="max-h-full max-w-full object-contain shadow-sm"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-muted">
                        <ImagePlus className="h-8 w-8" strokeWidth={1.5} />
                        <span className="text-[14px]">Aperçu en cours…</span>
                      </div>
                    )}
                    {isDirty && (
                      <span className="absolute left-3 top-3 bg-accent px-2.5 py-1 text-[12.5px] font-medium text-white">
                        Modifié
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-muted">
                      {getRoomLabel(work.room)} · n°{posInRoom + 1}
                    </p>
                    <h2 className="mt-1 font-serif text-[22px] font-medium leading-snug text-ink">
                      {work.title}
                    </h2>
                    <p className="mt-1 text-[15px] text-muted">
                      {work.medium}
                      {work.dimensions ? ` · ${work.dimensions}` : ''}
                    </p>

                    {/* Clear oversized buttons */}
                    <div className="mt-5 grid grid-cols-2 gap-2 pt-4 border-t border-line">
                      <button
                        type="button"
                        onClick={() => openEditWizard(work)}
                        className="col-span-2 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 bg-ink px-4 text-[15px] font-medium text-white transition-colors hover:bg-accent"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.8} />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMoveWork(work, -1)}
                        disabled={posInRoom <= 0}
                        title="Placer plus haut dans la série"
                        className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 border border-line bg-white px-3 text-[14.5px] text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowUp className="h-4 w-4" strokeWidth={1.8} />
                        <span>Monter</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMoveWork(work, 1)}
                        disabled={posInRoom >= roomSiblings.length - 1}
                        title="Placer plus bas dans la série"
                        className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 border border-line bg-white px-3 text-[14.5px] text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowDown className="h-4 w-4" strokeWidth={1.8} />
                        <span>Descendre</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(work)}
                        className="col-span-2 inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 text-[14.5px] text-[#912018] transition-colors hover:bg-[#FEF3F2]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                        <span>Supprimer ce tableau</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky bottom bar when pending edits/reorders/deletes are waiting */}
      {pendingCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-line bg-white shadow-[0_-8px_24px_rgba(0,0,0,0.08)]">
          <div className="mx-auto flex max-w-[1280px] flex-col items-stretch justify-between gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-8">
            <p className="text-[16px] font-medium text-ink">
              {pendingCount} modification{pendingCount > 1 ? 's' : ''} en attente d’enregistrement
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDiscardPending}
                disabled={publishing}
                className="min-h-[48px] cursor-pointer border border-line bg-white px-5 text-[15px] text-ink hover:border-ink disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() =>
                  publishBatch(
                    Array.from(pendingUpserts.values()),
                    Array.from(pendingDeletes),
                    `admin: mise à jour de ${pendingCount} modification(s)`,
                  )
                }
                className="inline-flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 bg-[#166534] px-6 text-[16px] font-medium text-white transition-colors hover:bg-[#14532D] disabled:opacity-60 sm:flex-none"
              >
                <Upload className="h-5 w-5" strokeWidth={1.8} />
                <span>{publishing ? 'Envoi en cours…' : 'Enregistrer en ligne'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guided 3-step Add / Edit Wizard Modal */}
      {wizardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={wizardMode === 'add' ? 'Ajouter un tableau' : 'Modifier le tableau'}
          className="fixed inset-0 z-50 flex flex-col bg-white"
        >
          {/* Wizard header with big step indicator */}
          <div className="border-b border-line bg-white">
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 border border-line px-4 text-[15px] text-ink hover:border-ink"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
                <span>Fermer</span>
              </button>

              <div className="flex items-center gap-2 sm:gap-5">
                {([
                  { step: 1, label: '1. Photo' },
                  { step: 2, label: '2. Informations' },
                  { step: 3, label: '3. Publier' },
                ] as const).map(({ step, label }) => {
                  const active = wizardStep === step;
                  const done = wizardStep > step;
                  return (
                    <button
                      key={step}
                      type="button"
                      onClick={() => {
                        if (step === 2 && wizardMode === 'add' && !preparedPhoto) return;
                        if (step === 3 && !validateFields()) return;
                        setWizardStep(step);
                      }}
                      className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 border-b-2 px-1 text-[15px] font-medium transition-colors ${
                        active
                          ? 'border-ink text-ink'
                          : done
                            ? 'border-accent text-accent'
                            : 'border-transparent text-muted'
                      }`}
                    >
                      {done && <Check className="h-4 w-4" />}
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden w-[96px] sm:block" />
            </div>
          </div>

          {/* Wizard body */}
          <div className="flex-1 overflow-y-auto bg-surface">
            <div className="mx-auto max-w-[1160px] px-4 py-8 sm:px-8">
              {formError && (
                <p className="mb-6 border-l-2 border-[#B42318] bg-[#FEF3F2] px-5 py-3.5 text-[16px] text-[#912018]">
                  {formError}
                </p>
              )}

              {/* STEP 1 — PHOTO & AUTO CROP */}
              {wizardStep === 1 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-serif text-[30px] font-medium leading-tight text-ink">
                      {wizardMode === 'add' ? 'Ajoutez la photo du tableau' : 'La photo du tableau'}
                    </h2>
                    <p className="mt-1.5 text-[16px] text-muted">
                      Choisissez une photo depuis votre téléphone ou votre ordinateur. Nous vous aidons à la recadrer proprement et à la remettre bien droite.
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePickPhotoFile}
                    className="hidden"
                  />

                  {!sourceImage ? (
                    <div className="grid gap-6 md:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-4 border-2 border-dashed border-ink/35 bg-white p-8 text-center transition-colors hover:border-ink hover:bg-[#FAF9F6]"
                      >
                        <ImagePlus className="h-12 w-12 text-accent" strokeWidth={1.5} />
                        <span className="text-[20px] font-medium text-ink">
                          {wizardMode === 'add' ? 'Choisir une photo' : 'Choisir une nouvelle photo'}
                        </span>
                        <span className="max-w-[30ch] text-[15px] text-muted">
                          Appuyez ici pour sélectionner une photo (JPG, PNG ou WebP).
                        </span>
                      </button>

                      {currentEditingWork?.previewUrl && (
                        <div className="flex flex-col items-center justify-center gap-4 border border-line bg-white p-6">
                          <img
                            src={currentEditingWork.previewUrl}
                            alt={currentEditingWork.title}
                            className="max-h-[200px] w-auto object-contain shadow-sm"
                          />
                          <button
                            type="button"
                            onClick={handleCropCurrentPhoto}
                            className="min-h-[48px] cursor-pointer border border-ink bg-white px-5 text-[15px] font-medium text-ink hover:bg-surface"
                          >
                            Recadrer ou redresser cette photo
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[44px] cursor-pointer border border-line bg-white px-4 text-[14.5px] text-ink hover:border-ink"
                        >
                          Changer de photo
                        </button>
                      </div>
                      <PhotoEditor
                        sourceImage={sourceImage}
                        onChangePrepared={handlePreparedPhotoChange}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2 — INFORMATIONS */}
              {wizardStep === 2 && (
                <div className="grid gap-8 lg:grid-cols-12">
                  <div className="space-y-6 lg:col-span-8">
                    <div>
                      <h2 className="font-serif text-[30px] font-medium leading-tight text-ink">
                        Décrivez le tableau
                      </h2>
                      <p className="mt-1.5 text-[16px] text-muted">
                        Seuls le titre et la série sont indispensables. Vous pourrez toujours modifier le reste plus tard.
                      </p>
                    </div>

                    <div className="space-y-6 border border-line bg-white p-6 sm:p-8">
                      {/* Title */}
                      <label className="block space-y-2">
                        <span className="text-[16px] font-medium text-ink">
                          Titre du tableau <span className="text-[#B42318]">*</span>
                        </span>
                        <input
                          type="text"
                          value={formTitle}
                          onChange={(e) => setFormTitle(e.target.value)}
                          placeholder="Ex : Voiliers au soleil couchant"
                          className="h-[54px] w-full border border-line bg-white px-4 text-[17px] text-ink outline-none focus:border-ink"
                        />
                      </label>

                      {/* Series / Room */}
                      <div className="space-y-2.5">
                        <span className="block text-[16px] font-medium text-ink">
                          Série / Catégorie <span className="text-[#B42318]">*</span>
                        </span>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {rooms.map((r) => {
                            const active = formRoom === r.id;
                            return (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => setFormRoom(r.id)}
                                className={`min-h-[52px] cursor-pointer border px-4 text-left text-[16px] font-medium transition-colors ${
                                  active
                                    ? 'border-ink bg-ink text-white'
                                    : 'border-line bg-white text-ink hover:border-ink'
                                }`}
                              >
                                {r.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Medium */}
                      <div className="space-y-2.5">
                        <span className="block text-[16px] font-medium text-ink">Technique</span>
                        <div className="flex flex-wrap gap-2">
                          {MEDIUM_PRESETS.map((preset) => {
                            const active = formMedium === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setFormMedium(preset)}
                                className={`min-h-[44px] cursor-pointer border px-4 text-[15px] transition-colors ${
                                  active
                                    ? 'border-accent bg-accent text-white'
                                    : 'border-line bg-white text-ink hover:border-ink'
                                }`}
                              >
                                {preset}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="text"
                          value={formMedium}
                          onChange={(e) => setFormMedium(e.target.value)}
                          placeholder="Ou tapez une autre technique"
                          className="h-[50px] w-full border border-line bg-white px-4 text-[16px] text-ink outline-none focus:border-ink"
                        />
                      </div>

                      {/* Dimensions */}
                      <div className="space-y-2.5">
                        <span className="block text-[16px] font-medium text-ink">
                          Dimensions (en centimètres)
                        </span>
                        <div className="grid grid-cols-2 gap-4 sm:max-w-[380px]">
                          <label className="space-y-1">
                            <span className="text-[14px] text-muted">Largeur (cm)</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={1}
                              value={formWidthCm}
                              onChange={(e) => setFormWidthCm(e.target.value)}
                              placeholder="80"
                              className="h-[52px] w-full border border-line bg-white px-4 text-[17px] text-ink outline-none focus:border-ink"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[14px] text-muted">Hauteur (cm)</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={1}
                              value={formHeightCm}
                              onChange={(e) => setFormHeightCm(e.target.value)}
                              placeholder="100"
                              className="h-[52px] w-full border border-line bg-white px-4 text-[17px] text-ink outline-none focus:border-ink"
                            />
                          </label>
                        </div>
                        <p className="text-[14px] text-muted">
                          Cela permet d’accrocher le tableau à la bonne taille réelle dans la galerie 3D.
                        </p>
                      </div>

                      {/* Year + Availability */}
                      <div className="grid gap-6 sm:grid-cols-2">
                        <label className="block space-y-2">
                          <span className="text-[16px] font-medium text-ink">
                            Année <span className="font-normal text-muted">(facultatif)</span>
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1950}
                            max={2035}
                            value={formYear}
                            onChange={(e) => setFormYear(e.target.value)}
                            placeholder="Ex : 2024"
                            className="h-[52px] w-full border border-line bg-white px-4 text-[17px] text-ink outline-none focus:border-ink"
                          />
                        </label>

                        <div className="space-y-2">
                          <span className="block text-[16px] font-medium text-ink">
                            Disponibilité <span className="font-normal text-muted">(facultatif)</span>
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {AVAILABILITY_OPTIONS.map((opt) => {
                              const active = formAvailability === opt.value;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => setFormAvailability(opt.value)}
                                  className={`min-h-[46px] cursor-pointer border px-3.5 text-[14.5px] transition-colors ${
                                    active
                                      ? 'border-ink bg-ink text-white'
                                      : 'border-line bg-white text-ink hover:border-ink'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Description */}
                      <label className="block space-y-2">
                        <span className="text-[16px] font-medium text-ink">
                          Courte description <span className="font-normal text-muted">(facultatif)</span>
                        </span>
                        <textarea
                          rows={3}
                          value={formDescription}
                          onChange={(e) => setFormDescription(e.target.value)}
                          placeholder="Une phrase pour décrire l’œuvre ou son lieu…"
                          className="w-full border border-line bg-white p-4 text-[16px] leading-relaxed text-ink outline-none focus:border-ink"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Quick preview sidebar */}
                  <div className="lg:col-span-4">
                    <div className="sticky top-6 border border-line bg-white p-5">
                      <p className="mb-3 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
                        Photo sélectionnée
                      </p>
                      <div className="flex aspect-square items-center justify-center bg-[#F4F3EF] p-5">
                        {previewSrc ? (
                          <img
                            src={previewSrc}
                            alt={formTitle || 'Aperçu'}
                            className="max-h-full max-w-full object-contain shadow-sm"
                          />
                        ) : (
                          <span className="text-[15px] text-muted">Aucune photo</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="mt-4 min-h-[46px] w-full cursor-pointer border border-line bg-white text-[15px] text-ink hover:border-ink"
                      >
                        Modifier ou recadrer la photo
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 — PREVIEW & PUBLISH */}
              {wizardStep === 3 && (
                <div className="space-y-8">
                  <div>
                    <h2 className="font-serif text-[30px] font-medium leading-tight text-ink">
                      Vérifiez avant de mettre en ligne
                    </h2>
                    <p className="mt-1.5 text-[16px] text-muted">
                      Voici exactement comment votre tableau apparaîtra sur la page d’accueil et dans la galerie 3D.
                    </p>
                  </div>

                  <div className="grid gap-8 md:grid-cols-2">
                    {/* Landing page card preview */}
                    <div className="border border-line bg-white p-6">
                      <p className="mb-4 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
                        Sur la page d’accueil
                      </p>
                      <div className="mx-auto max-w-[360px]">
                        <div className="flex aspect-square w-full items-center justify-center bg-[#F5F5F3] p-6">
                          {previewSrc && (
                            <img
                              src={previewSrc}
                              alt={formTitle}
                              className={
                                previewRatio >= 1
                                  ? 'w-full max-h-full object-contain shadow-md'
                                  : 'h-full max-w-full object-contain shadow-md'
                              }
                            />
                          )}
                        </div>
                        <p className="mt-4 text-[17px] font-medium text-ink">
                          {formTitle}
                          {formYear ? <span className="font-normal text-muted">, {formYear}</span> : null}
                        </p>
                        <p className="text-[14.5px] text-muted">
                          {formMedium}
                          {previewDims ? ` · ${previewDims}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* 3D Cartel preview */}
                    <div className="border border-line bg-white p-6">
                      <p className="mb-4 text-[13px] font-medium uppercase tracking-[0.14em] text-muted">
                        Dans la galerie 3D (cartel)
                      </p>
                      <div className="flex h-[calc(100%-36px)] items-center justify-center bg-[#EAE5DC] p-6">
                        <div className="w-full max-w-[340px] border border-line bg-white p-6 shadow-sm">
                          <p className="text-[12px] uppercase tracking-[0.16em] text-muted">
                            {getRoomLabel(formRoom)}
                          </p>
                          <h3 className="mt-1.5 font-serif text-[28px] leading-tight text-ink">
                            {formTitle}
                            {formYear ? <span className="text-muted">, {formYear}</span> : null}
                          </h3>
                          <p className="mt-1 text-[14.5px] text-muted">
                            {formMedium}
                            {previewDims ? ` · ${previewDims}` : ''}
                          </p>
                          {formDescription && (
                            <p className="mt-3 text-[14px] leading-relaxed text-ink/80">
                              {formDescription}
                            </p>
                          )}
                          {formAvailability && (
                            <p className="mt-3 text-[13.5px] font-medium text-accent">
                              {formAvailability}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Wizard footer navigation */}
          <div className="border-t border-line bg-white">
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
              <button
                type="button"
                onClick={() => {
                  if (wizardStep === 1) setWizardOpen(false);
                  else setWizardStep((s) => (s - 1) as 1 | 2);
                }}
                className="inline-flex min-h-[50px] cursor-pointer items-center gap-2 border border-line bg-white px-5 text-[16px] text-ink hover:border-ink"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
                <span>{wizardStep === 1 ? 'Annuler' : 'Retour'}</span>
              </button>

              {wizardStep === 1 && (
                <button
                  type="button"
                  disabled={wizardMode === 'add' && !preparedPhoto}
                  onClick={() => setWizardStep(2)}
                  className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 bg-ink px-7 text-[16px] font-medium text-white hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Continuer</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              )}

              {wizardStep === 2 && (
                <button
                  type="button"
                  onClick={() => {
                    if (validateFields()) setWizardStep(3);
                  }}
                  className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 bg-ink px-7 text-[16px] font-medium text-white hover:bg-accent"
                >
                  <span>Voir l’aperçu</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              )}

              {wizardStep === 3 && (
                <div className="flex flex-wrap items-center gap-3">
                  {wizardMode === 'edit' && (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handleSaveWizard(false)}
                      className="min-h-[50px] cursor-pointer border border-ink bg-white px-5 text-[15.5px] font-medium text-ink hover:bg-surface disabled:opacity-50"
                    >
                      Ajouter à la file d’attente
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() => handleSaveWizard(true)}
                    className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 bg-[#166534] px-7 text-[16px] font-medium text-white transition-colors hover:bg-[#14532D] disabled:opacity-60"
                  >
                    <Upload className="h-5 w-5" strokeWidth={1.8} />
                    <span>{publishing ? 'Envoi en cours…' : 'Mettre en ligne maintenant'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-[460px] border border-line bg-white p-7 sm:p-8">
            <h2 className="font-serif text-[26px] font-medium leading-tight text-ink">
              Supprimer « {deleteTarget.title} » ?
            </h2>
            <p className="mt-3 text-[16px] leading-relaxed text-muted">
              Ce tableau sera retiré de la page d’accueil et de la galerie 3D après enregistrement.
            </p>
            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[48px] cursor-pointer border border-ink bg-white px-5 text-[15.5px] font-medium text-ink hover:bg-surface"
              >
                Garder le tableau
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[48px] cursor-pointer bg-[#B42318] px-5 text-[15.5px] font-medium text-white hover:bg-[#912018]"
              >
                Oui, supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help modal */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-[580px] overflow-y-auto border border-line bg-white p-7 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-serif text-[28px] font-medium leading-tight text-ink">
                Mode d’emploi rapide
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Fermer l’aide"
                className="cursor-pointer p-1 text-muted hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-[16px] leading-relaxed text-ink">
              <p>
                <strong>Ajouter un tableau :</strong> appuyez sur <em>« + Ajouter un tableau »</em>, choisissez la photo, ajustez les 4 ronds blancs pour retirer le mur autour du tableau, remplissez le titre et la série, puis appuyez sur <em>« Mettre en ligne maintenant »</em>.
              </p>
              <p>
                <strong>Photo prise un peu de biais :</strong> dans l’étape 1, choisissez <em>« Redresser les bords »</em> puis placez chaque rond blanc exactement sur un coin de la toile — elle sera automatiquement remise parfaitement droite.
              </p>
              <p>
                <strong>Modifier, ranger ou supprimer :</strong> utilisez les boutons sous chaque tableau. Quand vous avez fini vos changements, appuyez sur le bouton vert <em>« Enregistrer en ligne »</em> en bas de l’écran.
              </p>
              <p className="border-t border-line pt-4 text-[14.5px] text-muted">
                <strong>Pour l’installation sur Cloudflare Pages (gratuit, sans carte bancaire) :</strong> consultez le fichier <code>docs/CLOUDFLARE-ADMIN.md</code> dans le projet. Il suffit d’y ajouter 4 réglages (mot de passe, jeton GitHub, nom du dépôt et branche) pour activer la mise en ligne automatique en 1 minute.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="mt-7 min-h-[48px] w-full cursor-pointer bg-ink px-6 text-[16px] font-medium text-white hover:bg-accent"
            >
              J’ai compris
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
