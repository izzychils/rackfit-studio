import { invalid } from './replies.ts';
import type { Ask } from './types.ts';

/**
 * What the real API takes at each address, copied by name from its
 * /openapi.json on 28 December 2026. It refuses a field it does not know, so
 * the stand-in does too: a wrong name has to fail here, not in the shop.
 * First what has to be there, then what may be.
 */
const RULES: Record<string, readonly [needs: string, may?: string]> = {
  'POST /auth/register': ['name email password'],
  'POST /auth/verify-email': ['email otp'],
  'POST /auth/resend-otp': ['email'],
  'POST /auth/login': ['email password'],
  'POST /auth/forgot-password': ['email'],
  'POST /auth/verify-reset-otp': ['email otp'],
  'POST /auth/reset-password': ['reset_token new_password'],
  'POST /auth/change-password': ['current_password new_password'],
  'PATCH /me': ['', 'name display_name phone default_address'],
  'PUT /me/measurements': ['preset chest waist hip shoulder', 'volume measured unit skin_tone'],
  'POST /me/saved': ['product_id colour_id size_id'],
  'POST /me/saved/sync': ['items'],
  'POST /cart/items': ['product_id colour_id size_id', 'quantity'],
  'PATCH /cart/items/*': ['quantity'],
  'POST /orders': ['address', 'note save_address idempotency_key expected_total'],
  'POST /payments/verify': ['reference'],
  'POST /lookbook/*/report': ['reason', 'note'],
  'POST /admin/products': [
    'id name category summary material price modes sizes defaultSizeId asset rights colorways',
    'stretch hero fresh compareSizeIds easeBands isActive sortOrder',
  ],
  'POST /admin/products/import': ['products'],
  'PATCH /admin/products/*': [
    '',
    'id name category summary material stretch price hero fresh modes sizes defaultSizeId compareSizeIds easeBands asset rights isActive sortOrder',
  ],
  'POST /admin/products/*/colourways': ['id label hex trimHex', 'available sortOrder photo picture'],
  'PATCH /admin/products/*/colourways/*': ['', 'id label hex trimHex available sortOrder'],
  'PUT /admin/products/*/stock': ['items'],
  'POST /admin/products/*/stock/adjust': ['colour_id size_id change'],
  'PATCH /admin/settings': ['', 'delivery_fee designs_need_approval design_report_limit'],
  'PATCH /admin/orders/*': ['', 'status admin_note restock attention_resolved'],
  'POST /admin/orders/*/refund': ['note', 'amount'],
  'POST /admin/designs/*/review': ['action', 'reason'],
};

const words = (text = ''): string[] => text.split(' ').filter(Boolean);
const EXACT = new Map(Object.entries(RULES));
const PATTERNS = Object.entries(RULES).map(([route, rule]) => [new RegExp(`^${route.replaceAll('*', '[^/]+')}$`), rule] as const);

/** The refusal of a body the real API would not take, or null. `path` is the whole of it after /api/v1. */
export function misfit(method: string, path: string, body: Ask['body']): Response | null {
  const route = `${method} ${path}`;
  const rule = EXACT.get(route) ?? PATTERNS.find(([pattern]) => pattern.test(route))?.[1];
  if (!rule) return null;
  const needs = words(rule[0]);
  const known = [...needs, ...words(rule[1])];
  const wrong = [
    ...needs.filter((field) => body[field] === undefined).map((field) => [field, 'Field required'] as const),
    ...Object.keys(body)
      .filter((field) => !known.includes(field))
      .map((field) => [field, 'Extra inputs are not permitted'] as const),
  ];
  return wrong.length > 0 ? invalid(Object.fromEntries(wrong)) : null;
}
