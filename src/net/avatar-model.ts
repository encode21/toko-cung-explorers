/** Only built-in public models may override the rig. Never accept a client-supplied asset URL. */
export function sharedAvatarModel(value: unknown): "aether" | "oguri" | undefined {
  return value === "aether" || value === "oguri" ? value : undefined;
}
