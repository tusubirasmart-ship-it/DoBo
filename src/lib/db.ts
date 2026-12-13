import { openDB, type DBSchema } from 'idb';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; createdAt: number; status?: 'queued' | 'sent' | 'error' };
export type Project = { id: string; name: string; updatedAt: number; messages: ChatMessage[] };
interface GlobalAIDB extends DBSchema {
  projects: { key: string; value: Project };
  queue: { key: string; value: { id: string; projectId: string; content: string; createdAt: number } };
}
const dbPromise = openDB<GlobalAIDB>('global-ai-os-db', 1, {
  upgrade(db) { db.createObjectStore('projects', { keyPath: 'id' }); db.createObjectStore('queue', { keyPath: 'id' }); }
});
export const getProjects = async () => (await dbPromise).getAll('projects');
export const saveProject = async (project: Project) => (await dbPromise).put('projects', project);
export const deleteProject = async (id: string) => (await dbPromise).delete('projects', id);
export const addQueuedPrompt = async (item: GlobalAIDB['queue']['value']) => (await dbPromise).put('queue', item);
export const getQueuedPrompts = async () => (await dbPromise).getAll('queue');
export const removeQueuedPrompt = async (id: string) => (await dbPromise).delete('queue', id);

