import { isTauri } from '../platform';

export interface CloudConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
}

export function getCloudConfig(): CloudConfig | null {
  if (isTauri()) return null;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  const supabasePublishableKey = (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || import.meta.env.VITE_SUPABASE_ANON_KEY
  )?.trim();
  if (!supabaseUrl || !supabasePublishableKey) return null;
  return { supabaseUrl, supabasePublishableKey };
}

export function isCloudMode(): boolean {
  return getCloudConfig() !== null;
}
