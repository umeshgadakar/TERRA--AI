import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { LocalJsonRepository } from './localStore.js';
import { DataRepository } from './repository.js';
import { SupabaseRepository } from './supabaseAdapter.js';

let repositoryInstance: DataRepository | null = null;

export function getRepository(): DataRepository {
  if (repositoryInstance) return repositoryInstance;

  if (env.isSupabaseConfigured) {
    logger.info('Database repository initialized in Supabase mode');
    repositoryInstance = new SupabaseRepository();
  } else {
    logger.info('Database repository initialized in Local JSON persistence mode');
    repositoryInstance = new LocalJsonRepository();
  }

  return repositoryInstance;
}
