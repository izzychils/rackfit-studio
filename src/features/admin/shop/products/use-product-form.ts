import { useState } from 'react';
import { ApiFailure } from '@/lib/api';
import { useAction } from '../../use-resource';
import { readFields, type Fields } from './product-fields';

/** The form's text, its mistakes, and one change at a time. */
export function useProductForm(opening: () => Fields) {
  const [fields, setFields] = useState(opening);
  const [dirty, setDirty] = useState(false);
  const { busy, error, run } = useAction();
  /** Only the exact field. A row says what is wrong with that row. */
  const errorFor = (field: string): string | undefined => error?.fields.find((f) => f.field === field)?.message;
  return {
    fields,
    dirty,
    busy,
    error,
    run,
    errorFor,
    set: (change: Partial<Fields>) => {
      setDirty(true);
      setFields((f) => ({ ...f, ...change }));
    },
    saved: () => setDirty(false),
    /** The form as the server takes it. Throws what is wrong, so nothing half-right is sent. */
    read: (id?: string) => {
      const read = readFields(fields, id);
      if (read.ok) return read.value;
      const count = read.errors.length;
      const message = count === 1 ? read.errors[0]!.message : `${count} things need a look. They are marked below.`;
      throw new ApiFailure(422, message, { errors: read.errors });
    },
  };
}
