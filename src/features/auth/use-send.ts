import { useEffect, useState } from 'react';
import { mistakesFrom, type Mistakes } from '@/lib/form';

/** A sleeping server takes the best part of a minute to wake up. Say so before anybody gives up. */
const SLOW_MS = 6000;

/** Sends one form at a time, and keeps what was wrong with it. */
export function useSend() {
  const [mistakes, setMistakes] = useState<Mistakes>({});
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [busy]);

  /** Returns whether it went through. */
  const send = async (work: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setMistakes({});
    try {
      await work();
      return true;
    } catch (error) {
      setMistakes(mistakesFrom(error));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { mistakes, setMistakes, busy, slow, send };
}
