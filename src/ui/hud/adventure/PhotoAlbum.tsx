import { useEffect, useState } from "react";
import { Award, Camera, Download, Trash2 } from "lucide-react";
import {
  ALBUM_LIMIT,
  albumPhotos,
  deletePhoto,
  KEEPSAKE,
  type AlbumPhoto,
} from "@/game/photo/album";
import { useProfile } from "@/identity/profile-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import "./adventure.css";
import "./album.css";

const day = (at: number) =>
  new Date(at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/** Bromo steaming on the left, ribbed Batok in front and Semeru behind, as seen from the terrace. */
function Volcanoes() {
  return (
    <svg className="album-volcanoes" viewBox="0 0 120 44" aria-hidden>
      <path d="M52 34 80 5l5 1 27 28z" fill="#8fa9bf" />
      <path d="M8 36 26 19q8 4 16 0l20 17z" fill="#a98a74" />
      <path
        d="M34 18q-6-5 0-9t-1-8"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M50 38 68 18h10l19 20z" fill="#7d8b4a" />
      <path d="m70 20-7 17m11-17v17m4-17 8 17" stroke="#66733a" strokeWidth="1.6" />
      <path d="M0 40q12-8 26-3t30-1 30 1 34-2v9H0z" fill="#fff" />
    </svg>
  );
}

function Polaroid({ photo, open }: { photo: AlbumPhoto; open: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(photo.image);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [photo.image]);
  const special = photo.place === KEEPSAKE;
  return (
    <button type="button" className="album-photo" data-special={special} onClick={open}>
      <span className="album-picture">
        {url && <img src={url} alt="" />}
        {special && <Volcanoes />}
      </span>
      <strong>{special ? "Sampai di Penanjakan 1!" : photo.place}</strong>
      <small>{day(photo.at)}</small>
      {special && <span className="album-postmark">2.770 mdpl</span>}
    </button>
  );
}

export function PhotoAlbum() {
  const setSheet = useHud((s) => s.setSheet);
  const account = useProfile((s) => s.profile?.id);
  const [photos, setPhotos] = useState<AlbumPhoto[]>();
  const [selected, select] = useState<AlbumPhoto | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    albumPhotos(String(account ?? ""))
      .then((list) => live && setPhotos(list))
      .catch(() => live && setError("Album belum bisa dibuka di perangkat ini."));
    return () => {
      live = false;
    };
  }, [account]);
  const show = (photo: AlbumPhoto | null) => {
    select(photo);
    setConfirming(false);
  };
  const download = (photo: AlbumPhoto) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(photo.image);
    link.download = `toko-cung-${photo.place.toLowerCase().replaceAll(" ", "-")}-${photo.id}.jpg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const remove = async (photo: AlbumPhoto) => {
    if (!confirming) return setConfirming(true);
    try {
      await deletePhoto(photo.id);
      setPhotos((list) => list?.filter((p) => p.id !== photo.id));
      show(null);
    } catch {
      setError("Foto belum terhapus. Coba lagi, ya.");
    }
  };
  return (
    <GameModal
      title="Album Foto"
      className="game-light adventure adventure-album"
      headerAccessory={
        <GameButton onClick={() => setSheet("passport")}>
          <Award size={18} /> Paspor
        </GameButton>
      }
      onClose={() => (selected ? show(null) : setSheet(null))}
      closeLabel={selected ? "Kembali ke album" : "Tutup"}
      bodyClassName="adventure-body"
    >
      {error && (
        <p role="alert" className="adventure-error">
          {error}
        </p>
      )}
      {selected ? (
        <div className="album-detail">
          <Polaroid photo={selected} open={() => show(null)} />
          <div className="album-actions">
            <GameButton className="adventure-action" onClick={() => download(selected)}>
              <Download size={16} /> Unduh
            </GameButton>
            <GameButton onClick={() => void remove(selected)}>
              <Trash2 size={16} /> {confirming ? "Yakin hapus?" : "Hapus"}
            </GameButton>
          </div>
        </div>
      ) : (
        photos && (
          <>
            <div className="album-page">
              {!photos.some((p) => p.place === KEEPSAKE) && (
                <div className="album-photo album-empty" data-special>
                  <span className="album-picture">
                    <Volcanoes />
                  </span>
                  <strong>Penanjakan 1</strong>
                  <small>Foto di pelatarannya untuk mengisi bingkai ini</small>
                </div>
              )}
              {photos.map((p) => (
                <Polaroid key={p.id} photo={p} open={() => show(p)} />
              ))}
              {!photos.length && (
                <button
                  type="button"
                  className="album-photo album-empty"
                  onClick={() => setSheet("camera")}
                >
                  <span className="album-picture">
                    <Camera size={34} aria-hidden />
                  </span>
                  <strong>Ambil foto</strong>
                  <small>Foto yang disimpan masuk ke sini</small>
                </button>
              )}
            </div>
            <p className="adventure-caption">
              {photos.length} / {ALBUM_LIMIT} foto · Hanya tersimpan di perangkat ini.
            </p>
          </>
        )
      )}
    </GameModal>
  );
}
