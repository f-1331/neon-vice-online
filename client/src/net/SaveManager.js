// Save Manager — persists player progress (Cash, Story Chapter, Kills, Deaths, Outfit, Graphics)
// to localStorage and supports JSON Export / Import like classic Vice City Save Managers!

import { STORY_CHAPTERS } from '../config/storyMissions.js';
import { PROPERTIES } from '../config/economy.js';

const SAVE_KEY = 'neon_vice_online_save_v2';
const SAVED_SERVERS_KEY = 'neon_vice_saved_servers_v1';
const MAX_STORY_INDEX = STORY_CHAPTERS.length;
const VALID_PROPERTY_IDS = new Set(PROPERTIES.map((p) => p.id));

export const DEFAULT_SAVE = {
  version: 2,
  cash: 500,
  storyIndex: 0,
  kills: 0,
  deaths: 0,
  collectedPackages: [],
  discoveredEggs: [],
  ownedProperties: [],
  stuntsCompleted: 0,
  graphics: 'balanced', // 'low' | 'balanced' | 'high'
  updatedAt: 0,
};

function sanitizeGraphics(value) {
  if (value === 'low' || value === 'balanced' || value === 'high') {
    return value;
  }
  return 'balanced';
}

function sanitizePackages(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string' && /^pkg-\d{2}$/.test(item)) {
      seen.add(item);
      if (seen.size >= 20) break;
    }
  }
  return [...seen];
}

function sanitizeEggs(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean.length > 0 && clean.length <= 48) {
        seen.add(clean);
        if (seen.size >= 20) break;
      }
    }
  }
  return [...seen];
}

function sanitizeProperties(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (VALID_PROPERTY_IDS.has(clean)) {
        seen.add(clean);
      }
    }
  }
  return [...seen];
}

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, collectedPackages: [], discoveredEggs: [], ownedProperties: [] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SAVE,
      cash: Math.max(0, Math.min(999999, Number(parsed.cash) || 500)),
      storyIndex: Math.max(0, Math.min(MAX_STORY_INDEX, Number(parsed.storyIndex) || 0)),
      kills: Math.max(0, Number(parsed.kills) || 0),
      deaths: Math.max(0, Number(parsed.deaths) || 0),
      collectedPackages: sanitizePackages(parsed.collectedPackages),
      discoveredEggs: sanitizeEggs(parsed.discoveredEggs),
      ownedProperties: sanitizeProperties(parsed.ownedProperties),
      stuntsCompleted: Math.max(0, Math.min(9999, Number(parsed.stuntsCompleted) || 0)),
      graphics: sanitizeGraphics(parsed.graphics),
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return { ...DEFAULT_SAVE, collectedPackages: [], discoveredEggs: [], ownedProperties: [] };
  }
}

export function writeSaveData(patch) {
  const current = loadSaveData();
  const next = { ...current, ...patch, updatedAt: Date.now() };
  next.storyIndex = Math.max(0, Math.min(MAX_STORY_INDEX, Number(next.storyIndex) || 0));
  next.cash = Math.max(0, Math.min(999999, Number(next.cash) || 0));
  next.collectedPackages = sanitizePackages(next.collectedPackages);
  next.discoveredEggs = sanitizeEggs(next.discoveredEggs);
  next.ownedProperties = sanitizeProperties(next.ownedProperties);
  next.graphics = sanitizeGraphics(next.graphics);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function resetSaveData() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_SAVE, collectedPackages: [], discoveredEggs: [], ownedProperties: [] };
}

export function loadSavedServers() {
  try {
    const raw = localStorage.getItem(SAVED_SERVERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && typeof s.roomName === 'string' && s.roomName.trim().length >= 2)
      .slice(0, 6);
  } catch {
    return [];
  }
}

export function saveServerProfile({
  roomName,
  isPrivate = false,
  maxPlayers = 12,
  missionMode = 'coop',
  storyIndex = 0,
}) {
  const cleanName = String(roomName || 'Ocean Drive Cruisers').trim().slice(0, 32);
  const entry = {
    id: `srv-${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    roomName: cleanName,
    isPrivate: Boolean(isPrivate),
    maxPlayers: Math.max(2, Math.min(20, Number(maxPlayers) || 12)),
    missionMode: missionMode === 'individual' ? 'individual' : 'coop',
    storyIndex: Math.max(0, Math.min(MAX_STORY_INDEX, Number(storyIndex) || 0)),
    savedAt: Date.now(),
  };
  const existing = loadSavedServers().filter((s) => s.id !== entry.id);
  const next = [entry, ...existing].slice(0, 6);
  try {
    localStorage.setItem(SAVED_SERVERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function deleteSavedServer(id) {
  const next = loadSavedServers().filter((s) => s.id !== id);
  try {
    localStorage.setItem(SAVED_SERVERS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function exportSaveJson() {
  const data = loadSaveData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'neon-vice-save.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importSaveJson(text) {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid save file.');
  return writeSaveData({
    cash: Number(parsed.cash) || 500,
    storyIndex: Math.max(0, Math.min(MAX_STORY_INDEX, Number(parsed.storyIndex) || 0)),
    kills: Number(parsed.kills) || 0,
    deaths: Number(parsed.deaths) || 0,
    collectedPackages: sanitizePackages(parsed.collectedPackages),
    discoveredEggs: sanitizeEggs(parsed.discoveredEggs),
    ownedProperties: sanitizeProperties(parsed.ownedProperties),
    stuntsCompleted: Math.max(0, Math.min(9999, Number(parsed.stuntsCompleted) || 0)),
    graphics: sanitizeGraphics(parsed.graphics),
  });
}
