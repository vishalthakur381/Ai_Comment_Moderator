import { supabase } from '../lib/supabaseClient';
import { sha256Hex } from '../utils/security';
import { API_BASE_URL } from './mlApiClient';

export interface ApiKeyRecord {
  id: string;
  user_id: string;
  key_name: string;
  key_prefix: string;
  key_hash: string;
  requests_count: number;
  is_active: boolean;
  created_at: string;
}

const STORAGE_KEY = 'acm_user_api_keys';

function readLocalKeys(): ApiKeyRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ApiKeyRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalKeys(keys: ApiKeyRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Ignore storage quota errors
  }
}

function generateRandomHex32(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function maskKeyPrefix(rawKey: string): string {
  return `${rawKey.slice(0, 13)}••••••••${rawKey.slice(-4)}`;
}

async function syncKeyWithLocalBackend(record: ApiKeyRecord): Promise<void> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1200);
  try {
    await fetch(`${API_BASE_URL}/internal/register-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key_hash: record.key_hash,
        key_name: record.key_name,
        key_prefix: record.key_prefix,
        user_id: record.user_id,
      }),
      signal: controller.signal,
    });
  } catch {
    // Backend may be offline; ignore gracefully
  } finally {
    window.clearTimeout(timer);
  }
}

async function revokeKeyOnLocalBackend(keyHash: string): Promise<void> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1200);
  try {
    await fetch(`${API_BASE_URL}/internal/revoke-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key_hash: keyHash }),
      signal: controller.signal,
    });
  } catch {
    // Ignore if offline
  } finally {
    window.clearTimeout(timer);
  }
}

export async function generateUserApiKey(
  userId: string,
  keyName: string
): Promise<{ rawKey: string; record: ApiKeyRecord }> {
  const rawKey = `acm_live_${generateRandomHex32()}`;
  const keyHash = await sha256Hex(rawKey);
  const keyPrefix = maskKeyPrefix(rawKey);
  const cleanName = keyName.trim() || 'Production Key';

  const record: ApiKeyRecord = {
    id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user_id: userId,
    key_name: cleanName,
    key_prefix: keyPrefix,
    key_hash: keyHash,
    requests_count: 0,
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const current = readLocalKeys();
  writeLocalKeys([record, ...current]);

  if (supabase && !userId.startsWith('demo-')) {
    try {
      await supabase.from('api_keys').insert(record);
    } catch {
      // Graceful fallback to localStorage
    }
  }

  void syncKeyWithLocalBackend(record);
  return { rawKey, record };
}

export async function listUserApiKeys(userId: string): Promise<ApiKeyRecord[]> {
  const localForUser = readLocalKeys().filter((k) => k.user_id === userId);

  if (!supabase || userId.startsWith('demo-')) {
    for (const k of localForUser) {
      if (k.is_active) void syncKeyWithLocalBackend(k);
    }
    return localForUser.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  try {
    const { data, error } = await supabase
      .from('api_keys')
      .select('id, user_id, key_name, key_prefix, key_hash, requests_count, is_active, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error || !data) {
      return localForUser;
    }

    const remote = data as ApiKeyRecord[];
    const mergedMap = new Map<string, ApiKeyRecord>();
    for (const r of [...remote, ...localForUser]) {
      if (!mergedMap.has(r.id)) mergedMap.set(r.id, r);
    }
    const merged = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    for (const k of merged) {
      if (k.is_active) void syncKeyWithLocalBackend(k);
    }
    return merged;
  } catch {
    return localForUser;
  }
}

export async function revokeApiKey(
  keyId: string,
  userId: string
): Promise<ApiKeyRecord[]> {
  const all = readLocalKeys();
  let revokedHash = '';
  const updated = all.map((k) => {
    if (k.id === keyId && k.user_id === userId) {
      revokedHash = k.key_hash;
      return { ...k, is_active: false };
    }
    return k;
  });
  writeLocalKeys(updated);

  if (revokedHash) {
    void revokeKeyOnLocalBackend(revokedHash);
  }

  if (supabase && !userId.startsWith('demo-')) {
    try {
      await supabase
        .from('api_keys')
        .update({ is_active: false })
        .eq('id', keyId)
        .eq('user_id', userId);
    } catch {
      // Graceful fallback
    }
  }

  return updated
    .filter((k) => k.user_id === userId)
    .sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
}

export async function incrementKeyUsage(keyHash: string): Promise<void> {
  const all = readLocalKeys();
  let nextCount = 1;
  const updated = all.map((k) => {
    if (k.key_hash === keyHash) {
      nextCount = k.requests_count + 1;
      return { ...k, requests_count: nextCount };
    }
    return k;
  });
  writeLocalKeys(updated);

  if (supabase) {
    try {
      await supabase
        .from('api_keys')
        .update({ requests_count: nextCount })
        .eq('key_hash', keyHash);
    } catch {
      // Ignore if unauthenticated or offline
    }
  }
}

