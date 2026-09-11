import type { Project } from '../../types';
import type { ProjectStore } from '../storage/types';

export interface CloudProjectGateway {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  add(project: Project): Promise<void>;
  update(id: string, patch: Partial<Project>): Promise<void>;
  delete(id: string): Promise<void>;
  bulkDelete(ids: string[]): Promise<void>;
}

export function createCloudProjectStore(gateway: CloudProjectGateway): ProjectStore {
  return {
    listAllByUpdatedDesc: () => gateway.list(),
    list: () => gateway.list(),
    get: (id) => gateway.get(id),
    add: (project) => gateway.add(project),
    update: (id, patch) => gateway.update(id, patch),
    delete: (id) => gateway.delete(id),
    bulkDelete: (ids) => gateway.bulkDelete(ids),
  };
}
