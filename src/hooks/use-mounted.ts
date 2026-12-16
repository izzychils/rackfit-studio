import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** False on the server and during the first render, true afterwards. */
export const useMounted = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
