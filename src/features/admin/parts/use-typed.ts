import { useEffect, useState } from 'react';

const PAUSE_MS = 300;

/** What is being typed, and the same text once the typing pauses, so not every letter is a request. */
export function useTyped(): [text: string, setText: (text: string) => void, settled: string] {
  const [text, setText] = useState('');
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text.trim()), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return [text, setText, settled];
}
