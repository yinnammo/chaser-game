import { useEffect, useRef } from 'react';
import {
  canRollDice,
  canToggleLock,
  canUndoScore,
} from '../engine/gameReducer';
import type { DieIndex, GameState } from '../engine/types';

export interface UseGameKeyboardShortcutsOptions {
  state: GameState;
  onRoll: () => void;
  onToggleLock: (index: DieIndex) => void;
  onUndo: () => void;
  isDisabled?: boolean;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return (
    target.isContentEditable ||
    target.closest('[contenteditable=""], [contenteditable="true"]') !== null
  );
}

function isInteractiveControl(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return target.closest('button, a, [role="button"]') !== null;
}

function parseDieIndex(key: string): DieIndex | null {
  switch (key) {
    case '1':
      return 0;
    case '2':
      return 1;
    case '3':
      return 2;
    case '4':
      return 3;
    case '5':
      return 4;
    default:
      return null;
  }
}

export function useGameKeyboardShortcuts(
  options: UseGameKeyboardShortcutsOptions,
): void {
  const optionsRef = useRef<UseGameKeyboardShortcutsOptions>(options);

  useEffect(() => {
    optionsRef.current = options;
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const {
        state,
        onRoll,
        onToggleLock,
        onUndo,
        isDisabled = false,
      } = optionsRef.current;

      if (
        isDisabled ||
        event.repeat ||
        event.isComposing ||
        isEditableElement(event.target)
      ) {
        return;
      }

      if (event.code === 'Space' || event.key === ' ') {
        if (event.ctrlKey || event.metaKey || event.altKey) {
          return;
        }
        if (isInteractiveControl(event.target)) {
          return;
        }
        event.preventDefault();
        if (canRollDice(state)) {
          onRoll();
        }
        return;
      }

      const dieIndex = parseDieIndex(event.key);
      if (dieIndex !== null) {
        if (event.ctrlKey || event.metaKey || event.altKey) {
          return;
        }
        if (canToggleLock(state)) {
          onToggleLock(dieIndex);
        }
        return;
      }

      if (
        event.key.toLowerCase() === 'z' &&
        !event.altKey &&
        !event.shiftKey
      ) {
        if (canUndoScore(state)) {
          event.preventDefault();
          onUndo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
}
