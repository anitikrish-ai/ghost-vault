export const CLIPBOARD_CLEAR_MS = 30_000;

/**
 * Copies text and, when asked, overwrites the clipboard after a delay.
 * If the browser lets us read the clipboard we only clear it when it still holds our text,
 * so something the person copied in the meantime is never wiped.
 */
export async function copySecret(text: string, clearAfterMs: number | null): Promise<void> {
  await navigator.clipboard.writeText(text);
  if (clearAfterMs === null) return;
  window.setTimeout(async () => {
    try {
      let current: string | null = null;
      try {
        current = await navigator.clipboard.readText();
      } catch {
        /* Reading may be blocked. Clearing is still the safer default. */
      }
      if (current === null || current === text) await navigator.clipboard.writeText(" ");
    } catch {
      /* Focus rules can block the write. Nothing else to do. */
    }
  }, clearAfterMs);
}
