import type { SupabaseClient } from '@supabase/supabase-js';
import type { Project } from '../../types';
import type { CloudProjectGateway } from './cloud-project-store';

interface ProjectRow {
  id: string;
  title: string;
  genre: string;
  style: string;
  world_setting: string;
  main_plot: string;
  chapter_outline: string;
  writing_language: Project['writingLanguage'];
  created_at_ms: number;
  updated_at_ms: number;
}

function toProject(row: ProjectRow): Project {
  return {
    id: row.id,
    title: row.title,
    genre: row.genre,
    style: row.style,
    worldSetting: row.world_setting,
    mainPlot: row.main_plot,
    chapterOutline: row.chapter_outline,
    writingLanguage: row.writing_language,
    createdAt: row.created_at_ms,
    updatedAt: row.updated_at_ms,
  };
}

function toRow(project: Project): ProjectRow {
  return {
    id: project.id,
    title: project.title,
    genre: project.genre,
    style: project.style,
    world_setting: project.worldSetting,
    main_plot: project.mainPlot,
    chapter_outline: project.chapterOutline,
    writing_language: project.writingLanguage,
    created_at_ms: project.createdAt,
    updated_at_ms: project.updatedAt,
  };
}

function toPatch(patch: Partial<Project>): Partial<ProjectRow> {
  const row: Partial<ProjectRow> = {};
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.genre !== undefined) row.genre = patch.genre;
  if (patch.style !== undefined) row.style = patch.style;
  if (patch.worldSetting !== undefined) row.world_setting = patch.worldSetting;
  if (patch.mainPlot !== undefined) row.main_plot = patch.mainPlot;
  if (patch.chapterOutline !== undefined) row.chapter_outline = patch.chapterOutline;
  if (patch.writingLanguage !== undefined) row.writing_language = patch.writingLanguage;
  if (patch.createdAt !== undefined) row.created_at_ms = patch.createdAt;
  if (patch.updatedAt !== undefined) row.updated_at_ms = patch.updatedAt;
  return row;
}

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export function createSupabaseProjectGateway(client: SupabaseClient): CloudProjectGateway {
  return {
    list: async () => {
      const { data, error } = await client.from('projects').select('*').order('updated_at_ms', { ascending: false });
      fail(error);
      return ((data ?? []) as ProjectRow[]).map(toProject);
    },
    get: async (id) => {
      const { data, error } = await client.from('projects').select('*').eq('id', id).maybeSingle();
      fail(error);
      return data ? toProject(data as ProjectRow) : undefined;
    },
    add: async (project) => {
      const { error } = await client.from('projects').insert(toRow(project));
      fail(error);
    },
    update: async (id, patch) => {
      const { error } = await client.from('projects').update(toPatch(patch)).eq('id', id);
      fail(error);
    },
    delete: async (id) => {
      const { error } = await client.from('projects').delete().eq('id', id);
      fail(error);
    },
    bulkDelete: async (ids) => {
      if (ids.length === 0) return;
      const { error } = await client.from('projects').delete().in('id', ids);
      fail(error);
    },
  };
}
