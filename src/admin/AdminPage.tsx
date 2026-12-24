import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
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
  Info,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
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

function normalizeSearch(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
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
  const [searchQuery, setSearchQuery] = useState('');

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

  // Prevent double scrollbars while full-screen wizard or confirmation modals are open
  useEffect(() => {
    if (!wizardOpen && !deleteTarget && !helpOpen) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [wizardOpen, deleteTarget, helpOpen]);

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
      setFormError('Cliquez plutôt sur « Choisir une nouvelle photo » pour la recadrer.');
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

  const getRoomLabel = useCallback(
    (roomId: string) => rooms.find((r) => r.id === roomId)?.name ?? roomId,
    [rooms],
  );

  const normalizedQuery = normalizeSearch(searchQuery);

  const filteredWorks = useMemo(() => {
    const byRoom = filterRoom === 'all' ? works : works.filter((w) => w.room === filterRoom);
    if (!normalizedQuery) return byRoom;
    return byRoom.filter((w) => {
      const hay = normalizeSearch(
        `${w.title} ${w.medium} ${w.dimensions} ${getRoomLabel(w.room)} ${w.availability}`,
      );
      return hay.includes(normalizedQuery);
    });
  }, [works, filterRoom, normalizedQuery, getRoomLabel]);

  const showGroupedBySeries = filterRoom === 'all' && !normalizedQuery;

  const groupedSections = useMemo(() => {
    if (!showGroupedBySeries) return [];
    const seen = new Set<string>();
    const sections: Array<{ id: string; label: string; items: AdminWork[] }> = [];
    for (const r of rooms) {
      const items = works.filter((w) => w.room === r.id).sort((a, b) => a.order - b.order);
      if (items.length > 0) {
        seen.add(r.id);
        sections.push({ id: r.id, label: r.name, items });
      }
    }
    // Include any unexpected room IDs gracefully
    const extras = new Map<string, AdminWork[]>();
    for (const w of works) {
      if (!seen.has(w.room)) {
        const list = extras.get(w.room) ?? [];
        list.push(w);
        extras.set(w.room, list);
      }
    }
    for (const [roomId, items] of extras) {
      sections.push({
        id: roomId,
        label: getRoomLabel(roomId),
        items: items.sort((a, b) => a.order - b.order),
      });
    }
    return sections;
  }, [showGroupedBySeries, rooms, works, getRoomLabel]);

  const currentEditingWork = editingId ? works.find((w) => w.id === editingId) : undefined;
  const previewSrc =
    (photoChanged && preparedPhoto?.dataUrl) || currentEditingWork?.previewUrl || '';
  const previewRatio =
    (photoChanged && preparedPhoto?.ratio) || currentEditingWork?.ratio || 1;
  const previewDims = formatDimensions(formWidthCm, formHeightCm);

  const renderWorkCard = (work: AdminWork) => {
    const roomSiblings = works
      .filter((w) => w.room === work.room)
      .sort((a, b) => a.order - b.order);
    const posInRoom = roomSiblings.findIndex((w) => w.id === work.id);
    const isDirty = pendingUpserts.has(work.id);
    const isAvailable = /disponible/i.test(work.availability);
    const isPrivate = /collection/i.test(work.availability);

    return (
      <article
        key={work.id}
        className={`group flex flex-col overflow-hidden rounded-2xl bg-white transition-all duration-200 ${
          isDirty
            ? 'shadow-[0_4px_18px_rgba(245,158,11,0.12)] ring-2 ring-[#F59E0B]/45'
            : 'shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06] hover:shadow-[0_10px_28px_rgba(17,17,17,0.08)]'
        }`}
      >
        {/* Clickable artwork preview */}
        <button
          type="button"
          onClick={() => openEditWizard(work)}
          aria-label={`Modifier ${work.title}`}
          className="relative flex aspect-[4/3] w-full cursor-pointer items-center justify-center overflow-hidden bg-[#F3F1EC] p-5 text-left"
        >
          {work.previewUrl ? (
            <img
              src={work.previewUrl}
              alt={work.title}
              className="max-h-full max-w-full object-contain shadow-[0_6px_18px_rgba(17,17,17,0.16)] transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted">
              <ImagePlus className="h-8 w-8" strokeWidth={1.5} />
              <span className="text-[14px]">Aperçu en cours…</span>
            </div>
          )}

          {/* Top-left order pill */}
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[12.5px] font-semibold tabular-nums text-ink shadow-sm backdrop-blur-sm">
            n°{posInRoom + 1}
          </span>

          {/* Top-right pending badge */}
          {isDirty && (
            <span className="absolute right-3 top-3 rounded-full border border-[#F59E0B]/30 bg-[#FEF3C7] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#92400E] shadow-sm">
              À publier
            </span>
          )}
        </button>

        {/* Metadata + streamlined 2-row action footer */}
        <div className="flex flex-1 flex-col p-5">
          {!showGroupedBySeries && (
            <p className="mb-1 text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted">
              {getRoomLabel(work.room)}
            </p>
          )}

          <button
            type="button"
            onClick={() => openEditWizard(work)}
            className="cursor-pointer text-left"
          >
            <h3 className="font-sans text-[19px] font-semibold leading-snug tracking-[-0.01em] text-ink transition-colors group-hover:text-accent">
              {work.title}
            </h3>
          </button>

          <p className="mt-1 text-[14.5px] text-muted">
            {work.medium}
            {work.dimensions ? ` · ${work.dimensions}` : ''}
          </p>

          {(isAvailable || isPrivate || work.year > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {work.year > 0 && (
                <span className="rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[12.5px] font-medium tabular-nums text-muted">
                  {work.year}
                </span>
              )}
              {isAvailable && (
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12.5px] font-medium text-[#166534]">
                  Disponible
                </span>
              )}
              {isPrivate && !isAvailable && (
                <span className="rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[12.5px] font-medium text-muted">
                  Collection particulière
                </span>
              )}
            </div>
          )}

          <div className="mt-auto pt-4">
            <div className="space-y-2.5 border-t border-black/[0.06] pt-4">
              {/* Row 1: Primary card action */}
              <button
                type="button"
                onClick={() => openEditWizard(work)}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EEF4F8] px-4 text-[15px] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
              >
                <Pencil className="h-4 w-4" strokeWidth={1.9} />
                <span>Modifier</span>
              </button>

              {/* Row 2: Reorder left, Delete right */}
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMoveWork(work, -1)}
                    disabled={posInRoom <= 0}
                    title="Monter dans la série"
                    aria-label={`Monter ${work.title}`}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-black/10 bg-white px-3 text-[13.5px] font-medium text-ink transition-colors hover:border-black/25 hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Monter</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMoveWork(work, 1)}
                    disabled={posInRoom >= roomSiblings.length - 1}
                    title="Descendre dans la série"
                    aria-label={`Descendre ${work.title}`}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl border border-black/10 bg-white px-3 text-[13.5px] font-medium text-ink transition-colors hover:border-black/25 hover:bg-[#F7F6F3] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Descendre</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDeleteTarget(work)}
                  aria-label={`Supprimer ${work.title}`}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[13.5px] font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.9} />
                  <span className="hidden sm:inline">Supprimer</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F7F6F3] px-6">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-accent/20 border-t-accent" />
        <p className="text-[17px] text-muted">Ouverture de votre atelier…</p>
      </div>
    );
  }

  // Login screen when Cloudflare Pages backend is configured
  if (configured && !authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F6F3] px-5 py-12">
        <div className="w-full max-w-[440px] rounded-2xl bg-white p-8 shadow-[0_12px_40px_rgba(17,17,17,0.08)] ring-1 ring-black/[0.06] sm:p-10">
          <a
            href="/"
            className="mb-7 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-black/10 px-4 text-[14.5px] font-medium text-muted transition-colors hover:border-black/25 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
            <span>Retour au site</span>
          </a>

          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4F8] text-accent">
            <Lock className="h-6 w-6" strokeWidth={1.8} />
          </div>

          <h1 className="font-sans text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink">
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
                  className="h-[54px] w-full rounded-xl border border-black/15 bg-white pl-4 pr-14 text-[17px] text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-0 top-0 flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-r-xl text-muted transition-colors hover:text-ink"
                >
                  {showPwd ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </label>

            {loginError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#B42318]/20 bg-[#FEF3F2] px-4 py-3 text-[15px] text-[#912018]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="flex min-h-[54px] w-full cursor-pointer items-center justify-center rounded-xl bg-accent px-6 text-[16px] font-medium text-white shadow-sm transition-colors hover:bg-[#16334A] disabled:opacity-60"
            >
              {loginBusy ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] pb-32 text-ink">
      {/* Frosted sticky top header */}
      <header className="sticky top-0 z-30 border-b border-black/[0.07] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 text-[14px] font-medium text-ink transition-colors hover:border-black/25 hover:bg-[#F7F6F3]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.9} />
              <span className="sm:hidden">Site</span>
              <span className="hidden sm:inline">Voir le site</span>
            </a>
            <span className="hidden h-5 w-px bg-black/10 sm:block" aria-hidden="true" />
            <p className="whitespace-nowrap font-sans text-[16px] font-semibold tracking-[-0.01em] text-ink sm:text-[18px]">
              <span className="sm:hidden">Gestion</span>
              <span className="hidden sm:inline">Atelier · Gestion</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Aide"
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white px-3.5 text-[14px] font-medium text-ink transition-colors hover:border-black/25 hover:bg-[#F7F6F3]"
            >
              <HelpCircle className="h-4 w-4 text-accent" strokeWidth={1.9} />
              <span className="hidden sm:inline">Aide</span>
            </button>

            <button
              type="button"
              onClick={openAddWizard}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-medium text-white shadow-sm transition-colors hover:bg-[#16334A]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              <span>Ajouter</span>
            </button>

            {configured && authenticated && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Se déconnecter"
                title="Se déconnecter"
                className="inline-flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white px-2.5 text-[14px] font-medium text-muted transition-colors hover:border-black/25 hover:text-ink sm:px-3.5 sm:gap-1.5"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.9} />
                <span className="hidden md:inline">Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-7 sm:px-8 sm:py-9">
        {/* Welcome / Action Hero row */}
        <section className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-sans text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[32px]">
                Vos tableaux
              </h1>
              {demoMode ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-[#EEF4F8] px-3 py-1 text-[13px] font-medium text-accent">
                  <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                  Mode démonstration
                </span>
              ) : (
                <span
                  title={branch ? `Branche : ${branch}` : undefined}
                  className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/20 bg-[#DCFCE7] px-3 py-1 text-[13px] font-medium text-[#166534]"
                >
                  <span className="h-2 w-2 rounded-full bg-[#15803D]" aria-hidden="true" />
                  {works.length} {works.length > 1 ? 'tableaux en ligne' : 'tableau en ligne'}
                </span>
              )}
            </div>
            <p className="text-[15.5px] text-muted">
              Cliquez sur un tableau pour le modifier, ou utilisez les flèches pour changer son ordre dans la galerie.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddWizard}
            className="inline-flex min-h-[54px] shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-accent px-6 text-[16px] font-medium text-white shadow-[0_4px_14px_rgba(30,66,94,0.22)] transition-all hover:bg-[#16334A]"
          >
            <Plus className="h-5 w-5" strokeWidth={2.2} />
            <span>Ajouter un nouveau tableau</span>
          </button>
        </section>

        {/* Compact demo banner when Cloudflare isn't wired yet */}
        {demoMode && (
          <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-accent/15 bg-[#EEF4F8] px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.9} />
              <p className="text-[15px] leading-relaxed text-ink">
                Vous testez en mode démonstration : vos changements restent dans ce navigateur sans modifier le vrai site.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[42px] shrink-0 cursor-pointer rounded-xl border border-accent/25 bg-white px-4 text-[14.5px] font-medium text-accent transition-colors hover:bg-[#F7FAFC]"
            >
              Comment activer ?
            </button>
          </div>
        )}

        {/* Notice banner (success / error / info) */}
        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-start justify-between gap-4 rounded-2xl border px-5 py-4 text-[15.5px] shadow-sm ${
              notice.kind === 'success'
                ? 'border-[#15803D]/25 bg-[#F0FDF4] text-[#14532D]'
                : notice.kind === 'error'
                  ? 'border-[#B42318]/25 bg-[#FEF3F2] text-[#912018]'
                  : 'border-accent/20 bg-white text-ink'
            }`}
          >
            <div className="flex items-start gap-3">
              {notice.kind === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />}
              {notice.kind === 'error' && <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B42318]" />}
              {notice.kind === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" />}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Fermer le message"
              className="cursor-pointer rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Filter pills + Search bar */}
        <div className="mb-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilterRoom('all')}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 text-[14.5px] font-medium transition-all ${
                filterRoom === 'all'
                  ? 'bg-accent text-white shadow-sm'
                  : 'bg-white text-ink ring-1 ring-black/[0.08] hover:ring-black/20'
              }`}
            >
              <span>Toutes</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                  filterRoom === 'all' ? 'bg-white/20 text-white' : 'bg-[#F3F2EE] text-muted'
                }`}
              >
                {works.length}
              </span>
            </button>
            {rooms.map((room) => {
              const count = works.filter((w) => w.room === room.id).length;
              const active = filterRoom === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setFilterRoom(room.id)}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full px-4 text-[14.5px] font-medium transition-all ${
                    active
                      ? 'bg-accent text-white shadow-sm'
                      : 'bg-white text-ink ring-1 ring-black/[0.08] hover:ring-black/20'
                  }`}
                >
                  <span>{room.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F3F2EE] text-muted'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:max-w-[300px]">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              strokeWidth={2}
            />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un tableau…"
              aria-label="Rechercher un tableau"
              className="h-[46px] w-full rounded-full border border-black/10 bg-white pl-10 pr-10 text-[15px] text-ink outline-none transition-all placeholder:text-muted/80 focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-[#F3F2EE] hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Paintings content: grouped by series or filtered grid */}
        {filteredWorks.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-black/15 bg-white p-12 text-center">
            <p className="text-[18px] font-medium text-ink">
              {searchQuery
                ? `Aucun tableau trouvé pour « ${searchQuery} ».`
                : 'Aucun tableau dans cette série pour le moment.'}
            </p>
            <p className="mt-1.5 text-[15px] text-muted">
              {searchQuery
                ? 'Essayez un autre mot ou effacez la recherche.'
                : 'Ajoutez votre premier tableau pour commencer.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex min-h-[48px] cursor-pointer items-center rounded-xl border border-black/15 bg-white px-5 text-[15.5px] font-medium text-ink hover:bg-[#F7F6F3]"
                >
                  Effacer la recherche
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openAddWizard}
                  className="inline-flex min-h-[50px] cursor-pointer items-center gap-2 rounded-xl bg-accent px-6 text-[16px] font-medium text-white shadow-sm hover:bg-[#16334A]"
                >
                  <Plus className="h-5 w-5" />
                  <span>Ajouter un tableau</span>
                </button>
              )}
            </div>
          </div>
        ) : showGroupedBySeries ? (
          <div className="space-y-12">
            {groupedSections.map((section) => (
              <section key={section.id} className="space-y-5">
                <div className="flex items-center gap-3 border-b border-black/[0.08] pb-3">
                  <h2 className="font-sans text-[22px] font-semibold tracking-[-0.015em] text-ink">
                    {section.label}
                  </h2>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[13px] font-medium text-muted ring-1 ring-black/[0.08]">
                    {section.items.length} {section.items.length > 1 ? 'tableaux' : 'tableau'}
                  </span>
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {section.items.map((work) => renderWorkCard(work))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWorks.map((work) => renderWorkCard(work))}
          </div>
        )}
      </main>

      {/* Floating rounded publish bar when changes are queued */}
      {pendingCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 mx-auto max-w-[960px] rounded-2xl border border-[#15803D]/25 bg-white p-4 shadow-[0_12px_36px_rgba(17,17,17,0.16)]">
          <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 shrink-0 rounded-full bg-[#15803D]" aria-hidden="true" />
              <p className="text-[15.5px] font-semibold text-ink">
                {pendingCount} modification{pendingCount > 1 ? 's' : ''} prête{pendingCount > 1 ? 's' : ''} à publier
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDiscardPending}
                disabled={publishing}
                className="min-h-[46px] cursor-pointer rounded-xl border border-black/15 bg-white px-5 text-[15px] font-medium text-ink transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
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
                className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#15803D] px-6 text-[15.5px] font-medium text-white shadow-sm transition-colors hover:bg-[#166534] disabled:opacity-60 sm:flex-none"
              >
                <Upload className="h-4.5 w-4.5" strokeWidth={2} />
                <span>{publishing ? 'Publication…' : 'Publier sur le site'}</span>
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
          className="fixed inset-0 z-50 flex flex-col bg-[#F7F6F3]"
        >
          {/* Wizard header with title + numbered visual stepper */}
          <div className="border-b border-black/[0.07] bg-white">
            <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
              <p className="font-sans text-[17px] font-semibold tracking-[-0.01em] text-ink">
                {wizardMode === 'add' ? 'Nouveau tableau' : 'Modifier le tableau'}
              </p>

              {/* Visual numbered stepper */}
              <nav aria-label="Étapes" className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto sm:gap-2">
                {([
                  { step: 1, label: 'Photo', shortLabel: 'Photo' },
                  { step: 2, label: 'Informations', shortLabel: 'Infos' },
                  { step: 3, label: 'Publier', shortLabel: 'Publier' },
                ] as const).map(({ step, label, shortLabel }, idx) => {
                  const active = wizardStep === step;
                  const done = wizardStep > step;
                  return (
                    <div key={step} className="flex items-center gap-1 sm:gap-2">
                      {idx > 0 && (
                        <span
                          className={`h-0.5 w-3 rounded-full sm:w-8 ${
                            done || active ? 'bg-accent' : 'bg-black/10'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (step === 2 && wizardMode === 'add' && !preparedPhoto) return;
                          if (step === 3 && !validateFields()) return;
                          setWizardStep(step);
                        }}
                        className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[13.5px] font-medium transition-colors sm:min-h-[40px] sm:gap-2 sm:px-3 sm:text-[14.5px] ${
                          active
                            ? 'bg-[#EEF4F8] text-accent'
                            : done
                              ? 'text-accent hover:bg-[#EEF4F8]/60'
                              : 'text-muted hover:text-ink'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold sm:text-[12.5px] ${
                            active
                              ? 'bg-accent text-white'
                              : done
                                ? 'bg-[#15803D] text-white'
                                : 'bg-black/[0.08] text-muted'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : step}
                        </span>
                        <span className="sm:hidden">{shortLabel}</span>
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    </div>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="order-2 inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 text-[14.5px] font-medium text-ink transition-colors hover:border-black/25 hover:bg-[#F7F6F3] sm:order-3"
              >
                <span>Fermer</span>
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Wizard body */}
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[1180px] px-4 py-6 sm:px-8 sm:py-8">
              {formError && (
                <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#B42318]/25 bg-[#FEF3F2] px-5 py-3.5 text-[15.5px] text-[#912018]">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* STEP 1 — PHOTO & AUTO CROP */}
              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="font-sans text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">
                        {wizardMode === 'add' ? 'Ajoutez la photo du tableau' : 'La photo du tableau'}
                      </h2>
                      <p className="mt-1 text-[15.5px] text-muted">
                        Choisissez une photo depuis votre téléphone ou votre ordinateur, puis recadrez-la si besoin.
                      </p>
                    </div>
                    {sourceImage && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="min-h-[44px] cursor-pointer rounded-xl border border-black/15 bg-white px-4 text-[14.5px] font-medium text-ink shadow-sm transition-colors hover:bg-[#F7F6F3]"
                      >
                        Changer de photo
                      </button>
                    )}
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
                        className="flex min-h-[300px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-accent/35 bg-white p-8 text-center shadow-sm transition-all hover:border-accent hover:bg-[#F4F8FB]"
                      >
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF4F8] text-accent">
                          <ImagePlus className="h-8 w-8" strokeWidth={1.7} />
                        </span>
                        <span className="text-[20px] font-semibold text-ink">
                          {wizardMode === 'add' ? 'Choisir une photo' : 'Choisir une nouvelle photo'}
                        </span>
                        <span className="max-w-[32ch] text-[15px] leading-relaxed text-muted">
                          Appuyez ici pour sélectionner la photo de votre tableau (JPG, PNG ou WebP).
                        </span>
                      </button>

                      {currentEditingWork?.previewUrl && (
                        <div className="flex flex-col items-center justify-center gap-5 rounded-2xl bg-white p-6 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06]">
                          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Photo actuelle
                          </p>
                          <div className="flex aspect-[4/3] w-full max-w-[320px] items-center justify-center rounded-xl bg-[#F3F1EC] p-4">
                            <img
                              src={currentEditingWork.previewUrl}
                              alt={currentEditingWork.title}
                              className="max-h-full max-w-full object-contain shadow-[0_6px_18px_rgba(17,17,17,0.16)]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleCropCurrentPhoto}
                            className="min-h-[48px] cursor-pointer rounded-xl bg-[#EEF4F8] px-5 text-[15px] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
                          >
                            Recadrer cette photo
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <PhotoEditor
                      sourceImage={sourceImage}
                      onChangePrepared={handlePreparedPhotoChange}
                    />
                  )}
                </div>
              )}

              {/* STEP 2 — INFORMATIONS */}
              {wizardStep === 2 && (
                <div className="grid items-start gap-6 lg:grid-cols-12">
                  <div className="space-y-6 lg:col-span-8">
                    <div>
                      <h2 className="font-sans text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">
                        Décrivez le tableau
                      </h2>
                      <p className="mt-1 text-[15.5px] text-muted">
                        Seuls le titre et la série sont obligatoires. Vous pourrez tout modifier plus tard.
                      </p>
                    </div>

                    {/* Card 1: Essential fields */}
                    <div className="space-y-6 rounded-2xl bg-white p-6 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06] sm:p-7">
                      <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] pb-4">
                        <h3 className="font-sans text-[18px] font-semibold text-ink">
                          Informations principales
                        </h3>
                        <span className="rounded-full bg-[#EEF4F8] px-2.5 py-0.5 text-[12.5px] font-semibold text-accent">
                          Obligatoire
                        </span>
                      </div>

                      {/* Title */}
                      <label className="block space-y-2">
                        <span className="text-[15.5px] font-medium text-ink">
                          Titre du tableau <span className="text-[#B42318]">*</span>
                        </span>
                        <input
                          type="text"
                          value={formTitle}
                          onChange={(e) => setFormTitle(e.target.value)}
                          placeholder="Ex : Voiliers au soleil couchant"
                          className="h-[52px] w-full rounded-xl border border-black/15 bg-white px-4 text-[16.5px] text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                        />
                      </label>

                      {/* Series / Room */}
                      <div className="space-y-2.5">
                        <span className="block text-[15.5px] font-medium text-ink">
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
                                className={`flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 text-left text-[15.5px] font-medium transition-all ${
                                  active
                                    ? 'border-accent bg-[#EEF4F8] text-accent ring-1 ring-accent/25'
                                    : 'border-black/10 bg-white text-ink hover:border-black/25 hover:bg-[#FAF9F6]'
                                }`}
                              >
                                <span>{r.name}</span>
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                    active
                                      ? 'border-accent bg-accent text-white'
                                      : 'border-black/20 bg-white'
                                  }`}
                                >
                                  {active && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Medium */}
                      <div className="space-y-2.5">
                        <span className="block text-[15.5px] font-medium text-ink">Technique</span>
                        <div className="flex flex-wrap gap-2">
                          {MEDIUM_PRESETS.map((preset) => {
                            const active = formMedium === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setFormMedium(preset)}
                                className={`min-h-[42px] cursor-pointer rounded-full px-4 text-[14.5px] font-medium transition-all ${
                                  active
                                    ? 'bg-accent text-white shadow-sm'
                                    : 'bg-[#F3F2EE] text-ink hover:bg-[#E7E5DE]'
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
                          className="h-[48px] w-full rounded-xl border border-black/15 bg-white px-4 text-[15.5px] text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                        />
                      </div>

                      {/* Dimensions */}
                      <div className="space-y-2.5">
                        <span className="block text-[15.5px] font-medium text-ink">
                          Dimensions (en centimètres)
                        </span>
                        <div className="flex max-w-[380px] items-end gap-3">
                          <label className="flex-1 space-y-1.5">
                            <span className="text-[13.5px] text-muted">Largeur</span>
                            <div className="relative">
                              <input
                                type="number"
                                inputMode="decimal"
                                min={1}
                                value={formWidthCm}
                                onChange={(e) => setFormWidthCm(e.target.value)}
                                placeholder="80"
                                className="h-[52px] w-full rounded-xl border border-black/15 bg-white pl-4 pr-11 text-[16.5px] tabular-nums text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                              />
                              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted">
                                cm
                              </span>
                            </div>
                          </label>
                          <span className="mb-3.5 text-[18px] font-medium text-muted" aria-hidden="true">
                            ×
                          </span>
                          <label className="flex-1 space-y-1.5">
                            <span className="text-[13.5px] text-muted">Hauteur</span>
                            <div className="relative">
                              <input
                                type="number"
                                inputMode="decimal"
                                min={1}
                                value={formHeightCm}
                                onChange={(e) => setFormHeightCm(e.target.value)}
                                placeholder="100"
                                className="h-[52px] w-full rounded-xl border border-black/15 bg-white pl-4 pr-11 text-[16.5px] tabular-nums text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                              />
                              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted">
                                cm
                              </span>
                            </div>
                          </label>
                        </div>
                        <p className="text-[14px] text-muted">
                          Permet d’accrocher le tableau à sa vraie taille dans la galerie 3D.
                        </p>
                      </div>
                    </div>

                    {/* Card 2: Optional details */}
                    <div className="space-y-6 rounded-2xl bg-white p-6 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06] sm:p-7">
                      <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] pb-4">
                        <h3 className="font-sans text-[18px] font-semibold text-ink">
                          Détails complémentaires
                        </h3>
                        <span className="rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[12.5px] font-medium text-muted">
                          Facultatif
                        </span>
                      </div>

                      <div className="grid gap-6 sm:grid-cols-2">
                        <label className="block space-y-2">
                          <span className="text-[15.5px] font-medium text-ink">Année</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1950}
                            max={2035}
                            value={formYear}
                            onChange={(e) => setFormYear(e.target.value)}
                            placeholder="Ex : 2024"
                            className="h-[52px] w-full rounded-xl border border-black/15 bg-white px-4 text-[16.5px] tabular-nums text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                          />
                        </label>

                        <div className="space-y-2">
                          <span className="block text-[15.5px] font-medium text-ink">
                            Disponibilité
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {AVAILABILITY_OPTIONS.map((opt) => {
                              const active = formAvailability === opt.value;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => setFormAvailability(opt.value)}
                                  className={`min-h-[44px] cursor-pointer rounded-xl border px-3.5 text-[14.5px] font-medium transition-all ${
                                    active
                                      ? 'border-accent bg-accent text-white shadow-sm'
                                      : 'border-black/10 bg-white text-ink hover:border-black/25'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      <label className="block space-y-2">
                        <span className="text-[15.5px] font-medium text-ink">
                          Courte description
                        </span>
                        <textarea
                          rows={3}
                          value={formDescription}
                          onChange={(e) => setFormDescription(e.target.value)}
                          placeholder="Une phrase pour décrire l’œuvre ou son lieu…"
                          className="w-full rounded-xl border border-black/15 bg-white p-4 text-[15.5px] leading-relaxed text-ink outline-none transition-all focus:border-accent focus:ring-4 focus:ring-accent/15"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Sticky live summary sidebar */}
                  <div className="lg:sticky lg:top-6 lg:col-span-4 lg:self-start">
                    <div className="space-y-4 rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06]">
                      <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
                        Aperçu du tableau
                      </p>
                      <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-[#F3F1EC] p-4">
                        {previewSrc ? (
                          <img
                            src={previewSrc}
                            alt={formTitle || 'Aperçu'}
                            className="max-h-full max-w-full object-contain shadow-[0_6px_18px_rgba(17,17,17,0.16)]"
                          />
                        ) : (
                          <span className="text-[15px] text-muted">Aucune photo</span>
                        )}
                      </div>
                      <div className="space-y-1">
                        <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-accent">
                          {getRoomLabel(formRoom)}
                        </p>
                        <p className="text-[18px] font-semibold leading-snug text-ink">
                          {formTitle.trim() || 'Titre du tableau'}
                          {formYear ? <span className="font-normal text-muted">, {formYear}</span> : null}
                        </p>
                        <p className="text-[14px] text-muted">
                          {formMedium || 'Technique'}
                          {previewDims ? ` · ${previewDims}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="min-h-[46px] w-full cursor-pointer rounded-xl bg-[#EEF4F8] text-[15px] font-medium text-accent transition-colors hover:bg-accent hover:text-white"
                      >
                        Modifier ou recadrer la photo
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 — PREVIEW & PUBLISH */}
              {wizardStep === 3 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-sans text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[28px]">
                      Vérifiez avant de mettre en ligne
                    </h2>
                    <p className="mt-1 text-[15.5px] text-muted">
                      Voici comment votre tableau apparaîtra sur le site et dans la galerie 3D.
                    </p>
                  </div>

                  {/* Reassuring summary banner */}
                  <div className="flex items-start gap-3 rounded-2xl border border-[#15803D]/20 bg-[#F0FDF4] px-5 py-4 text-[15px] text-[#14532D]">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
                    <span>
                      Tout est prêt pour <strong>« {formTitle.trim()} »</strong> dans la série <strong>{getRoomLabel(formRoom)}</strong>. Appuyez sur le bouton vert ci-dessous pour publier.
                    </span>
                  </div>

                  <div className="grid gap-6 md:grid-cols-2">
                    {/* Landing page card preview */}
                    <div className="rounded-2xl bg-white p-6 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06]">
                      <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
                        Sur la page d’accueil
                      </p>
                      <div className="mx-auto max-w-[360px]">
                        <div className="flex aspect-square w-full items-center justify-center rounded-xl bg-[#F5F5F3] p-6">
                          {previewSrc && (
                            <img
                              src={previewSrc}
                              alt={formTitle}
                              className={
                                previewRatio >= 1
                                  ? 'max-h-full w-full object-contain shadow-md'
                                  : 'h-full max-w-full object-contain shadow-md'
                              }
                            />
                          )}
                        </div>
                        <p className="mt-4 text-[17px] font-semibold text-ink">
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
                    <div className="flex flex-col rounded-2xl bg-white p-6 shadow-[0_2px_10px_rgba(17,17,17,0.04)] ring-1 ring-black/[0.06]">
                      <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">
                        Dans la galerie 3D (cartel)
                      </p>
                      <div className="flex flex-1 items-center justify-center rounded-xl bg-[#EAE5DC] p-6">
                        <div className="w-full max-w-[340px] rounded-xl bg-white p-6 shadow-md ring-1 ring-black/[0.06]">
                          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                            {getRoomLabel(formRoom)}
                          </p>
                          <h3 className="mt-1.5 font-sans text-[24px] font-semibold leading-tight text-ink">
                            {formTitle}
                            {formYear ? <span className="font-normal text-muted">, {formYear}</span> : null}
                          </h3>
                          <p className="mt-1 text-[14.5px] text-muted">
                            {formMedium}
                            {previewDims ? ` · ${previewDims}` : ''}
                          </p>
                          {formDescription && (
                            <p className="mt-3 text-[14.5px] leading-relaxed text-ink/80">
                              {formDescription}
                            </p>
                          )}
                          {formAvailability && (
                            <p className="mt-3 text-[13.5px] font-semibold text-accent">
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
          <div className="border-t border-black/[0.07] bg-white">
            <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
              <button
                type="button"
                onClick={() => {
                  if (wizardStep === 1) setWizardOpen(false);
                  else setWizardStep((s) => (s - 1) as 1 | 2);
                }}
                className="inline-flex min-h-[50px] cursor-pointer items-center gap-2 rounded-xl border border-black/15 bg-white px-5 text-[15.5px] font-medium text-ink transition-colors hover:bg-[#F7F6F3]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2} />
                <span>{wizardStep === 1 ? 'Annuler' : 'Retour'}</span>
              </button>

              {wizardStep === 1 && (
                <button
                  type="button"
                  disabled={wizardMode === 'add' && !preparedPhoto}
                  onClick={() => setWizardStep(2)}
                  className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 rounded-xl bg-accent px-7 text-[16px] font-medium text-white shadow-sm transition-colors hover:bg-[#16334A] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>Continuer</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </button>
              )}

              {wizardStep === 2 && (
                <button
                  type="button"
                  onClick={() => {
                    if (validateFields()) setWizardStep(3);
                  }}
                  className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 rounded-xl bg-accent px-7 text-[16px] font-medium text-white shadow-sm transition-colors hover:bg-[#16334A]"
                >
                  <span>Voir l’aperçu</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={2} />
                </button>
              )}

              {wizardStep === 3 && (
                <div className="flex flex-wrap items-center gap-3">
                  {wizardMode === 'edit' && (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => handleSaveWizard(false)}
                      className="min-h-[50px] cursor-pointer rounded-xl border border-black/15 bg-white px-5 text-[15px] font-medium text-ink transition-colors hover:bg-[#F7F6F3] disabled:opacity-50"
                    >
                      Garder pour plus tard
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={publishing}
                    onClick={() => handleSaveWizard(true)}
                    className="inline-flex min-h-[52px] cursor-pointer items-center gap-2 rounded-xl bg-[#15803D] px-7 text-[16px] font-medium text-white shadow-sm transition-colors hover:bg-[#166534] disabled:opacity-60"
                  >
                    <Upload className="h-5 w-5" strokeWidth={2} />
                    <span>{publishing ? 'Envoi en cours…' : 'Mettre en ligne maintenant'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation modal with thumbnail */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmer la suppression"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-[0_24px_64px_rgba(17,17,17,0.2)] sm:p-7">
            <div className="flex items-start gap-4">
              {deleteTarget.previewUrl ? (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F3F1EC] p-2">
                  <img
                    src={deleteTarget.previewUrl}
                    alt={deleteTarget.title}
                    className="max-h-full max-w-full object-contain shadow-sm"
                  />
                </div>
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#FEF3F2] text-[#B42318]">
                  <Trash2 className="h-6 w-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted">
                  {getRoomLabel(deleteTarget.room)}
                </p>
                <h2 className="mt-0.5 font-sans text-[22px] font-semibold leading-snug text-ink">
                  Supprimer « {deleteTarget.title} » ?
                </h2>
              </div>
            </div>

            <p className="mt-4 text-[15.5px] leading-relaxed text-muted">
              Ce tableau sera retiré de la page d’accueil et de la galerie 3D après publication. Vous pourrez toujours annuler tant que vous n’avez pas cliqué sur « Publier sur le site ».
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[48px] cursor-pointer rounded-xl border border-black/15 bg-white px-5 text-[15.5px] font-medium text-ink transition-colors hover:bg-[#F7F6F3]"
              >
                Garder ce tableau
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[48px] cursor-pointer rounded-xl bg-[#B42318] px-5 text-[15.5px] font-medium text-white shadow-sm transition-colors hover:bg-[#912018]"
              >
                Oui, supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help modal with 3 numbered visual guide cards */}
      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mode d’emploi rapide"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
        >
          <div className="max-h-[90vh] w-full max-w-[600px] overflow-y-auto rounded-2xl bg-white p-6 shadow-[0_24px_64px_rgba(17,17,17,0.2)] sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-sans text-[24px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                  Mode d’emploi rapide
                </h2>
                <p className="mt-1 text-[15px] text-muted">
                  Tout se fait en quelques clics, sans risque de casser le site.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Fermer l’aide"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F3F2EE] text-ink transition-colors hover:bg-[#E7E5DE]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-3">
              {[
                {
                  num: '1',
                  title: 'Ajouter un tableau',
                  desc: 'Appuyez sur « Ajouter un nouveau tableau », choisissez la photo, ajustez les 4 ronds bleus autour de la toile, remplissez le titre et la série, puis publiez.',
                },
                {
                  num: '2',
                  title: 'Redresser une photo prise de biais',
                  desc: 'Dans l’étape 1, choisissez « Redresser (4 coins) » puis placez chaque rond exactement sur un coin de la toile : elle sera remise bien droite automatiquement.',
                },
                {
                  num: '3',
                  title: 'Modifier, ranger ou supprimer',
                  desc: 'Utilisez les boutons sous chaque tableau. Une fois vos changements terminés, appuyez sur le bouton vert « Publier sur le site » qui apparaît en bas de l’écran.',
                },
              ].map((item) => (
                <div
                  key={item.num}
                  className="flex items-start gap-4 rounded-2xl bg-[#F7F6F3] p-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-semibold text-white">
                    {item.num}
                  </span>
                  <div>
                    <h3 className="font-sans text-[16px] font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-muted">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl border border-accent/15 bg-[#EEF4F8] p-4 text-[14.5px] leading-relaxed text-ink">
              <strong className="font-semibold text-accent">
                Activation gratuite sur Cloudflare Pages :
              </strong>{' '}
              suivez le guide <code className="rounded bg-white px-1.5 py-0.5 text-[13.5px]">docs/CLOUDFLARE-ADMIN.md</code> dans le projet. Il suffit d’y ajouter 4 réglages (mot de passe, jeton GitHub, nom du dépôt et branche) pour activer la mise en ligne automatique en 1 minute.
            </div>

            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="mt-6 min-h-[50px] w-full cursor-pointer rounded-xl bg-accent px-6 text-[16px] font-medium text-white shadow-sm transition-colors hover:bg-[#16334A]"
            >
              J’ai compris
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
