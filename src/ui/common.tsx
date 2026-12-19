import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { useBack } from './back.ts';
import { Icon } from './icons.tsx';

export const flag = {
  get: (k: string) => {
    try {
      return localStorage.getItem(`collage.${k}`) === '1';
    } catch {
      return false;
    }
  },
  set: (k: string, on = true) => {
    try {
      localStorage.setItem(`collage.${k}`, on ? '1' : '0');
    } catch {
      // privater Modus
    }
  },
};

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useBack(true, onClose);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    return () => {
      removeEventListener('keydown', key);
      before?.focus?.();
    };
  }, []);
  return (
    <div class="backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header>
          <h2>{title}</h2>
          <button class="iconbtn" aria-label="Schließen" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Slider(props: {
  label: string; value: number; min: number; max: number; step?: number; show?: string;
  onStart?: () => void; onInput: (v: number) => void; onEnd?: () => void;
}) {
  return (
    <label class="slider">
      <span>{props.label}</span>
      <input
        type="range" min={props.min} max={props.max} step={props.step ?? 1} value={props.value}
        onPointerDown={props.onStart}
        onKeyDown={props.onStart}
        onInput={(e) => props.onInput(Number(e.currentTarget.value))}
        onChange={props.onEnd}
      />
      <output>{props.show ?? Math.round(props.value)}</output>
    </label>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div class="segmented" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button role="radio" aria-checked={v === value} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function pickFiles(multiple: boolean, done: (files: File[]) => void) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = multiple;
  input.hidden = true;
  input.dataset.testid = 'file-input';
  // Im Dokument lassen, sonst verliert iOS gelegentlich das change-Ereignis
  document.querySelectorAll('input[data-testid="file-input"]').forEach((n) => n.remove());
  document.body.appendChild(input);
  input.onchange = () => {
    const files = [...(input.files ?? [])];
    input.remove();
    if (files.length) done(files);
  };
  input.click();
}
