export const canAutoBackup = false;

export async function shareText(name: string, mime: string, text: string): Promise<void> {
  // An iPhone or iPad cannot download from an app on its home screen. The share sheet has "Save to Files" instead.
  const file = new File([text], name, { type: mime });
  if ((/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function pickText(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json,application/json';
    i.onchange = () => { const f = i.files?.[0]; if (f) f.text().then(resolve, reject); else resolve(null); };
    i.oncancel = () => resolve(null);
    i.click();
  });
}
export function pickImage(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = 'image/png,image/jpeg,image/webp';
    i.onchange = () => {
      const f = i.files?.[0];
      if (!f) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('That picture could not be read.'));
      r.readAsDataURL(f);
    };
    i.oncancel = () => resolve(null);
    i.click();
  });
}
export async function saveAutoBackup(_day: string, _text: string): Promise<void> {}
export async function listAutoBackups(): Promise<string[]> { return []; }
export async function readAutoBackup(_day: string): Promise<string> { throw new Error('Automatic backups are only kept in the phone app.'); }
export async function deleteAutoBackups(): Promise<void> {}
