import type { ClothsyAccount, Stats } from '../api';
import { formatShare } from '../parts/format';
import { Tile, Tiles } from '../parts/Tile';

/** Three quarters of try-ons should finish inside the target time. */
const SPEED_GOAL = 0.75;
const MODE = { live: 'Live', simulated: 'Simulated', off: 'Off' } as const;

export function TryOnTiles({ stats, account, low }: { stats: Stats; account: ClothsyAccount | null; low: number }) {
  const { totals, speed, today } = stats;
  const finished = totals.ready + totals.failed;
  const share = speed.within_target_share;
  const used = today.global_limit > 0 ? today.global_used / today.global_limit : 0;
  const credits = account?.credits ?? null;
  return (
    <Tiles>
      <Tile
        label="Clothsy credits left"
        value={credits ?? '–'}
        note={
          credits === null
            ? `Photo try-on is ${MODE[today.mode].toLowerCase()}`
            : credits < low
              ? 'Running low'
              : `${totals.credits_used} used in ${stats.days} days`
        }
      />
      <Tile
        label="Used today"
        value={
          <>
            {today.global_used} <small>of {today.global_limit}</small>
          </>
        }
        meter={{ share: used, tone: used >= 0.85 ? 'warn' : 'plain' }}
        note={used >= 1 ? 'Limit reached. It resets at midnight UTC' : 'Everyone together, resets at midnight UTC'}
      />
      <Tile
        label="Worked"
        value={finished > 0 ? formatShare(totals.ready / finished) : '–'}
        note={finished > 0 ? `${totals.ready} of ${finished} finished try-ons` : 'Nothing has finished yet'}
      />
      <Tile
        label={`Done within ${speed.target_seconds} seconds`}
        value={share === null ? '–' : formatShare(share)}
        {...(share !== null && {
          meter: { share, goal: SPEED_GOAL, tone: Math.round(share * 100) >= SPEED_GOAL * 100 ? 'good' : 'warn' } as const,
        })}
        note={
          share === null
            ? 'No live results to time yet'
            : `Goal ${formatShare(SPEED_GOAL)}. Average ${Math.round(speed.average_seconds ?? 0)} s`
        }
      />
    </Tiles>
  );
}
