import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  ClipboardCopy,
  Download,
  Film,
  Image as ImageIcon,
  Lightbulb,
  ListChecks,
  RefreshCw,
  Send,
  ThumbsUp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'neon_vice_feedback_v1';
const VOTES_STORAGE_KEY = 'neon_vice_feedback_votes_v1';
const MAX_LOCAL_ENTRIES = 50;
const MAX_IMAGES = 3;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const MAX_THUMB_CHARS = 180_000;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);

const BUG_CATEGORIES = [
  'Physics & Fences',
  'Swimming & Water',
  'Vehicles & Flying',
  '3D Graphics & Buildings',
  'Economy & Shop',
  'Multiplayer & Sync',
  'Missions & AI',
  'Other',
];

const SEVERITY_OPTIONS = [
  { id: 'low', label: 'Low', ring: 'border-cyan-400 text-cyan-200 bg-cyan-500/20' },
  { id: 'medium', label: 'Medium', ring: 'border-[#ffd84d] text-[#ffd84d] bg-amber-400/20' },
  { id: 'high', label: 'High', ring: 'border-orange-400 text-orange-200 bg-orange-500/25' },
  { id: 'critical', label: 'Critical', ring: 'border-rose-400 text-rose-200 bg-rose-500/25' },
];

const SUGGESTION_CATEGORIES = [
  'New Vehicles',
  'New Map Zones',
  'Clothes / Hair / Shop',
  'Missions & Side Jobs',
  'Gameplay & Physics',
  'Multiplayer Features',
];

function loadLocalEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalEntries(list) {
  const trimmed = list.slice(0, MAX_LOCAL_ENTRIES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Fallback if thumbnails exceed localStorage quota: strip inline thumbnails on older entries
    try {
      const compact = trimmed.map((entry, idx) =>
        idx < 5
          ? entry
          : {
              ...entry,
              attachments: (entry.attachments || []).map(({ dataUrl, ...rest }) => rest),
            }
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failure cleanly
    }
  }
}

function loadVotedIds() {
  try {
    const raw = localStorage.getItem(VOTES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveVotedIds(set) {
  try {
    localStorage.setItem(VOTES_STORAGE_KEY, JSON.stringify([...set].slice(-200)));
  } catch {
    // Ignore storage errors
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function compressCanvasToJpeg(canvas, width, height) {
  const offscreen = document.createElement('canvas');
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(canvas, 0, 0, width, height);

  let quality = 0.78;
  let dataUrl = offscreen.toDataURL('image/jpeg', quality);
  while (dataUrl.length > MAX_THUMB_CHARS && quality > 0.35) {
    quality -= 0.12;
    dataUrl = offscreen.toDataURL('image/jpeg', quality);
  }
  return dataUrl.length <= 220_000 ? dataUrl : null;
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round((img.width || 1) * scale));
        const targetH = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const dataUrl = compressCanvasToJpeg(canvas, targetW, targetH);
        resolve({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'image',
          name: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          dataUrl,
        });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not decode ${file.name}`));
    };
    img.src = objectUrl;
  });
}

function captureVideoThumbnail(objectUrl) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    const finish = (dataUrl = null) => {
      if (settled) return;
      settled = true;
      video.removeAttribute('src');
      video.load();
      resolve(dataUrl);
    };

    const timer = setTimeout(() => finish(null), 4000);

    const drawFrame = () => {
      try {
        if (!video.videoWidth || !video.videoHeight) {
          clearTimeout(timer);
          finish(null);
          return;
        }
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
        const targetW = Math.max(1, Math.round(video.videoWidth * scale));
        const targetH = Math.max(1, Math.round(video.videoHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          clearTimeout(timer);
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, targetW, targetH);
        const dataUrl = compressCanvasToJpeg(canvas, targetW, targetH);
        clearTimeout(timer);
        finish(dataUrl);
      } catch {
        clearTimeout(timer);
        finish(null);
      }
    };

    video.onloadeddata = () => {
      if (video.duration && Number.isFinite(video.duration) && video.duration > 0.35) {
        video.currentTime = Math.min(0.4, video.duration * 0.25);
      } else {
        drawFrame();
      }
    };
    video.onseeked = drawFrame;
    video.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    video.src = objectUrl;
  });
}

function formatEntryMarkdown(entry) {
  const tag = entry.kind === 'bug' ? 'BUG REPORT' : 'FEATURE IDEA';
  const sev = entry.kind === 'bug' && entry.severity ? ` | Severity: ${entry.severity.toUpperCase()}` : '';
  const lines = [
    `### [${tag}] ${entry.title}`,
    `- **Category:** ${entry.category}${sev}`,
    `- **Author:** ${entry.nickname || 'Player'} | **Votes:** ${entry.votes ?? 1} | **Date:** ${new Date(entry.createdAt || Date.now()).toISOString()}`,
    '',
    entry.description,
  ];
  if (entry.diagnostics) {
    const d = entry.diagnostics;
    const parts = [
      d.district ? `District: ${d.district}` : null,
      d.x != null && d.z != null ? `Coords: (${d.x}, ${d.y ?? 0}, ${d.z})` : null,
      d.fps != null ? `FPS: ${d.fps}` : null,
      d.vehicle ? `Vehicle: ${d.vehicle}` : null,
      d.version ? `Version: ${d.version}` : null,
    ].filter(Boolean);
    if (parts.length > 0) {
      lines.push('', `- **Diagnostics:** ${parts.join(' | ')}`);
    }
  }
  if (entry.attachments?.length) {
    lines.push(
      '',
      `- **Attachments (${entry.attachments.length}):** ${entry.attachments
        .map((a) => `${a.name} (${a.mimeType}, ${formatBytes(a.sizeBytes)})`)
        .join(', ')}`
    );
  }
  return lines.join('\n');
}

function triggerJsonDownload(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function FeedbackModal({
  nickname = 'Player',
  diagnostics = null,
  initialTab = 'bug',
  onClose,
}) {
  const safeInitial =
    initialTab === 'suggestion' || initialTab === 'submitted' ? initialTab : 'bug';
  const [activeTab, setActiveTab] = useState(safeInitial);

  // Shared form fields
  const [bugCategory, setBugCategory] = useState(BUG_CATEGORIES[0]);
  const [severity, setSeverity] = useState('medium');
  const [suggestionCategory, setSuggestionCategory] = useState(SUGGESTION_CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachDiagnostics, setAttachDiagnostics] = useState(Boolean(diagnostics));

  // Media attachments
  const [images, setImages] = useState([]);
  const [videoClip, setVideoClip] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(false);

  // Submission & history state
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState({ text: '', ok: true });
  const [entries, setEntries] = useState(() => loadLocalEntries());
  const [votedIds, setVotedIds] = useState(() => loadVotedIds());
  const [filterKind, setFilterKind] = useState('all');
  const [loadingList, setLoadingList] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const activeVideoUrlRef = useRef(null);

  const revokeActiveVideoUrl = useCallback(() => {
    if (activeVideoUrlRef.current) {
      URL.revokeObjectURL(activeVideoUrlRef.current);
      activeVideoUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => revokeActiveVideoUrl();
  }, [revokeActiveVideoUrl]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const fetchAndMergeEntries = useCallback(async () => {
    setLoadingList(true);
    const localList = loadLocalEntries();
    try {
      const res = await fetch('/api/feedback', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data?.ok && Array.isArray(data.entries)) {
        const mergedMap = new Map();
        for (const item of data.entries) {
          if (item?.id) mergedMap.set(item.id, item);
        }
        for (const item of localList) {
          if (item?.id && !mergedMap.has(item.id)) {
            mergedMap.set(item.id, item);
          }
        }
        const merged = [...mergedMap.values()].sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
        setEntries(merged);
        saveLocalEntries(merged);
      } else {
        setEntries(localList);
      }
    } catch {
      setEntries(localList);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'submitted') {
      fetchAndMergeEntries();
    }
  }, [activeTab, fetchAndMergeEntries]);

  const handleImagePick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const slotsLeft = MAX_IMAGES - images.length;
    if (slotsLeft <= 0) {
      setNotice({ text: `Maximum ${MAX_IMAGES} screenshots allowed.`, ok: false });
      return;
    }

    setMediaBusy(true);
    setNotice({ text: '', ok: true });
    const nextImages = [];

    for (const file of files.slice(0, slotsLeft)) {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setNotice({
          text: `${file.name}: Only PNG, JPEG, or WebP images are supported.`,
          ok: false,
        });
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setNotice({ text: `${file.name}: Image exceeds 15 MB limit.`, ok: false });
        continue;
      }
      try {
        const compressed = await compressImageFile(file);
        nextImages.push(compressed);
      } catch {
        setNotice({ text: `Could not process ${file.name}.`, ok: false });
      }
    }

    if (nextImages.length > 0) {
      setImages((prev) => [...prev, ...nextImages].slice(0, MAX_IMAGES));
    }
    setMediaBusy(false);
  };

  const handleVideoPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      setNotice({
        text: 'Video must be MP4 (video/mp4) or WebM (video/webm).',
        ok: false,
      });
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setNotice({
        text: `Video clip is ${formatBytes(file.size)} — max allowed size is 30 MB.`,
        ok: false,
      });
      return;
    }

    setMediaBusy(true);
    setNotice({ text: '', ok: true });
    revokeActiveVideoUrl();

    const previewUrl = URL.createObjectURL(file);
    activeVideoUrlRef.current = previewUrl;
    const thumbDataUrl = await captureVideoThumbnail(previewUrl);

    setVideoClip({
      kind: 'video',
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      previewUrl,
      dataUrl: thumbDataUrl,
    });
    setMediaBusy(false);
  };

  const removeImage = (id) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const removeVideo = () => {
    revokeActiveVideoUrl();
    setVideoClip(null);
  };

  const buildCurrentPayload = (kind) => {
    const attachments = [
      ...images.map((img) => ({
        kind: 'image',
        name: img.name,
        mimeType: img.mimeType,
        sizeBytes: img.sizeBytes,
        ...(img.dataUrl ? { dataUrl: img.dataUrl } : {}),
      })),
      ...(videoClip
        ? [
            {
              kind: 'video',
              name: videoClip.name,
              mimeType: videoClip.mimeType,
              sizeBytes: videoClip.sizeBytes,
              ...(videoClip.dataUrl ? { dataUrl: videoClip.dataUrl } : {}),
            },
          ]
        : []),
    ];

    return {
      kind,
      category: kind === 'bug' ? bugCategory : suggestionCategory,
      ...(kind === 'bug' ? { severity } : {}),
      title: title.trim(),
      description: description.trim(),
      nickname: (nickname || 'Player').trim().slice(0, 24) || 'Player',
      diagnostics: attachDiagnostics && diagnostics ? diagnostics : null,
      attachments,
    };
  };

  const handleExportDraftBundle = () => {
    const kind = activeTab === 'suggestion' ? 'suggestion' : 'bug';
    const payload = buildCurrentPayload(kind);
    const bundle = {
      exportedAt: new Date().toISOString(),
      app: 'Neon Vice Online',
      report: {
        ...payload,
        title: payload.title || '(Draft Report)',
        description: payload.description || '(No description yet)',
      },
    };
    triggerJsonDownload(`neon-vice-${kind}-bundle-${Date.now()}.json`, bundle);
    setNotice({ text: 'Exported report bundle JSON with diagnostics & thumbnails!', ok: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const kind = activeTab === 'suggestion' ? 'suggestion' : 'bug';
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();

    if (cleanTitle.length < 3 || cleanTitle.length > 100) {
      setNotice({ text: 'Title must be between 3 and 100 characters.', ok: false });
      return;
    }
    if (cleanDesc.length < 5 || cleanDesc.length > 2000) {
      setNotice({ text: 'Description must be between 5 and 2000 characters.', ok: false });
      return;
    }

    setSubmitting(true);
    setNotice({ text: '', ok: true });
    const payload = buildCurrentPayload(kind);

    let savedEntry = {
      id: `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
      severity: kind === 'bug' ? severity : null,
      votes: 1,
      createdAt: Date.now(),
      localOnly: true,
    };

    let syncedToServer = false;
    let serverError = '';

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && data.entry) {
        savedEntry = data.entry;
        syncedToServer = true;
      } else if (res.status === 400 || res.status === 429) {
        serverError = data?.error || 'Server rejected submission.';
      }
    } catch {
      // Offline or Vite dev server without /api serverless route
    }

    if (serverError) {
      setSubmitting(false);
      setNotice({ text: serverError, ok: false });
      return;
    }

    const updated = [savedEntry, ...loadLocalEntries().filter((item) => item.id !== savedEntry.id)];
    saveLocalEntries(updated);
    setEntries(updated);

    const nextVotes = new Set(votedIds);
    nextVotes.add(savedEntry.id);
    setVotedIds(nextVotes);
    saveVotedIds(nextVotes);

    setTitle('');
    setDescription('');
    setImages([]);
    removeVideo();
    setSubmitting(false);
    setNotice({
      text: syncedToServer
        ? `${kind === 'bug' ? 'Bug report' : 'Suggestion'} submitted to Neon Vice HQ!`
        : `${kind === 'bug' ? 'Bug report' : 'Suggestion'} saved locally (exportable in Submitted tab).`,
      ok: true,
    });
  };

  const handleUpvote = async (entry) => {
    if (!entry?.id || votedIds.has(entry.id)) return;
    const nextVotes = new Set(votedIds);
    nextVotes.add(entry.id);
    setVotedIds(nextVotes);
    saveVotedIds(nextVotes);

    const nextEntries = entries.map((item) =>
      item.id === entry.id ? { ...item, votes: (item.votes || 1) + 1 } : item
    );
    setEntries(nextEntries);
    saveLocalEntries(nextEntries);

    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upvote', id: entry.id }),
      });
    } catch {
      // Local upvote already recorded
    }
  };

  const handleCopyMarkdown = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      setNotice({ text: 'Clipboard permission denied in this browser.', ok: false });
    }
  };

  const filteredEntries = useMemo(() => {
    if (filterKind === 'all') return entries;
    return entries.filter((e) => e.kind === filterKind);
  }, [entries, filterKind]);

  const diagnosticsSummary = useMemo(() => {
    if (!diagnostics) return null;
    const items = [];
    if (diagnostics.district) items.push(diagnostics.district);
    if (diagnostics.x != null && diagnostics.z != null) {
      items.push(`XYZ ${Math.round(diagnostics.x)},${Math.round(diagnostics.y ?? 0)},${Math.round(diagnostics.z)}`);
    }
    if (diagnostics.fps != null) items.push(`${Math.round(diagnostics.fps)} FPS`);
    if (diagnostics.vehicle) items.push(diagnostics.vehicle);
    if (diagnostics.version) items.push(`v${diagnostics.version}`);
    return items;
  }, [diagnostics]);

  const isFormTab = activeTab === 'bug' || activeTab === 'suggestion';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 pointer-events-auto">
      <div
        className="w-full max-w-3xl rounded-2xl border-2 border-[#ff2a85]/60 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(90deg, rgba(255, 42, 133, 0.24) 0%, rgba(124, 42, 232, 0.18) 50%, rgba(0, 240, 255, 0.18) 100%)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#ff2a85]/20 border border-[#ff5fa2]/60 flex items-center justify-center text-[#ffd84d] shrink-0">
              {activeTab === 'suggestion' ? (
                <Lightbulb className="w-5 h-5 text-[#ffd84d]" />
              ) : activeTab === 'submitted' ? (
                <ListChecks className="w-5 h-5 text-[#00f0ff]" />
              ) : (
                <Bug className="w-5 h-5 text-[#ff5fa2]" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-black uppercase tracking-wider text-white truncate">
                Vice City Feedback &amp; Bug Desk
              </h2>
              <p className="text-[11px] text-white/70 truncate">
                Report issues with screenshots/video clips or pitch new 1986 ideas &bull; Pilot:{' '}
                <span className="text-[#00f0ff] font-semibold">{nickname || 'Player'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition"
            aria-label="Close Feedback Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Switcher */}
        <div
          className="px-5 py-2.5 border-b border-white/10 grid grid-cols-3 gap-2"
          style={{ backgroundColor: 'rgba(8, 5, 20, 0.85)' }}
        >
          {[
            {
              id: 'bug',
              label: '🐛 BUG REPORT',
              activeCls: 'bg-[#ff2a85]/25 border-[#ff5fa2] text-pink-100 shadow-lg',
            },
            {
              id: 'suggestion',
              label: '💡 SUGGESTIONS',
              activeCls: 'bg-amber-400/20 border-[#ffd84d] text-[#ffd84d] shadow-lg',
            },
            {
              id: 'submitted',
              label: `📋 SUBMITTED (${entries.length})`,
              activeCls: 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#80ecff] shadow-lg',
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setNotice({ text: '', ok: true });
              }}
              className={`px-3 py-2 rounded-xl font-display text-[11px] font-bold uppercase tracking-wider border transition truncate ${
                activeTab === tab.id
                  ? tab.activeCls
                  : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/25'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {notice.text && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                notice.ok
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-rose-500/20 border-rose-400/60 text-rose-200'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice({ text: '', ok: true })}
                className="p-0.5 hover:bg-white/10 rounded"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isFormTab ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Live Game Diagnostics Badge */}
              {diagnosticsSummary && diagnosticsSummary.length > 0 && (
                <div
                  className="rounded-xl border border-[#00f0ff]/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: 'rgba(6, 22, 34, 0.75)' }}
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-display font-bold uppercase tracking-wider text-[#00f0ff]">
                      Live Diagnostics
                    </span>
                    {diagnosticsSummary.map((item) => (
                      <span
                        key={item}
                        className="px-2 py-0.5 rounded-md bg-black/50 border border-white/10 font-mono text-[10px] text-cyan-100"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-white/75 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={attachDiagnostics}
                      onChange={(e) => setAttachDiagnostics(e.target.checked)}
                      className="accent-[#00f0ff]"
                    />
                    Attach to report
                  </label>
                </div>
              )}

              {/* Bug Category + Severity OR Suggestion Category Pills */}
              {activeTab === 'bug' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-display uppercase tracking-wider text-white/70 mb-1.5">
                      Bug Category
                    </label>
                    <select
                      value={bugCategory}
                      onChange={(e) => setBugCategory(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-[#ff5fa2] focus:outline-none text-xs text-white"
                    >
                      {BUG_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} className="bg-[#120b24] text-white">
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-display uppercase tracking-wider text-white/70 mb-1.5">
                      Severity Level
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SEVERITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSeverity(opt.id)}
                          className={`py-2 px-1.5 rounded-xl border text-[11px] font-display font-bold uppercase tracking-wide transition ${
                            severity === opt.id
                              ? opt.ring
                              : 'bg-black/40 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-display uppercase tracking-wider text-white/70 mb-1.5">
                    Feature Category
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTION_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSuggestionCategory(cat)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
                          suggestionCategory === cat
                            ? 'bg-amber-400/20 border-[#ffd84d] text-[#ffd84d]'
                            : 'bg-black/40 border-white/10 text-white/65 hover:text-white hover:border-white/25'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Title */}
              <div>
                <div className="flex justify-between text-[11px] font-display uppercase tracking-wider text-white/70 mb-1.5">
                  <span>{activeTab === 'bug' ? 'Bug Summary Title' : 'Feature Idea Title'}</span>
                  <span className="font-mono text-white/45">{title.trim().length}/100</span>
                </div>
                <input
                  type="text"
                  value={title}
                  maxLength={100}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    activeTab === 'bug'
                      ? 'e.g. Cheetah clips through Ocean Beach railing at high speed'
                      : 'e.g. Add Vice City Neon Yacht Party & Boat Races'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/15 focus:border-[#00f0ff] focus:outline-none text-sm text-white placeholder-white/30"
                />
              </div>

              {/* Description */}
              <div>
                <div className="flex justify-between text-[11px] font-display uppercase tracking-wider text-white/70 mb-1.5">
                  <span>
                    {activeTab === 'bug'
                      ? 'Steps to Reproduce & Details'
                      : 'Detailed Pitch & Gameplay Impact'}
                  </span>
                  <span className="font-mono text-white/45">{description.trim().length}/2000</span>
                </div>
                <textarea
                  rows={4}
                  value={description}
                  maxLength={2000}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    activeTab === 'bug'
                      ? 'Describe what happened, where on the map it occurred, and what you expected...'
                      : 'Describe how this feature should look, sound, and play in 1986 Vice City...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/15 focus:border-[#00f0ff] focus:outline-none text-sm text-white placeholder-white/30 resize-y"
                />
              </div>

              {/* Shared Screenshot + Video Clip Uploader */}
              <div
                className="rounded-xl border border-white/10 p-3.5 space-y-3"
                style={{ backgroundColor: 'rgba(8, 5, 20, 0.75)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[#80ecff]">
                    {activeTab === 'bug'
                      ? 'Evidence Attachments (Screenshots & Video Clip)'
                      : 'Optional Inspiration Media (Images / Video Clip)'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={mediaBusy || images.length >= MAX_IMAGES}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/50 text-[#80ecff] text-xs font-semibold disabled:opacity-40 transition"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      Add Screenshots ({images.length}/{MAX_IMAGES})
                    </button>
                    <button
                      type="button"
                      disabled={mediaBusy}
                      onClick={() => videoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ff2a85]/15 hover:bg-[#ff2a85]/25 border border-[#ff5fa2]/50 text-pink-200 text-xs font-semibold disabled:opacity-40 transition"
                    >
                      <Film className="w-3.5 h-3.5" />
                      {videoClip ? 'Replace Video (30MB max)' : 'Attach Video (MP4/WebM)'}
                    </button>
                  </div>
                </div>

                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="hidden"
                  onChange={handleImagePick}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={handleVideoPick}
                />

                {images.length === 0 && !videoClip && (
                  <p className="text-[11px] text-white/50 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-white/40 shrink-0" />
                    PNG/JPEG/WebP screenshots are auto-compressed (&le;640px). MP4/WebM clips (up to 30 MB) preview live with a captured frame thumbnail.
                  </p>
                )}

                {images.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="relative rounded-xl overflow-hidden border border-white/15 bg-black/60"
                      >
                        {img.dataUrl && (
                          <img
                            src={img.dataUrl}
                            alt={img.name}
                            className="w-full h-24 object-cover"
                          />
                        )}
                        <div className="px-2 py-1.5 flex items-center justify-between gap-1 text-[10px] text-white/75">
                          <span className="truncate">{img.name}</span>
                          <span className="font-mono text-cyan-300 shrink-0">
                            {formatBytes(img.sizeBytes)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeImage(img.id)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/80 hover:bg-rose-600 text-white border border-white/20 transition"
                          aria-label={`Remove ${img.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {videoClip && (
                  <div className="rounded-xl border border-[#ff5fa2]/45 bg-black/65 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Film className="w-4 h-4 text-[#ff5fa2] shrink-0" />
                        <span className="font-semibold text-white truncate">{videoClip.name}</span>
                        <span className="font-mono text-[11px] text-[#ffd84d] shrink-0">
                          {formatBytes(videoClip.sizeBytes)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={removeVideo}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-[11px]"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                    <video
                      src={videoClip.previewUrl}
                      controls
                      muted
                      className="w-full max-h-52 rounded-lg bg-black border border-white/10"
                    />
                  </div>
                )}
              </div>

              {/* Actions Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportDraftBundle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white/90 transition"
                >
                  <Download className="w-4 h-4 text-[#00f0ff]" />
                  Export Report Bundle
                </button>

                <button
                  type="submit"
                  disabled={submitting || mediaBusy}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-display text-xs font-black uppercase tracking-wider transition disabled:opacity-45 ${
                    activeTab === 'bug'
                      ? 'bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] text-white'
                      : 'bg-gradient-to-r from-[#ffd84d] to-emerald-400 hover:from-[#ffe27a] hover:to-emerald-300 text-slate-950'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting
                    ? 'Sending...'
                    : activeTab === 'bug'
                    ? 'Submit Bug Report'
                    : 'Submit Feature Idea'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'bug', label: 'Bugs' },
                    { id: 'suggestion', label: 'Ideas' },
                  ].map((flt) => (
                    <button
                      key={flt.id}
                      type="button"
                      onClick={() => setFilterKind(flt.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-display font-bold uppercase tracking-wider transition ${
                        filterKind === flt.id
                          ? 'bg-[#00f0ff]/20 border-[#00f0ff] text-[#80ecff]'
                          : 'bg-black/40 border-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      {flt.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={fetchAndMergeEntries}
                    disabled={loadingList}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs text-white/80 disabled:opacity-45"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    disabled={filteredEntries.length === 0}
                    onClick={() =>
                      handleCopyMarkdown(
                        filteredEntries.map(formatEntryMarkdown).join('\n\n---\n\n'),
                        'all'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00f0ff]/15 hover:bg-[#00f0ff]/25 border border-[#00f0ff]/40 text-xs text-[#80ecff] disabled:opacity-40"
                  >
                    {copiedId === 'all' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <ClipboardCopy className="w-3.5 h-3.5" />
                    )}
                    {copiedId === 'all' ? 'Copied MD' : 'Copy MD'}
                  </button>
                  <button
                    type="button"
                    disabled={filteredEntries.length === 0}
                    onClick={() =>
                      triggerJsonDownload(`neon-vice-feedback-${Date.now()}.json`, filteredEntries)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-[#ffd84d]/40 text-xs text-[#ffd84d] disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JSON
                  </button>
                </div>
              </div>

              {filteredEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-black/35 py-10 px-4 text-center space-y-1.5">
                  <AlertTriangle className="w-7 h-7 mx-auto text-[#ffd84d]/75" />
                  <p className="text-sm font-semibold text-white/90">No feedback entries yet</p>
                  <p className="text-xs text-white/55">
                    Submit a bug report or feature idea in the tabs above to see it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredEntries.map((entry) => {
                    const voted = votedIds.has(entry.id);
                    const isBug = entry.kind === 'bug';
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-white/10 p-3.5 space-y-2"
                        style={{ backgroundColor: 'rgba(6, 4, 16, 0.78)' }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-display font-black uppercase tracking-wider border ${
                                  isBug
                                    ? 'bg-[#ff2a85]/20 border-[#ff5fa2]/50 text-pink-200'
                                    : 'bg-amber-400/20 border-[#ffd84d]/50 text-[#ffd84d]'
                                }`}
                              >
                                {isBug ? 'BUG' : 'IDEA'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-white/75">
                                {entry.category}
                              </span>
                              {isBug && entry.severity && (
                                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-[10px] font-mono uppercase text-rose-200">
                                  {entry.severity}
                                </span>
                              )}
                              <span className="text-[10px] font-mono text-white/50">
                                by {entry.nickname || 'Player'}
                              </span>
                            </div>
                            <h4 className="font-display text-sm font-bold text-white">
                              {entry.title}
                            </h4>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleUpvote(entry)}
                              disabled={voted}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold transition ${
                                voted
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                  : 'bg-white/5 hover:bg-white/15 border-white/15 text-white/80'
                              }`}
                              title={voted ? 'Already upvoted' : 'Upvote'}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              {entry.votes ?? 1}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyMarkdown(formatEntryMarkdown(entry), entry.id)
                              }
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-white/75 hover:text-white transition"
                              title="Copy Markdown report"
                            >
                              {copiedId === entry.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                              ) : (
                                <ClipboardCopy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-white/75 whitespace-pre-wrap leading-relaxed">
                          {entry.description}
                        </p>

                        {entry.attachments?.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {entry.attachments.map((att, idx) => (
                              <div
                                key={`${att.name}-${idx}`}
                                className="flex items-center gap-2 rounded-lg bg-black/50 border border-white/10 p-1.5"
                              >
                                {att.dataUrl && (
                                  <img
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="w-12 h-9 object-cover rounded"
                                  />
                                )}
                                <div className="text-[10px] pr-1">
                                  <div className="text-white/90 truncate max-w-[140px]">
                                    {att.kind === 'video' ? '🎬 ' : '🖼️ '}
                                    {att.name}
                                  </div>
                                  <div className="font-mono text-white/50">
                                    {formatBytes(att.sizeBytes)}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
