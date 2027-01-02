// Save Manager — persists player progress (Cash, Story Chapter, Kills, Deaths, Outfit, Graphics)
// to localStorage and supports JSON Export / Import like classic Solmar Save Managers!

import { STORY_CHAPTERS } from '../config/storyMissions.js';
import { VEHICLE_SPECS } from '../config/vehicleSpecs.js';
import {
  ACCESSORIES_SHOP,
  DESIGNER_OUTFITS_SHOP,
  HAIR_COLORS_SHOP,
  HAIR_STYLES_SHOP,
  PLAYER_PERKS_SHOP,
  PROPERTIES,
} from '../config/economy.js';

const SAVE_KEY = 'neon_vice_online_save_v2';
const SAVED_SERVERS_KEY = 'neon_vice_saved_servers_v1';
const MAX_STORY_INDEX = Math.max(8, STORY_CHAPTERS.length);
const VALID_PROPERTY_IDS = new Set(PROPERTIES.map((p) => p.id));
const VALID_WEAPON_IDS = new Set(['fists', 'pistol', 'smg', 'shotgun', 'rpg', 'sniper']);
const VALID_OUTFIT_IDS = new Set(DESIGNER_OUTFITS_SHOP.map((o) => o.outfitId));
const VALID_PERK_IDS = new Set(PLAYER_PERKS_SHOP.map((p) => p.id));
const VALID_HAIR_STYLES = new Set(HAIR_STYLES_SHOP.map((h) => h.hairStyle));
const VALID_HAIR_COLORS = new Set(HAIR_COLORS_SHOP.map((c) => c.hairColor.toLowerCase()));
const VALID_ACCESSORIES = new Set(ACCESSORIES_SHOP.map((a) => a.accessoryId));

export const DEFAULT_SAVE = {
  version: 2,
  cash: 0,
  storyIndex: 0,
  kills: 0,
  deaths: 0,
  outfit: 'tommy-hawaiian',
  hairStyle: 'pompadour',
  hairColor: null,
  accessory: 'aviators',
  collectedPackages: [],
  discoveredEggs: [],
  completedChapters: [],
  completedRampages: [],
  ownedProperties: [],
  ownedWeapons: ['fists'],
  ownedOutfits: ['tommy-hawaiian'],
  ownedHairStyles: ['pompadour'],
  ownedAccessories: ['aviators', 'none'],
  ownedPerks: [],
  ownedVehicles: [],
  stuntsCompleted: 0,
  graphics: 'balanced', // 'low' | 'balanced' | 'high'
  updatedAt: 0,
};

function sanitizeCash(value) {
  if (value === null || value === undefined || value === '') return 0;
  return Number.isFinite(Number(value))
    ? Math.max(0, Math.min(999999, Math.round(Number(value))))
    : 0;
}

function sanitizeStoryIndex(value) {
  return Number.isFinite(Number(value))
    ? Math.max(0, Math.min(MAX_STORY_INDEX, Math.round(Number(value))))
    : 0;
}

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
      if (seen.size >= 30) break;
    }
  }
  return [...seen];
}

// Vehicles the player paid for or upgraded, with where they are parked
function sanitizeVehicles(list) {
  if (!Array.isArray(list)) return [];
  const color = (c, fallback) => (/^#[0-9a-f]{6}$/i.test(c) ? c : fallback);
  return list
    .filter((v) => v && typeof v.id === 'string' && Object.hasOwn(VEHICLE_SPECS, v.model))
    .filter((v) => [v.x, v.z, v.yaw].every(Number.isFinite))
    .slice(-24)
    .map((v) => ({
      id: v.id.slice(0, 48),
      model: v.model,
      name: String(v.name || VEHICLE_SPECS[v.model].name || v.model).slice(0, 40),
      color: color(v.color, '#ff2a85'),
      neon: color(v.neon, '#00f0ff'),
      x: v.x,
      z: v.z,
      yaw: v.yaw,
      armored: Boolean(v.armored),
      turbo: Boolean(v.turbo),
      bulletproofTires: Boolean(v.bulletproofTires),
      customUnderglow: Boolean(v.customUnderglow),
    }));
}

function sanitizeIdList(list, maxLen = 20) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean.length > 0 && clean.length <= 48) {
        seen.add(clean);
        if (seen.size >= maxLen) break;
      }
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

function sanitizeWeapons(list) {
  const seen = new Set(['fists']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (VALID_WEAPON_IDS.has(clean)) {
          seen.add(clean);
        }
      }
    }
  }
  return [...seen];
}

function sanitizeOwnedOutfits(list) {
  const seen = new Set(['tommy-hawaiian']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (VALID_OUTFIT_IDS.has(clean)) {
          seen.add(clean);
        }
      }
    }
  }
  return [...seen];
}

function sanitizeOwnedPerks(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  for (const item of list) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (VALID_PERK_IDS.has(clean)) {
        seen.add(clean);
      }
    }
  }
  return [...seen];
}

function sanitizeOutfit(value) {
  if (typeof value === 'string') {
    const clean = value.trim();
    if (VALID_OUTFIT_IDS.has(clean)) return clean;
  }
  return 'tommy-hawaiian';
}

function sanitizeHairStyle(value) {
  if (typeof value === 'string') {
    const clean = value.trim();
    if (VALID_HAIR_STYLES.has(clean)) return clean;
  }
  return 'pompadour';
}

function sanitizeHairColor(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'string') {
    const clean = value.trim().toLowerCase();
    if (VALID_HAIR_COLORS.has(clean)) return clean;
  }
  return null;
}

function sanitizeAccessory(value) {
  if (typeof value === 'string') {
    const clean = value.trim();
    if (VALID_ACCESSORIES.has(clean)) return clean;
  }
  return 'aviators';
}

function sanitizeOwnedHairStyles(list) {
  const seen = new Set(['pompadour']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (VALID_HAIR_STYLES.has(clean)) {
          seen.add(clean);
        }
      }
    }
  }
  return [...seen];
}

function sanitizeOwnedAccessories(list) {
  const seen = new Set(['aviators', 'none']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (VALID_ACCESSORIES.has(clean)) {
          seen.add(clean);
        }
      }
    }
  }
  return [...seen];
}

function cloneDefaultSave() {
  return {
    ...DEFAULT_SAVE,
    collectedPackages: [],
    discoveredEggs: [],
    completedChapters: [],
    completedRampages: [],
    ownedProperties: [],
    ownedWeapons: ['fists'],
    ownedOutfits: ['tommy-hawaiian'],
    ownedHairStyles: ['pompadour'],
    ownedAccessories: ['aviators', 'none'],
    ownedPerks: [],
  };
}

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return cloneDefaultSave();
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SAVE,
      cash: sanitizeCash(parsed.cash),
      storyIndex: sanitizeStoryIndex(parsed.storyIndex),
      kills: Math.max(0, Number(parsed.kills) || 0),
      deaths: Math.max(0, Number(parsed.deaths) || 0),
      outfit: sanitizeOutfit(parsed.outfit),
      hairStyle: sanitizeHairStyle(parsed.hairStyle),
      hairColor: sanitizeHairColor(parsed.hairColor),
      accessory: sanitizeAccessory(parsed.accessory),
      collectedPackages: sanitizePackages(parsed.collectedPackages),
      discoveredEggs: sanitizeEggs(parsed.discoveredEggs),
      // Saves from before this list existed only know how far the story got
      completedChapters: Array.isArray(parsed.completedChapters)
        ? sanitizeIdList(parsed.completedChapters, STORY_CHAPTERS.length)
        : STORY_CHAPTERS.slice(0, sanitizeStoryIndex(parsed.storyIndex)).map((c) => c.id),
      completedRampages: sanitizeIdList(parsed.completedRampages, 12),
      ownedProperties: sanitizeProperties(parsed.ownedProperties),
      ownedWeapons: sanitizeWeapons(parsed.ownedWeapons),
      ownedOutfits: sanitizeOwnedOutfits(parsed.ownedOutfits),
      ownedHairStyles: sanitizeOwnedHairStyles(parsed.ownedHairStyles),
      ownedAccessories: sanitizeOwnedAccessories(parsed.ownedAccessories),
      ownedPerks: sanitizeOwnedPerks(parsed.ownedPerks),
      ownedVehicles: sanitizeVehicles(parsed.ownedVehicles),
      stuntsCompleted: Math.max(0, Math.min(9999, Number(parsed.stuntsCompleted) || 0)),
      // Older versions dropped slow laptops to the blurry 'low' and saved that; only a player's own choice counts
      graphics: parsed.graphicsChosen ? sanitizeGraphics(parsed.graphics) : 'balanced',
      graphicsChosen: Boolean(parsed.graphicsChosen),
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return cloneDefaultSave();
  }
}

export function writeSaveData(patch) {
  const current = loadSaveData();
  const next = { ...current, ...patch, updatedAt: Date.now() };
  next.storyIndex = sanitizeStoryIndex(next.storyIndex);
  next.cash = sanitizeCash(next.cash);
  next.outfit = sanitizeOutfit(next.outfit);
  next.hairStyle = sanitizeHairStyle(next.hairStyle);
  next.hairColor = sanitizeHairColor(next.hairColor);
  next.accessory = sanitizeAccessory(next.accessory);
  next.collectedPackages = sanitizePackages(next.collectedPackages);
  next.discoveredEggs = sanitizeEggs(next.discoveredEggs);
  next.completedChapters = sanitizeIdList(next.completedChapters, STORY_CHAPTERS.length);
  next.completedRampages = sanitizeIdList(next.completedRampages, 12);
  next.ownedProperties = sanitizeProperties(next.ownedProperties);
  next.ownedWeapons = sanitizeWeapons(next.ownedWeapons);
  next.ownedOutfits = sanitizeOwnedOutfits(next.ownedOutfits);
  next.ownedHairStyles = sanitizeOwnedHairStyles(next.ownedHairStyles);
  next.ownedAccessories = sanitizeOwnedAccessories(next.ownedAccessories);
  next.ownedPerks = sanitizeOwnedPerks(next.ownedPerks);
  next.ownedVehicles = sanitizeVehicles(next.ownedVehicles);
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
  return cloneDefaultSave();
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
    cash: sanitizeCash(parsed.cash),
    storyIndex: sanitizeStoryIndex(parsed.storyIndex),
    kills: Number(parsed.kills) || 0,
    deaths: Number(parsed.deaths) || 0,
    outfit: sanitizeOutfit(parsed.outfit),
    hairStyle: sanitizeHairStyle(parsed.hairStyle),
    hairColor: sanitizeHairColor(parsed.hairColor),
    accessory: sanitizeAccessory(parsed.accessory),
    collectedPackages: sanitizePackages(parsed.collectedPackages),
    discoveredEggs: sanitizeEggs(parsed.discoveredEggs),
    ownedProperties: sanitizeProperties(parsed.ownedProperties),
    ownedWeapons: sanitizeWeapons(parsed.ownedWeapons),
    ownedOutfits: sanitizeOwnedOutfits(parsed.ownedOutfits),
    ownedHairStyles: sanitizeOwnedHairStyles(parsed.ownedHairStyles),
    ownedAccessories: sanitizeOwnedAccessories(parsed.ownedAccessories),
    ownedPerks: sanitizeOwnedPerks(parsed.ownedPerks),
    ownedVehicles: sanitizeVehicles(parsed.ownedVehicles),
    completedChapters: Array.isArray(parsed.completedChapters)
      ? parsed.completedChapters
      : STORY_CHAPTERS.slice(0, sanitizeStoryIndex(parsed.storyIndex)).map((c) => c.id),
    completedRampages: sanitizeIdList(parsed.completedRampages, 12),
    stuntsCompleted: Math.max(0, Math.min(9999, Number(parsed.stuntsCompleted) || 0)),
    graphics: sanitizeGraphics(parsed.graphics),
    graphicsChosen: Boolean(parsed.graphicsChosen),
  });
}
