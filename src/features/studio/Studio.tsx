'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect } from 'react';
import { AvatarRoom } from '@/features/fitting/AvatarRoom';
import { PhotoRoom } from '@/features/photo/PhotoRoom';
import { ProductPanel } from '@/features/product/ProductPanel';
import { BrowseCaption } from '@/features/rack/BrowseCaption';
import { ProductGrid } from '@/features/rack/ProductGrid';
import { LayerQuestion } from '@/features/wardrobe/LayerQuestion';
import { Header } from './Header';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { hasWebGl } from '@/lib/webgl';
import { restoreOutfit, useSavedOutfit } from './persist';
import { useSelection, useStudio } from './store';
import styles from './Studio.module.css';
import { arrive, toSearch } from './url';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

/** Keeps the address bar and the store saying the same thing. */
function useAddressBar(): void {
  useEffect(() => {
    const read = () => arrive(window.location.search);
    restoreOutfit();
    read();
    if (!hasWebGl()) useStudio.getState().setDisplay('list', 'no-webgl');
    useStudio.getState().hydrate({ ready: true });
    const unsubscribe = useStudio.subscribe((s, before) => {
      const search = toSearch(s);
      if (search === window.location.search) return;
      // Going somewhere new earns a history entry. Changing colour does not.
      const moved = s.stage !== before.stage || s.category !== before.category || s.room !== before.room;
      window.history[moved ? 'pushState' : 'replaceState'](null, '', `${window.location.pathname}${search}`);
    });
    window.addEventListener('popstate', read);
    return () => {
      unsubscribe();
      window.removeEventListener('popstate', read);
    };
  }, []);
}

export function Studio() {
  useAddressBar();
  useSavedOutfit();
  const ready = useStudio((s) => s.ready);
  const still = useReducedMotion();
  const stage = useStudio((s) => s.stage);
  const room = useStudio((s) => s.room);
  const display = useStudio((s) => s.display);
  const reason = useStudio((s) => s.displayReason);
  const setDisplay = useStudio((s) => s.setDisplay);
  const selection = useSelection();

  // Choosing 3D after a warning means "I know". Do not overrule it again.
  const insisted = reason === 'choice';
  const tooSlow = useCallback(() => {
    if (!insisted) setDisplay('list', 'slow');
  }, [insisted, setDisplay]);
  const lost = useCallback(() => setDisplay('list', 'no-webgl'), [setDisplay]);

  const photo = stage === 'fitting' && room === 'photo';
  const threeD = display === '3d' && !photo;
  // The mannequin stands still while the panel beside it scrolls, with 3D or without.
  const page = !threeD && !(stage === 'fitting' && selection);

  return (
    <div className={styles.studio} data-scroll={page || photo}>
      <a className={styles.skip} href="#content">
        Skip to the pieces
      </a>
      <Header />
      <LayerQuestion />
      {ready && threeD && (
        <div className={styles.canvas}>
          <Scene still={still} onTooSlow={tooSlow} onLost={lost} />
        </div>
      )}
      <main id="content" className={styles.main} tabIndex={-1}>
        {stage === 'browse' && (display === '3d' ? <BrowseCaption /> : <ProductGrid />)}
        {stage === 'detail' && selection && <ProductPanel selection={selection} />}
        {stage === 'fitting' && selection && room === 'avatar' && <AvatarRoom selection={selection} />}
        {photo && selection && <PhotoRoom selection={selection} />}
      </main>
    </div>
  );
}
