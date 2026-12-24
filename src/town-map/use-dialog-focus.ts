import { useEffect, useRef } from 'react';

/**
 * Keeps the keyboard inside the open dialog: focus moves to `target`, everything in `background` stops reacting,
 * and closing gives focus back to where it was. `openDialog` names the open dialog, if any.
 */
export function useDialogFocus(openDialog: string | null) {
  const background = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement>(null);
  const shown = useRef<string | null>(null);
  const before = useRef<Element | null>(null);

  // After every render, because the background is a new element once the mobile notice has been shown.
  useEffect(() => {
    if (openDialog !== null && shown.current === null) before.current = document.activeElement;
    if (background.current) background.current.inert = openDialog !== null;
    if (openDialog === shown.current) return;
    shown.current = openDialog;
    if (openDialog !== null) target.current?.focus();
    else if (before.current instanceof HTMLElement) before.current.focus();
  });

  return { background, target };
}
