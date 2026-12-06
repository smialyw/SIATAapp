import { supabase } from './supabase';

// Dozwolone są wyłącznie JPG i PNG. Sprawdzamy rozszerzenie, typ MIME i sygnaturę pliku
// (pierwsze bajty), a obraz dekodujemy i zapisujemy od nowa jako JPEG 256x256.
// Dzięki temu usuwamy metadane (EXIF, GPS) i ewentualne dodatki ukryte w pliku,
// a wynik waży zwykle kilkadziesiąt KB. Baza dodatkowo pilnuje typu, rozmiaru i ścieżki.
const MAX_INPUT = 5 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const SIZE = 256;
const MAX_OUTPUT = 200 * 1024;

async function hasValidSignature(file) {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => head[i] === b);
  return jpg || png;
}

// Krok 1: walidacja i dekodowanie wybranego pliku (bez zapisu).
export async function loadAvatar(file) {
  if (!file) throw new Error('Nie wybrano pliku.');
  if (!/\.(jpe?g|png)$/i.test(file.name) || !['image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error('Dozwolone są tylko pliki JPG i PNG.');
  }
  if (file.size > MAX_INPUT) throw new Error('Plik jest za duży (maksymalnie 5 MB).');
  if (!(await hasValidSignature(file))) throw new Error('Plik nie jest prawidłowym obrazem JPG ani PNG.');

  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error('Nie udało się odczytać obrazu.'); }
  if (bitmap.width * bitmap.height > MAX_PIXELS) { bitmap.close?.(); throw new Error('Obraz ma zbyt dużą rozdzielczość.'); }
  return bitmap;
}

// Ograniczenie przesunięcia, żeby obraz zawsze wypełniał kwadrat (ox, oy to ułamki boku).
export function clampOffset(bitmap, zoom, ox, oy) {
  const base = 1 / Math.min(bitmap.width, bitmap.height);
  const limitX = Math.max(0, (bitmap.width * base * zoom - 1) / 2);
  const limitY = Math.max(0, (bitmap.height * base * zoom - 1) / 2);
  return [Math.min(limitX, Math.max(-limitX, ox)), Math.min(limitY, Math.max(-limitY, oy))];
}

// Rysuje kadr (zoom >= 1, przesunięcie w ułamkach boku) na kwadratowym canvasie.
export function drawAvatar(canvas, bitmap, zoom = 1, ox = 0, oy = 0) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  const [cx, cy] = clampOffset(bitmap, zoom, ox, oy);
  const scale = (size / Math.min(bitmap.width, bitmap.height)) * zoom;
  const w = bitmap.width * scale, h = bitmap.height * scale;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(bitmap, size / 2 + cx * size - w / 2, size / 2 + cy * size - h / 2, w, h);
}

// Krok 2: kadr -> kwadratowy JPEG 256x256 (bez metadanych), poniżej limitu rozmiaru.
export async function renderAvatar(bitmap, zoom, ox, oy) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  drawAvatar(canvas, bitmap, zoom, ox, oy);
  for (const quality of [0.85, 0.7, 0.55]) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob && blob.size <= MAX_OUTPUT) return blob;
  }
  throw new Error('Nie udało się odpowiednio zmniejszyć obrazu.');
}

export async function uploadAvatarBlob(userId, blob) {
  const path = `${userId}/avatar.jpg`;
  const { error: upError } = await supabase.storage.from('avatars').upload(path, blob, {
    upsert: true, contentType: 'image/jpeg', cacheControl: '3600',
  });
  if (upError) throw new Error('Nie udało się zapisać zdjęcia. Spróbuj ponownie.');
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  const { error: profError } = await supabase.from('profiles').update({ avatar_url: `${data.publicUrl}?v=${Date.now()}` }).eq('id', userId);
  if (profError) throw new Error('Zdjęcie wgrane, ale nie udało się zapisać profilu.');
}

export async function removeAvatar(userId) {
  await supabase.storage.from('avatars').remove([`${userId}/avatar.jpg`]);
  const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
  if (error) throw new Error('Nie udało się usunąć zdjęcia.');
}
