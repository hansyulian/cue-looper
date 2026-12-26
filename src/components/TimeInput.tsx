import { useState } from 'react';
import { formatTime, parseTime } from '../utils/time';

type TimeInputProps = {
  value: number;
  label: string;
  onCommit?: (sec: number) => void;
};

export function TimeInput(props: TimeInputProps) {
  const { value, label, onCommit } = props;
  const [text, setText] = useState(formatTime(value));
  const [invalid, setInvalid] = useState(false);

  function commit() {
    const parsed = parseTime(text);
    if (parsed === undefined) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setText(formatTime(parsed));
    onCommit?.(parsed);
  }

  return (
    <input
      value={text}
      aria-label={label}
      aria-invalid={invalid}
      inputMode="decimal"
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setText(formatTime(value));
          setInvalid(false);
        }
      }}
      className={`w-20 rounded-md border bg-slate-950 px-2 py-1 text-center font-mono text-sm focus:outline-none ${
        invalid
          ? 'border-brand-red'
          : 'border-slate-700 hover:border-slate-600 focus:border-brand-blue'
      }`}
    />
  );
}
