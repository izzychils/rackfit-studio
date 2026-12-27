import { create } from 'zustand';
import { addressSchema, contactSchema } from '@/domain/shop/contract';
import type { Account } from '@/features/auth/types';

/** What the shopper types. Everything is text until it is checked. */
export interface Details {
  name: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  note: string;
}
export type Field = keyof Details;

interface Form {
  details: Details;
  /** False until the shopper types, so an account may still fill it in. */
  touched: boolean;
  set: (field: Field, value: string) => void;
  fillFrom: (account: Account) => void;
}

const EMPTY: Details = { name: '', email: '', phone: '', street: '', city: '', state: '', note: '' };

/** Lives in this tab's memory, so a look back at the cart does not empty the form. */
export const useDetails = create<Form>()((set) => ({
  details: EMPTY,
  touched: false,
  set: (field, value) => set((s) => ({ touched: true, details: { ...s.details, [field]: value } })),
  fillFrom: ({ name, email, phone, address, guest }) =>
    set((s) => (s.touched || guest ? s : { details: { ...EMPTY, name, email, phone, ...address } })),
}));

const SCHEMAS = [contactSchema, addressSchema] as const;

/** The same rules the server uses, as one message per field. */
export function mistakesIn(details: Details): Partial<Record<Field, string>> {
  const found: Partial<Record<Field, string>> = {};
  for (const schema of SCHEMAS) {
    const read = schema.safeParse(details);
    for (const issue of read.error?.issues ?? []) found[issue.path[0] as Field] ??= issue.message;
  }
  return found;
}

/** Splits the form the way the order wants it. Call only when there are no mistakes. */
export const toRequest = (details: Details) => ({
  contact: contactSchema.parse(details),
  address: addressSchema.parse(details),
});
