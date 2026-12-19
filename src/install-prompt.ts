export interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | undefined;
const listeners = new Set<() => void>();

export function init_install_prompt(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (e) => {
        const pwa_prompt = e as BeforeInstallPromptEvent;
        // Prevent Chrome 67 and earlier from automatically showing the prompt
        pwa_prompt.preventDefault();
        deferredPrompt = pwa_prompt;
        listeners.forEach((listener) => listener());
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = undefined;
        listeners.forEach((listener) => listener());
    });
}

export function get_deferred_install_prompt(): BeforeInstallPromptEvent | undefined {
    return deferredPrompt;
}

export function subscribe_install_prompt(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
