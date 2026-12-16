import Link from 'next/link';
import styles from './Breadcrumbs.module.css';

export function Breadcrumbs({ trail, here }: { trail: readonly { label: string; href: string }[]; here: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={styles.trail}>
        {trail.map((t) => (
          <li key={t.href}>
            <Link href={t.href}>{t.label}</Link>
          </li>
        ))}
        <li aria-current="page">{here}</li>
      </ol>
    </nav>
  );
}
