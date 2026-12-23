import styles from './StepArt.module.css';

export type Step = 'cut' | 'sew' | 'drape' | 'grow';

/** Half a shirt body, mirrored by the drawings that use it. y = 0 is the shoulder. */
const TORSO = 'M-14 0C-10 9 10 9 14 0L38 7C36 22 38 32 44 42L42 112H-42L-44 42C-38 32 -36 22 -38 7Z';
const SLEEVE = 'M-22 0C-12 -13 12 -13 22 0L15 52H-15Z';

/** One small drawing per step. They say nothing the text beside them does not. */
export function StepArt({ step }: { step: Step }) {
  return (
    <svg className={styles.art} viewBox="0 0 320 200" aria-hidden focusable={false}>
      {DRAWINGS[step]}
    </svg>
  );
}

const DRAWINGS: Record<Step, React.ReactNode> = {
  cut: (
    <>
      <g transform="translate(84 40)">
        <path className={styles.cloth} d={TORSO} />
        <path className={styles.thread} d="M-42 126H42M-42 121v10M42 121v10" />
        <text x="0" y="147">
          54 cm
        </text>
      </g>
      <path className={styles.cloth} d={TORSO} transform="translate(186 40)" />
      <path className={styles.cloth} d={SLEEVE} transform="translate(266 54)" />
      <path className={styles.cloth} d={SLEEVE} transform="translate(266 126)" />
    </>
  ),
  sew: (
    <>
      <path className={styles.cloth} d="M64 34H158C152 78 152 122 158 166H64Z" />
      <path className={styles.second} d="M256 34H162C156 78 156 122 162 166H256Z" />
      <path className={styles.stitch} d="M151 36C145 78 145 122 151 164M169 36C163 78 163 122 169 164" />
      <path className={styles.needle} d="M196 60L160 96M192 58a5 5 0 1 1 6 6" />
      <path className={styles.thread} d="M199 58C226 34 240 62 222 84S246 128 274 108" />
    </>
  ),
  drape: (
    <>
      <g transform="translate(160 0)">
        <circle className={styles.body} cx="0" cy="30" r="14" />
        <path className={styles.body} d="M-8 42h16l34 14 14 74-10 3-14-50 2 117H-34l2-117-14 50-10-3 14-74Z" />
        <path
          className={styles.cloth}
          d="M-13 47C-8 55 8 55 13 47L42 57 58 96 42 104 37 92 43 156C28 164 16 152 2 160S-28 164 -43 156L-37 92 -42 104 -58 96 -42 57Z"
        />
        <path className={styles.fold} d="M-22 96C-18 116 -24 134 -20 152M4 104C8 122 0 136 4 152M24 92C20 114 28 132 24 152" />
      </g>
      <path className={styles.thread} d="M54 62v52M46 105l8 10 8-10M266 62v52M258 105l8 10 8-10" />
    </>
  ),
  grow: (
    <>
      {[0.78, 1, 1.26].map((wide, i) => (
        <g key={wide} transform={`translate(${62 + i * 98} 14) scale(${wide} 1)`}>
          <ellipse className={styles.body} cx="0" cy="22" rx={12 / wide} ry="14" />
          <path className={styles.body} d="M-20 92L-17 178H-3L0 104 3 178H17L20 92Z" />
          <path
            className={styles.cloth}
            d="M-9 40C-6 46 6 46 9 40L28 48 38 84 27 88 24 76 27 116C10 122 -10 122 -27 116L-24 76 -27 88 -38 84 -28 48Z"
          />
        </g>
      ))}
      <path className={styles.thread} d="M104 190H214M206 184l9 6-9 6" />
    </>
  ),
};
