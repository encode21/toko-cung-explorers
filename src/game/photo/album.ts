import { inSeribu } from "@/game/seribu/model";
import { inAirport } from "@/game/airport/model";
import { inBromo, landmarks } from "@/game/bromo/model";
import { inMandalika } from "@/game/mandalika/model";
import { isMountainPosition } from "@/game/mountain/model";

/** Keepsakes of saved photos. Like the camera itself, they never leave this device. */
export type AlbumPhoto = { id: number; account: string; place: string; at: number; image: Blob };
export const ALBUM_LIMIT = 60;
export const KEEPSAKE = "Penanjakan 1";

export function photoPlace(x: number, z: number) {
  if (inBromo(x, z)) {
    const near = landmarks.find(([, a, b]) => Math.hypot(a - x, b - z) < 90);
    return near?.[0] ?? "Bromo";
  }
  if (inSeribu(x, z)) return "Kepulauan Seribu";
  if (inMandalika(x, z)) return "Mandalika";
  if (inAirport(x, z)) return "Bandara";
  if (isMountainPosition(x, z)) return "Gunung Cung";
  return "Jakarta";
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open("tokocung-album", 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("photos", { keyPath: "id", autoIncrement: true });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("photos", mode);
      const request = work(tx.objectStore("photos"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

/** This player's photos, newest first. Another account on the same device has its own album. */
export async function albumPhotos(account: string) {
  const all = await run<AlbumPhoto[]>("readonly", (store) => store.getAll());
  return all.filter((p) => p.account === account).reverse();
}
export const deletePhoto = (id: number) => run("readwrite", (store) => store.delete(id));

/** A 960 px JPEG is plenty for a page and keeps a full album near 10 MB. */
async function shrink(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Foto kosong"))), "image/jpeg", 0.86),
  );
}

/** False when the album is full. Nothing is ever dropped to make room. */
export async function keepPhoto(url: string, account: string, place: string) {
  if ((await albumPhotos(account)).length >= ALBUM_LIMIT) return false;
  const image = await shrink(url);
  await run("readwrite", (store) => store.add({ account, place, at: Date.now(), image }));
  return true;
}
