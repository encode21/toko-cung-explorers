/** Only built-in public models may override the rig. Never accept a client-supplied asset URL. */
export function sharedAvatarModel(value: unknown): "aether" | undefined {
  return value === "aether" ? value : undefined;
}
