import { createFileRoute, Link } from "@tanstack/react-router";
import { ASSET_CREDITS, LICENSES } from "@/assets/credits";
import { pageMeta } from "@/lib/site-meta";
import "@/ui/entry/credits.css";

export const Route = createFileRoute("/kredit")({
  head: () => ({
    meta: pageMeta({
      title: "Kredit Aset — Toko Cung World",
      description: "Pembuat model 3D, suara, dan data peta yang dipakai di Toko Cung World.",
      path: "/kredit",
    }),
  }),
  component: CreditsPage,
});

function CreditsPage() {
  return (
    <main className="credits-page">
      <div className="credits-content">
        <Link to="/" className="credits-back">
          Ke halaman utama
        </Link>
        <h1>Kredit aset</h1>
        <p>
          Terima kasih untuk para pembuat karya di bawah ini. Model dan suara disesuaikan untuk
          game, misalnya ukuran, warna, detail, dan animasinya. Hasil ubahan model CC BY-NC-SA tetap
          memakai lisensi yang sama.
        </p>
        <p>
          Nama, logo, dan merek kendaraan adalah milik pemiliknya masing-masing. Toko Cung World
          tidak berafiliasi dengan atau didukung oleh mereka maupun para pembuat aset.
        </p>
        {ASSET_CREDITS.map(({ group, items }) => (
          <section key={group} aria-label={group}>
            <h2>{group}</h2>
            <ul>
              {items.map(([title, author, license, source]) => (
                <li key={source}>
                  <a href={source} target="_blank" rel="noopener noreferrer">
                    {title}
                  </a>
                  <span>{author}</span>
                  <a href={LICENSES[license][1]} target="_blank" rel="noopener noreferrer license">
                    {LICENSES[license][0]}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
