import { useEffect, useState } from 'react';

// Returns `value` after it has stopped changing for `delay` ms. Used so text and
// number filters do not fire an API request on every keystroke.
export default function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
