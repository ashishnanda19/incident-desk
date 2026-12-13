import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import DebouncedInput from '../components/DebouncedInput';

// user-event is avoided on purpose: Testing Library's async wrapper waits on a real
// setTimeout, which never fires under Vitest's fake timers and makes every test hang.
// fireEvent is synchronous, so the debounce clock is controlled only by advance().
function setup(props = {}) {
  const onChange = vi.fn();
  const utils = render(
    <DebouncedInput value="" onChange={onChange} placeholder="Search" {...props} />,
  );
  return { onChange, input: screen.getByPlaceholderText('Search'), ...utils };
}

// Types text one character at a time, the way a user would.
function type(input, text) {
  for (const char of text) {
    fireEvent.change(input, { target: { value: input.value + char } });
  }
}

function advance(ms) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('DebouncedInput', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('shows what the user types straight away, without calling onChange', () => {
    const { input, onChange } = setup();

    type(input, 'db');

    expect(input).toHaveValue('db');
    expect(onChange).not.toHaveBeenCalled();
  });

  test('calls onChange only after the default 300ms delay', () => {
    const { input, onChange } = setup();

    type(input, 'db');

    advance(299);
    expect(onChange).not.toHaveBeenCalled();

    advance(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('db');
  });

  test('restarts the delay on every keystroke and reports only the final text', () => {
    const { input, onChange } = setup();

    type(input, 'a');
    advance(200);
    type(input, 'b');
    advance(200);
    type(input, 'c');

    // 400ms have passed since the first key, but never 300ms since the latest one.
    expect(onChange).not.toHaveBeenCalled();

    advance(299);
    expect(onChange).not.toHaveBeenCalled();

    advance(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('abc');
  });

  test('respects a custom delayMs', () => {
    const { input, onChange } = setup({ delayMs: 1000 });

    type(input, 'x');

    advance(999);
    expect(onChange).not.toHaveBeenCalled();

    advance(1);
    expect(onChange).toHaveBeenCalledWith('x');
  });

  test('does not call onChange again once the delay has fired and nothing else is typed', () => {
    const { input, onChange } = setup();

    type(input, 'x');
    advance(300);
    advance(5000);

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('shows a new value from outside without calling onChange', () => {
    const { rerender, input, onChange } = setup({ value: 'old' });
    expect(input).toHaveValue('old');

    rerender(<DebouncedInput value="" onChange={onChange} placeholder="Search" />);

    expect(input).toHaveValue('');
    advance(1000);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('drops a pending call when the component unmounts', () => {
    const { input, onChange, unmount } = setup();

    type(input, 'db');
    unmount();
    advance(1000);

    expect(onChange).not.toHaveBeenCalled();
  });

  test('passes other props through to the input', () => {
    setup({ 'aria-label': 'Search incidents', type: 'search' });

    expect(screen.getByLabelText('Search incidents')).toHaveAttribute('type', 'search');
  });
});
