import { MemoryBackend } from './memoryBackend';
import { TauriBackend } from './tauriBackend';
import type { Backend } from './types';

function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  );
}

let singleton: Backend | null = null;

export function getBackend(): Backend {
  if (!singleton) {
    singleton = isTauriRuntime()
      ? new TauriBackend()
      : new MemoryBackend({ persist: true, seed: false });
  }
  return singleton;
}

export function setBackendForTests(backend: Backend): void {
  singleton = backend;
}

export type { Backend } from './types';
export { MemoryBackend } from './memoryBackend';
export { TauriBackend } from './tauriBackend';
