import { LoaderCircle, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';

type Tone = 'taro' | 'mango' | 'coral' | 'matcha' | 'plain' | 'quiet';
type Size = 'sm' | 'md' | 'lg';

const TONES: Readonly<Record<Tone, string>> = {
  taro: 'bg-taro text-white shadow-[0_5px_0_var(--taro-deep)]',
  mango: 'bg-mango text-night shadow-[0_5px_0_var(--mango-deep)]',
  coral: 'bg-coral text-night shadow-[0_5px_0_var(--coral-deep)]',
  matcha: 'bg-matcha text-night shadow-[0_5px_0_var(--matcha-deep)]',
  plain: 'bg-surface text-ink shadow-[0_5px_0_var(--line)]',
  /** Sobre tarjetas, donde `plain` no se distinguiría. */
  quiet: 'bg-sunken text-ink shadow-[0_5px_0_var(--line)]',
};

const SIZES: Readonly<Record<Size, string>> = {
  sm: 'min-h-11 px-4 text-base',
  md: 'min-h-12 px-6 text-lg',
  lg: 'min-h-16 px-5 text-2xl',
};

const BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-2xl pt-1 font-display font-bold leading-none ' +
  'transition-[transform,filter,box-shadow] duration-100 hover:brightness-105 hover:-translate-y-0.5 active:translate-y-1 active:shadow-none ' +
  'disabled:pointer-events-none disabled:opacity-50';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  size?: Size;
  busy?: boolean;
}

export function Button({ tone = 'taro', size = 'md', busy = false, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy} className={`${BUTTON} ${SIZES[size]} ${TONES[tone]} ${className}`} {...rest}>
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function LinkButton({ to, tone = 'taro', size = 'md', className = '', children }: { to: string; tone?: Tone; size?: Size; className?: string; children: ReactNode }) {
  return <Link to={to} className={`${BUTTON} ${SIZES[size]} ${TONES[tone]} ${className}`}>{children}</Link>;
}

export function IconButton({ label, quiet = false, children, ...rest }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & { label: string; quiet?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} className={`grid size-11 shrink-0 place-items-center rounded-full text-ink transition-transform hover:scale-105 active:scale-95 disabled:opacity-40 ${quiet ? 'bg-sunken' : 'bg-surface'}`} {...rest}>
      {children}
    </button>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-card bg-surface p-5 sm:p-6 ${className}`}>{children}</section>;
}

export interface Option<T> {
  value: T;
  label: ReactNode;
}

interface SegmentedProps<T> {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  hideLabel?: boolean;
}

export function Segmented<T extends string | number>({ label, value, options, onChange, disabled = false, hideLabel = false }: SegmentedProps<T>) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 font-medium text-muted'}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer has-disabled:cursor-default">
            <input type="radio" className="peer sr-only" checked={o.value === value} onChange={() => onChange(o.value)} name={label} />
            <span className="flex min-h-11 items-center rounded-xl bg-sunken px-4 font-medium transition-colors peer-checked:bg-taro peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pea-deep">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  format?: (value: number) => string;
}

export function Stepper({ label, value, min, max, onChange, disabled = false, format = String }: StepperProps) {
  const button = 'grid size-11 place-items-center rounded-xl bg-surface font-display text-2xl font-bold disabled:opacity-35';
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 font-medium text-muted">{label}</p>
      <div className="inline-flex items-center gap-1 rounded-2xl bg-sunken p-1">
        <button type="button" className={button} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label={`Menos: ${label}`}>−</button>
        <output className="min-w-16 text-center font-display text-xl font-bold tabular-nums">{format(value)}</output>
        <button type="button" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label={`Más: ${label}`}>+</button>
      </div>
    </div>
  );
}

export const INPUT =
  'min-h-12 w-full rounded-2xl border-2 border-line bg-surface px-4 text-lg text-ink outline-none transition-colors placeholder:text-muted focus:border-taro';

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="grid justify-items-center gap-5 py-16 text-lg text-muted">
      <div className="flex gap-2" aria-hidden>
        {[0, 1, 2].map((i) => <span key={i} className="size-5 animate-bob rounded-full bg-taro" style={{ animationDelay: `${i * 0.14}s` }} />)}
      </div>
      {label}
    </div>
  );
}

export function Message({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-4 py-12 text-center">
      <svg viewBox="0 0 64 64" className="size-24" aria-hidden>
        <path d="M13 22h38l-4 32a5 5 0 0 1-5 4.500H22a5 5 0 0 1-5-4.500Z" fill="var(--sunken)" stroke="var(--line)" strokeWidth="2" />
        <rect x="9" y="16" width="46" height="8" rx="4" fill="var(--taro)" />
        <path d="M24 38q3-2.500 6 0M34 38q3-2.500 6 0M28 47q4-3.500 8 0" stroke="var(--muted)" strokeWidth="2.500" strokeLinecap="round" fill="none" />
      </svg>
      <h1 className="text-3xl">{title}</h1>
      {children && <div className="text-lg text-muted text-pretty">{children}</div>}
      {action}
    </div>
  );
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="w-[min(92vw,30rem)] rounded-card bg-surface p-0 text-ink backdrop:bg-night/60"
      aria-label={title}
    >
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-2xl">{title}</h2>
            <IconButton label="Cerrar" onClick={onClose} quiet><X className="size-5" /></IconButton>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
