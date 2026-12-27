import { useState } from 'react';

/** Which page a folder is turned to, and whether that was by choice. Reading starts at the first. */
export function useChoice() {
  const [{ at, turned }, setChoice] = useState({ at: 0, turned: false });
  const choose = (next: number) => next !== at && setChoice({ at: next, turned: true });
  return { at, turned, choose };
}
