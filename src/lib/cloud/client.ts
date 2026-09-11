import { createClient } from '@supabase/supabase-js';
import { getCloudConfig } from './config';

const config = getCloudConfig();

export const cloudClient = config
  ? createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
