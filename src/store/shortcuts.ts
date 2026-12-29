export interface ShortcutAction {
  id: string;
  label: string;
  group: 'Global' | 'Canvas Tools' | 'Canvas Actions' | 'Editor';
  defaultKey: string;
}

export const DEFAULT_SHORTCUTS: ShortcutAction[] = [
  { id: 'search', label: 'Search workspace & commands', group: 'Global', defaultKey: 'Mod+K' },
  { id: 'ai', label: 'Open AI diagram assistant', group: 'Global', defaultKey: 'Mod+J' },
  { id: 'help', label: 'Open keyboard shortcuts & help', group: 'Global', defaultKey: '?' },
  { id: 'save', label: 'Save document', group: 'Global', defaultKey: 'Mod+S' },
  { id: 'undo', label: 'Undo', group: 'Editor', defaultKey: 'Mod+Z' },
  { id: 'redo', label: 'Redo', group: 'Editor', defaultKey: 'Mod+Shift+Z' },
  { id: 'insert', label: 'Open insert menu', group: 'Canvas Tools', defaultKey: '/' },
  { id: 'tool.select', label: 'Select tool', group: 'Canvas Tools', defaultKey: 'V' },
  { id: 'tool.rect', label: 'Rectangle tool', group: 'Canvas Tools', defaultKey: 'R' },
  { id: 'tool.ellipse', label: 'Ellipse tool', group: 'Canvas Tools', defaultKey: 'O' },
  { id: 'tool.arrow', label: 'Arrow connector tool', group: 'Canvas Tools', defaultKey: 'A' },
  { id: 'tool.line', label: 'Line connector tool', group: 'Canvas Tools', defaultKey: 'L' },
  { id: 'tool.draw', label: 'Freehand draw tool', group: 'Canvas Tools', defaultKey: 'D' },
  { id: 'tool.text', label: 'Text note tool', group: 'Canvas Tools', defaultKey: 'T' },
  { id: 'tool.icons', label: 'Open icon palette', group: 'Canvas Tools', defaultKey: 'I' },
  { id: 'tool.frame', label: 'Frame container tool', group: 'Canvas Tools', defaultKey: 'F' },
  { id: 'tool.comment', label: 'Pinned comment tool', group: 'Canvas Tools', defaultKey: 'C' },
  { id: 'canvas.delete', label: 'Delete selected elements', group: 'Canvas Actions', defaultKey: 'Delete' },
  { id: 'canvas.duplicate', label: 'Duplicate selected elements', group: 'Canvas Actions', defaultKey: 'Mod+D' },
  { id: 'canvas.fit', label: 'Zoom to fit diagram', group: 'Canvas Actions', defaultKey: 'Shift+1' },
];

export type ShortcutMap = Record<string, string>;

export function loadShortcutMap(): ShortcutMap {
  const map: ShortcutMap = {};
  for (const s of DEFAULT_SHORTCUTS) map[s.id] = s.defaultKey;
  if (typeof localStorage === 'undefined') return map;
  try {
    const raw = localStorage.getItem('draftloom.shortcuts.v1');
    if (raw) {
      const overrides = JSON.parse(raw) as Record<string, string>;
      for (const s of DEFAULT_SHORTCUTS) {
        if (typeof overrides[s.id] === 'string' && overrides[s.id].trim()) {
          map[s.id] = overrides[s.id].trim();
        }
      }
    }
  } catch {
    // ignore storage failures
  }
  return map;
}

export function saveShortcutMap(map: ShortcutMap): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem('draftloom.shortcuts.v1', JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function matchesShortcut(e: KeyboardEvent, binding: string): boolean {
  if (!binding) return false;
  const parts = binding.split('+').map((p) => p.trim().toLowerCase());
  const key = parts[parts.length - 1];
  const needsMod = parts.includes('mod') || parts.includes('ctrl') || parts.includes('cmd');
  const needsShift = parts.includes('shift');
  const needsAlt = parts.includes('alt');

  const hasMod = e.metaKey || e.ctrlKey;
  if (needsMod !== hasMod) return false;
  if (needsShift && !e.shiftKey) return false;
  if (!needsShift && e.shiftKey && key.length === 1 && key !== '?') return false;
  if (needsAlt !== e.altKey) return false;

  const evKey = e.key.toLowerCase();
  if (key === 'delete') return evKey === 'delete' || evKey === 'backspace';
  if (key === '1' && needsShift) return evKey === '!' || evKey === '1';
  return evKey === key;
}

export function formatShortcutDisplay(binding: string): string {
  const isMac =
    typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform ?? '');
  return binding.replace(/\bMod\b/g, isMac ? 'Cmd' : 'Ctrl');
}
