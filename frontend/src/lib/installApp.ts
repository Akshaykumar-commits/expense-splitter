export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let pendingPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pendingPrompt = event as InstallPromptEvent;
  listeners.forEach((listener) => listener());
});

window.addEventListener("appinstalled", () => {
  pendingPrompt = null;
  listeners.forEach((listener) => listener());
});

export function subscribeToInstall(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getInstallPrompt() { return pendingPrompt; }

export async function requestInstall() {
  const prompt = pendingPrompt;
  if (!prompt) return "unavailable" as const;
  pendingPrompt = null;
  listeners.forEach((listener) => listener());
  await prompt.prompt();
  return (await prompt.userChoice).outcome;
}

export function isInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}
