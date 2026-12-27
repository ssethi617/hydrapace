import type { HydraRepository } from './repository.types';
import { createWebRepository } from './repository.web';

const webRepo = createWebRepository();

export async function getHydraRepository(): Promise<HydraRepository> {
  return webRepo;
}
