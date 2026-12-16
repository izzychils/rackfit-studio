'use client';

import { useState } from 'react';
import { ButtonLink, Slider } from '@/components/ui';
import { catalog } from '@/content';
import { bodyMeasurements, defaultProfile, PRESETS, setDimension } from '@/domain/avatar/profile';
import { evaluateFit, type PointVerdict } from '@/domain/fit/engine';
import styles from './FitDemo.module.css';
import { RingDiagram } from './RingDiagram';

const VERDICT: Record<PointVerdict, string> = {
  tight: 'Too tight',
  close: 'Close',
  'as-intended': 'As intended',
  roomy: 'Roomy',
  unknown: 'Not known',
};
const SIZES = ['m', 'l', 'xxl'];

/** The studio's own fit rules, on one jacket and one measurement. */
export function FitDemo() {
  const product = catalog.find('halo-bomber')!;
  const [chest, setChest] = useState(98);
  const [min, max] = PRESETS.man.range.chest;
  const body = bodyMeasurements(setDimension(defaultProfile('man'), 'chest', chest, 'slider'));
  const results = SIZES.flatMap((id) => {
    const size = product.sizes.find((s) => s.id === id);
    const point = size && evaluateFit(product, size, body).points.find((p) => p.point === 'chest');
    return size && point ? [{ size, point }] : [];
  });

  return (
    <div className={styles.demo}>
      <div className={styles.text}>
        <h2 className="display">
          A size is <em>a number</em>, not a letter
        </h2>
        <p>
          Every jacket here is cut from a spec sheet. Move the slider and look down from above: the solid shape is a chest, the
          ring is the jacket around it, and the gap is the room you would feel.
        </p>
        <div className={styles.slider}>
          <div>
            <label htmlFor="demo-chest">Chest</label>
            <output htmlFor="demo-chest" className="numeric">
              {chest} cm
            </output>
          </div>
          <Slider
            id="demo-chest"
            label="Chest"
            min={min}
            max={max}
            value={chest}
            valueText={`${chest} centimetres`}
            onChange={setChest}
          />
        </div>
        <ButtonLink href="/studio?item=halo-bomber&room=avatar&size=m&vs=xxl" trailing="arrow">
          See it on the mannequin
        </ButtonLink>
      </div>
      <ul className={styles.sizes}>
        {results.map(({ size, point }) => (
          <li key={size.id} data-verdict={point.verdict}>
            <RingDiagram bodyCm={chest} garmentCm={point.garmentCm ?? 0} />
            <div>
              <strong>{size.label}</strong>
              <span className="numeric">{point.garmentCm} cm around</span>
              <b>{VERDICT[point.verdict]}</b>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
