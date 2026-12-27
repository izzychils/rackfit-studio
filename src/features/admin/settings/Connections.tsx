import { Badge } from '@/components/ui';
import { Panel } from '../parts/Panel';
import styles from './Settings.module.css';

const NAME: Record<string, string> = {
  paystack: 'Paystack, for payments',
  email: 'Email, for codes and receipts',
  pictures: 'Cloudinary, for pictures',
  clothsy: 'Clothsy, for photo try-on',
};
const plain = (key: string) => key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

/** What the API server is hooked up to. The keys live there, so nothing can be changed here. */
export function Connections({ connected }: { connected: Readonly<Record<string, boolean>> }) {
  const { paystack_live: live, ...services } = connected;
  return (
    <Panel title="Connected" lead="The keys are set on the API server.">
      <ul className={styles.connections}>
        {Object.entries(services).map(([key, on]) => (
          <li key={key}>
            {NAME[key] ?? plain(key)}
            {key === 'paystack' && on && live === false ? (
              <Badge>Test mode</Badge>
            ) : (
              <Badge tone={on ? 'good' : 'alert'}>{on ? 'Connected' : 'Missing'}</Badge>
            )}
          </li>
        ))}
      </ul>
      {services['paystack'] && live === false && (
        <p>In test mode customers can go through checkout, but no real money moves. Do not send out those orders.</p>
      )}
    </Panel>
  );
}
