import { useEffect, useRef, useState } from 'react';

/**
 * A text input that reports its value only after the user stops typing for `delayMs`.
 * Used for search and text filters so we do not send a request on every keystroke.
 */
export default function DebouncedInput({ value, onChange, delayMs = 300, ...inputProps }) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  const timer = useRef(null);

  // When the value changes from outside (for example "Clear filters" or the back
  // button), show the new value. This is React's recommended alternative to an effect.
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(event) {
    const next = event.target.value;
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next), delayMs);
  }

  return <input {...inputProps} value={text} onChange={handleChange} />;
}
