interface ShopFailure {
  message: string;
  status: number;
  retryable?: boolean;
}

/** Everything that can go wrong in the shop, in words a shopper can act on. */
export const SHOP_FAILURES = {
  INVALID_REQUEST: { message: 'Something in that form needs another look.', status: 422 },
  FORBIDDEN: { message: 'That request came from somewhere else and was blocked.', status: 403 },
  NOT_ALLOWED: { message: 'Your role does not allow this.', status: 403 },
  SIGN_IN_REQUIRED: { message: 'Sign in to see this.', status: 401 },
  WRONG_LOGIN: { message: 'That email and password do not match.', status: 401 },
  EMAIL_TAKEN: { message: 'There is already an account with that email. Sign in instead.', status: 409 },
  TOO_MANY: { message: 'Too many tries. Wait a minute, then try again.', status: 429, retryable: true },
  NOT_FOUND: { message: 'We could not find that.', status: 404 },
  VARIANT_UNAVAILABLE: { message: 'That colour and size is not available right now.', status: 409 },
  NOT_ENOUGH_STOCK: { message: 'There are not that many left.', status: 409 },
  CART_EMPTY: { message: 'Your cart is empty.', status: 409 },
  CART_CHANGED: { message: 'Your cart changed since you last looked. Check it, then continue.', status: 409 },
  OUTFIT_CHANGED: { message: 'This outfit was changed on another device.', status: 409 },
  NO_DELIVERY: { message: 'We do not deliver to that state yet.', status: 422 },
  DISCOUNT_INVALID: { message: 'That code does not work on this order.', status: 422 },
  QUOTE_CHANGED: { message: 'A price, a date or the stock changed. Check the new total before you pay.', status: 409 },
  QUOTE_EXPIRED: { message: 'This total is out of date. We have worked it out again.', status: 409 },
  PAYMENT_OFF: { message: 'Paying is not switched on for this site yet. Your cart is safe.', status: 503 },
  PAYMENT_UNAVAILABLE: {
    message: 'The payment page did not answer. Nothing was charged. Try again in a moment.',
    status: 502,
    retryable: true,
  },
  ORDER_CLOSED: { message: 'This order cannot be paid for any more.', status: 409 },
  WRONG_STEP: { message: 'The order is not ready for that step.', status: 409 },
  CHANGED_MEANWHILE: { message: 'Somebody else changed this first. Reload to see it.', status: 409 },
  SKU_TAKEN: { message: 'Another piece already uses that SKU.', status: 409 },
  NAME_TAKEN: { message: 'That name is already in use.', status: 409 },
  NOT_READY: { message: 'This piece is not ready to publish.', status: 422 },
  IN_USE: { message: 'This is still in use, so it cannot be removed.', status: 409 },
  LAST_OWNER: { message: 'A shop needs at least one owner.', status: 409 },
  OUTSIDE_PRINT_AREA: { message: 'Part of the design is outside the area we can print.', status: 422 },
  DESIGN_NOT_OFFERED: { message: 'This piece cannot be printed on.', status: 422 },
  BAD_PICTURE: { message: 'That file could not be read as a picture. Use a PNG or a JPEG.', status: 415 },
  PICTURE_TOO_LARGE: { message: 'That picture is too large. Use one under 4 MB.', status: 413 },
  UNAVAILABLE: { message: 'The shop is not answering. Try again in a moment.', status: 503, retryable: true },
  INTERNAL: { message: 'Something went wrong on our side. Try again in a moment.', status: 500, retryable: true },
} as const satisfies Record<string, ShopFailure>;

export type ShopFailureCode = keyof typeof SHOP_FAILURES;

export class ShopError extends Error {
  readonly code: ShopFailureCode;
  /** What was wrong with each field of a form. */
  readonly fields: readonly { field: string; message: string }[];
  /** Something the browser needs to recover, such as a fresh quote. */
  readonly detail: Record<string, unknown> | undefined;

  constructor(
    code: ShopFailureCode,
    options: { cause?: unknown; message?: string; fields?: ShopError['fields']; detail?: Record<string, unknown> } = {},
  ) {
    super(options.message ?? SHOP_FAILURES[code].message, { cause: options.cause });
    this.name = 'ShopError';
    this.code = code;
    this.fields = options.fields ?? [];
    this.detail = options.detail;
  }

  get status(): number {
    return SHOP_FAILURES[this.code].status;
  }

  get retryable(): boolean {
    const failure: ShopFailure = SHOP_FAILURES[this.code];
    return failure.retryable ?? false;
  }
}
