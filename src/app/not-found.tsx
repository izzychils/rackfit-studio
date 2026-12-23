import { NothingHere } from '@/components/layout/NothingHere';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';

/** For addresses outside every section, so it brings its own header. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <NothingHere />
      </main>
      <SiteFooter />
    </>
  );
}
