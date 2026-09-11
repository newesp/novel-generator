import { describe, expect, it } from 'vitest';
import type { Project } from '../../types';
import { createCloudProjectStore, type CloudProjectGateway } from './cloud-project-store';

const book: Project = {
  id: '11111111-1111-4111-8111-111111111111',
  title: '雲端小說',
  genre: 'scifi',
  style: 'literary',
  worldSetting: '',
  mainPlot: '',
  chapterOutline: '',
  writingLanguage: 'zh-Hant',
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
};

function memoryGateway(): CloudProjectGateway {
  const rows = new Map<string, Project>();
  return {
    list: async () => [...rows.values()].sort((a, b) => b.updatedAt - a.updatedAt),
    get: async (id) => rows.get(id),
    add: async (project) => { rows.set(project.id, project); },
    update: async (id, patch) => {
      const current = rows.get(id);
      if (current) rows.set(id, { ...current, ...patch });
    },
    delete: async (id) => { rows.delete(id); },
    bulkDelete: async (ids) => { ids.forEach((id) => rows.delete(id)); },
  };
}

describe('cloud library project store', () => {
  it('creates, lists, updates, and deletes a book through the StorageAdapter seam', async () => {
    const store = createCloudProjectStore(memoryGateway());

    await store.add(book);
    expect(await store.listAllByUpdatedDesc()).toEqual([book]);

    await store.update(book.id, { title: '改名後' });
    expect(await store.get(book.id)).toMatchObject({ id: book.id, title: '改名後' });

    await store.delete(book.id);
    expect(await store.list()).toEqual([]);
  });
});
