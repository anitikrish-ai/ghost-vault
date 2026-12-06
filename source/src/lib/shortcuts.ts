/** True when a plain key press should be treated as a shortcut, not as typing. */
export function canUseShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return false;
  const el = event.target as HTMLElement | null;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return false;
  const open = [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')];
  // Closed dialogs can linger in the DOM while they animate away, so only visible ones count.
  // An open menu owns the keyboard (typeahead), so stand down while focus is inside one.
  if (document.activeElement?.closest('[role="menu"]')) return false;
  return !open.some((node) => node.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true);
}
