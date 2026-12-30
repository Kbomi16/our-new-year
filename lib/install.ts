export type InstallKind = "hidden" | "prompt" | "guide";

export function isAppleMobile(userAgent: string, touchPoints: number) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && touchPoints > 1;
}

export function installKind({ standalone, apple, prompt }: { standalone: boolean; apple: boolean; prompt: boolean }): InstallKind {
  if (standalone) return "hidden";
  if (!apple && prompt) return "prompt";
  return "guide";
}
