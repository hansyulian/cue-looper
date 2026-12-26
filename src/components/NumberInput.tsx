import { useRef, useState } from 'react';

type NumberInputProps = {
  /** Leave out when there is no value yet; the field is then empty. */
  value?: number;
  onCommit: (value: number) => void;
  label: string;
  placeholder?: string;
  min: number;
  max: number;
  /** Decimal places shown. Default 0. */
  decimals?: number;
  className?: string;
};

/** Editable number. Commits on blur or Enter, Escape reverts, out-of-range turns red. */
export function NumberInput(props: NumberInputProps) {
  const {
    value,
    onCommit,
    label,
    placeholder,
    min,
    max,
    decimals = 0,
    className,
  } = props;
  const format = (n?: number) => (n === undefined ? '' : n.toFixed(decimals));
  const [text, setText] = useState(format(value));
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const cancelRef = useRef(false);
  // Follow outside changes (detect, tap, nudge buttons) unless the user is typing.
  const shown = editing ? text : format(value);

  const commit = () => {
    setEditing(false);
    if (cancelRef.current) {
      cancelRef.current = false;
      return;
    }
    const parsed = text.trim() === '' ? NaN : Number(text);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onCommit(parsed);
  };

  return (
    <input
      value={shown}
      inputMode="decimal"
      aria-label={label}
      aria-invalid={invalid}
      placeholder={placeholder}
      onFocus={() => {
        setText(format(value));
        setEditing(true);
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          cancelRef.current = true;
          setEditing(false);
          setInvalid(false);
          e.currentTarget.blur();
        }
      }}
      className={`rounded-md border bg-slate-950 px-2 py-1 text-center font-mono text-sm focus:outline-none ${
        invalid
          ? 'border-brand-red'
          : 'border-slate-700 hover:border-slate-600 focus:border-brand-blue'
      } ${className ?? 'w-16'}`}
    />
  );
}
