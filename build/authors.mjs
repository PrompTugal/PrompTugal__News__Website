// Author pages (Editor, 12 Dec 09:24Z; lets/authors.json 1e451f5, passed by cl-6.rights 09:21Z; cl-6.website 09:21Z).
// The record's shape, an author's published pieces, and the gate's checks, shared by the build and the gate.
import { AUTHOR_ID } from './content.mjs';

const plain = (v, n) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= n && !/[<>]|https?:\/\/|@/.test(v);
// Rights' limit: name, role and one line; nothing else (no photo, address, employer detail or contact).
export function authorProblems(list) {
  const out = [], seen = new Set();
  if (!Array.isArray(list)) return ['authors is not a list'];
  for (const a of list) {
    const id = a && a.author_id;
    if (!AUTHOR_ID.test(id || '')) { out.push(`an author_id is not lower-case words joined by hyphens: ${JSON.stringify(id)}`); continue; }
    if (seen.has(id)) out.push(`${id} appears twice`);
    seen.add(id);
    if (Object.keys(a).some((k) => !['author_id', 'name', 'role', 'path', 'description'].includes(k))) out.push(`${id}: a field other than author_id, name, role, path and description`);
    if (!plain(a.name, 80)) out.push(`${id}: name is not plain text up to 80 characters`);
    if (a.role != null && !plain(a.role, 80)) out.push(`${id}: role is not plain text up to 80 characters`);
    if (a.path !== `/authors/${id}/`) out.push(`${id}: path is not /authors/${id}/`);
    if (!plain(a.description, 300)) out.push(`${id}: description is not plain text up to 300 characters, without links or addresses`);
  }
  return out;
}

// An author's published pieces, newest first: by published_by_us (else the date), then the story id, highest first.
export const authorPieces = (id, ready) => ready.filter((s) => (s.byline || []).some((b) => b.author_id === id))
  .sort((a, b) => { const x = a.published_by_us || a.date, y = b.published_by_us || b.date; return x < y ? 1 : x > y ? -1 : b.id.localeCompare(a.id, 'en', { numeric: true }); });
