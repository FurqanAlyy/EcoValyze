import { act } from '@testing-library/react';

let width = 1440;
const listeners = new Set<() => void>();

/** The test browser has no layout, so only `min-width` questions are answered. */
window.matchMedia = (query: string) =>
  ({
    media: query,
    get matches() {
      return width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0);
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }) as unknown as MediaQueryList;

export function setScreenWidth(next: number): void {
  width = next;
  act(() => listeners.forEach((listener) => listener()));
}
