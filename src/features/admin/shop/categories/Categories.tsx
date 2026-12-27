'use client';

import { useState } from 'react';
import { Badge, Button, Select, Skeleton, Switch, TextField } from '@/components/ui';
import type { ShopCategory } from '@/domain/shop/contract';
import { Failed } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useAction, useResource } from '../../use-resource';
import { categoriesApi } from '../api';
import { useMay } from '../session';
import styles from './Categories.module.css';

const NONE = '';

export function Categories() {
  const { data, error, reload } = useResource('categories', categoriesApi.list);
  const may = useMay('catalog.write');
  return (
    <>
      <PageHead title="Categories" lead="How pieces are grouped. A category can sit inside another one, one level deep." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={320} />}
      {data && (
        <ul className={styles.tree}>
          {data.map((c) => (
            <Row key={`${c.id}-${c.name}-${c.active}-${c.parentId}`} category={c} all={data} may={may} onChange={reload} />
          ))}
        </ul>
      )}
      {data && may && (
        <Panel title="Add a category">
          <CategoryForm all={data} onDone={reload} />
        </Panel>
      )}
    </>
  );
}

function Row({
  category,
  all,
  may,
  onChange,
}: {
  category: ShopCategory;
  all: readonly ShopCategory[];
  may: boolean;
  onChange: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const { name, active, products, parentId } = category;
  return (
    <li data-child={parentId !== null}>
      <div className={styles.line}>
        <p>
          <strong>{name}</strong>
          <span>
            {products} {products === 1 ? 'piece' : 'pieces'}
          </span>
        </p>
        {!active && <Badge>Hidden</Badge>}
        {may && (
          <Button size="small" tone="secondary" onClick={() => setEditing(!editing)} aria-expanded={editing}>
            {editing ? 'Close' : 'Edit'}
            <span className="sr-only"> {name}</span>
          </Button>
        )}
      </div>
      {editing && <CategoryForm category={category} all={all} onDone={onChange} />}
    </li>
  );
}

function CategoryForm({ category, all, onDone }: { category?: ShopCategory; all: readonly ShopCategory[]; onDone: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [name, setName] = useState(category?.name ?? '');
  const [parentId, setParentId] = useState(category?.parentId ?? NONE);
  const [active, setActive] = useState(category?.active ?? true);
  // Only a category without a parent can hold others, and one that holds others cannot move into another.
  const holds = category !== undefined && all.some((c) => c.parentId === category.id);
  const parents = all.filter((c) => c.parentId === null && c.id !== category?.id);
  const save = () =>
    void run(async () => {
      const body = { name, parentId: parentId || null, active };
      await (category ? categoriesApi.update(category.id, body) : categoriesApi.add(body));
      if (!category) setName('');
      onDone();
    });
  return (
    <form
      className={panel.stack}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className={panel.columns}>
        <TextField
          label="Name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.currentTarget.value)}
          error={fieldError('name')}
        />
        {!holds && (
          <div className={styles.inside}>
            <Select
              label="Inside"
              value={parentId}
              options={[
                { value: NONE, label: 'Nothing, it stands alone' },
                ...parents.map((c) => ({ value: c.id, label: c.name })),
              ]}
              onChange={setParentId}
            />
          </div>
        )}
      </div>
      {category && (
        <Switch checked={active} onChange={setActive}>
          Show it in the shop
        </Switch>
      )}
      {error && error.fields.every((f) => f.field !== 'name') && <Failed error={error} />}
      <div className={panel.row}>
        <Button type="submit" disabled={busy} {...(!category && { icon: 'plus' as const })}>
          {busy ? 'Saving…' : category ? 'Save' : 'Add it'}
        </Button>
      </div>
    </form>
  );
}
