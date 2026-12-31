/** Branding & meta bersama untuk Toko Cung World (bukan Lovable). */

export const SITE = {
  name: "Toko Cung World",
  shortName: "Toko Cung",
  url: "https://world.tokocung.com",
  locale: "id_ID",
  lang: "id",
  themeColor: "#c41e3a",
  tagline: "Build Your Empire, Live Your Life",
  description:
    "Build Your Empire, Live Your Life. Bangun gurita bisnis dari nol di Mampang, lalu nikmati hasilnya: balapan, wisata, dan rumah impian. Langsung main sebagai tamu!",
  ogImage: "/og-image.jpg?v=mampang-1",
  ogImageAlt:
    "Toko Cung World — pengendara skuter dan penjaga warung melambaikan tangan di jalan dengan latar Monas.",
  twitterHandle: "@tokocung",
} as const;

export function pageMeta(opts: {
  title: string;
  description?: string;
  path?: string;
  image?: string;
}) {
  const description = opts.description ?? SITE.description;
  const image = opts.image ?? SITE.ogImage;
  const imageUrl = new URL(image, SITE.url).href;
  const url = opts.path ? `${SITE.url}${opts.path}` : SITE.url;
  return [
    { title: opts.title },
    { name: "description", content: description },
    { name: "author", content: "Toko Cung" },
    { name: "theme-color", content: SITE.themeColor },
    { name: "application-name", content: SITE.name },
    { property: "og:site_name", content: SITE.name },
    { property: "og:locale", content: SITE.locale },
    { property: "og:type", content: "website" },
    { property: "og:title", content: opts.title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: imageUrl },
    ...(image === SITE.ogImage
      ? [
          { property: "og:image:type", content: "image/jpeg" },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "630" },
          { property: "og:image:alt", content: SITE.ogImageAlt },
          { name: "twitter:image:alt", content: SITE.ogImageAlt },
        ]
      : []),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: opts.title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: imageUrl },
  ];
}

export const siteIconLinks = [
  { rel: "icon", href: "/favicon.ico?v=2", sizes: "any" },
  { rel: "icon", href: "/favicon.png?v=2", type: "image/png", sizes: "64x64" },
  { rel: "icon", href: "/favicon-32.png?v=2", type: "image/png", sizes: "32x32" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png?v=2" },
  { rel: "manifest", href: "/site.webmanifest?v=2" },
] as const;
