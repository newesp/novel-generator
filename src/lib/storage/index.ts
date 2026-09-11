/**
 * Storage entry point
 *
 * 平台偵測決定 adapter：
 *  - Tauri webview → TauriSqliteAdapter（Phase 5b）
 *  - 一般瀏覽器  → DexieAdapter（Phase 5a）
 *
 * 對外只 export `storage`（singleton）；UI / stores / lib 都 import 它。
 */
import type { StorageAdapter } from './types';
import { dexieAdapter } from './dexie-adapter';
import { tauriSqliteAdapter } from './tauri-sqlite-adapter';
import { isTauri } from '../platform';
import { cloudClient } from '../cloud/client';
import { createCloudProjectStore } from '../cloud/cloud-project-store';
import { createSupabaseProjectGateway } from '../cloud/supabase-project-gateway';

const cloudProjectStore = cloudClient
  ? createCloudProjectStore(createSupabaseProjectGateway(cloudClient))
  : null;

function pickAdapter(): StorageAdapter {
  if (isTauri()) return tauriSqliteAdapter;
  if (cloudProjectStore) {
    // Expand phase: ticket 1 moves only the book collection to Supabase.
    // Cloud UI gates the editor until its dependent collections move in later slices.
    return { ...dexieAdapter, projects: cloudProjectStore };
  }
  return dexieAdapter;
}

export const storage: StorageAdapter = pickAdapter();
export type { StorageAdapter, StorageBundle } from './types';
