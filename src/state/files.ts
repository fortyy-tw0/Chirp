import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export const canAutoBackup = true;
const KEEP = 7;
const folder = () => { const d = new Directory(Paths.document, 'backups'); if (!d.exists) d.create({ intermediates: true }); return d; };
const backups = () => folder().list().filter((f) => f instanceof File && f.name.endsWith('.json')) as File[];

/** Writes to the cache, then opens the system share sheet so the person chooses where the file goes. */
export async function shareText(name: string, mime: string, text: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create();
  await f.write(text);
  try { await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name }); } finally { if (f.exists) f.delete(); }
}
export async function pickText(): Promise<string | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  return r.canceled ? null : new File(r.assets[0].uri).text();
}
export async function saveAutoBackup(day: string, text: string): Promise<void> {
  const f = new File(folder(), `chirp-${day}.json`);
  if (f.exists) f.delete();
  f.create();
  await f.write(text);
  const old = backups().sort((a, b) => b.name.localeCompare(a.name)).slice(KEEP);
  for (const o of old) o.delete();
}
export async function listAutoBackups(): Promise<string[]> { return backups().map((f) => f.name.slice(6, 16)).sort().reverse(); }
export const readAutoBackup = (day: string) => new File(folder(), `chirp-${day}.json`).text();
export async function deleteAutoBackups(): Promise<void> { for (const f of backups()) f.delete(); }
