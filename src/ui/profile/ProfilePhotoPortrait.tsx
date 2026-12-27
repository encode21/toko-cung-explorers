import { useState } from "react";
import { profilePhotoSource } from "./profile-photos";
import defaultExplorer from "./photos/default-explorer.webp";
import kokoCung from "./photos/koko-cung.webp";

/** A single still of the starter model keeps small portraits off the WebGL render loop. */
export function ProfilePhotoPortrait({
  character,
  photo,
  label = "",
}: {
  character?: string | null | undefined;
  photo?: string | null | undefined;
  label?: string;
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const source = profilePhotoSource(photo);
  const fallback = character === "koko-cung" ? kokoCung : defaultExplorer;
  const custom = source && source !== failedPhoto;
  return (
    <img
      className="profile-photo-image"
      src={custom ? source : fallback}
      alt={label}
      onError={custom ? () => setFailedPhoto(source) : undefined}
    />
  );
}
