import type { Metadata } from 'next';
import { PageHero } from '@/components/layout/PageHero';
import { Section } from '@/components/layout/Section';
import { AccountPanel } from '@/features/auth/AccountPanel';

export const metadata: Metadata = { title: 'Account' };

export default function AccountPage() {
  return (
    <>
      <PageHero title="Your corner" />
      <Section close>
        <AccountPanel />
      </Section>
    </>
  );
}
