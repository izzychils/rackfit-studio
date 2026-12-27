import { useState } from 'react';
import { ApiFailure } from '@/lib/api';
import type { AdminProduct, NewProduct } from '../api';
import { useAction } from '../use-resource';
import type { Fields } from './product-fields';
import { readFields } from './read-fields';

export interface FormPart {
  fields: Fields;
  set: (change: Partial<Fields>) => void;
  /** What is wrong with one field. */
  errorFor: (field: string) => string | undefined;
}

/** The form's text, its mistakes, and one change at a time. */
export function useProductForm(opening: () => Fields, before: AdminProduct | null) {
  const [fields, setFields] = useState(opening);
  const [dirty, setDirty] = useState(false);
  const { busy, error, run, fieldError } = useAction();
  return {
    part: {
      fields,
      set: (change: Partial<Fields>) => {
        setDirty(true);
        setFields((f) => ({ ...f, ...change }));
      },
      errorFor: fieldError,
    } satisfies FormPart,
    dirty,
    busy,
    error,
    /** Checks the form, and sends it only when nothing is wrong. */
    send: (work: (product: NewProduct) => Promise<unknown>) =>
      run(async () => {
        const read = readFields(fields, before);
        if (read.ok) return work(read.value);
        const count = read.errors.length;
        const message =
          count === 1 ? 'One thing needs a look. It is marked below.' : `${count} things need a look. They are marked below.`;
        throw new ApiFailure(422, message, { errors: read.errors });
      }),
  };
}
