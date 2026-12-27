/** Products, stock, people, carts, orders and payments. Money is always kobo. */
export const shop = /* sql */ `
create table vendors (
  id text primary key,
  name text not null,
  created_at timestamptz not null default now()
);
create table stores (
  id text primary key,
  vendor_id text not null references vendors,
  name text not null,
  currency text not null default 'NGN',
  support_email text not null default '',
  support_phone text not null default '',
  tax_basis_points integer not null default 750 check (tax_basis_points between 0 and 5000),
  tax_included boolean not null default true,
  updated_at timestamptz not null default now()
);
create table categories (
  id text primary key,
  vendor_id text not null references vendors,
  parent_id text references categories,
  name text not null,
  position integer not null default 0,
  active boolean not null default true,
  unique (vendor_id, name)
);
create table products (
  id text primary key,
  vendor_id text not null references vendors,
  category_id text not null references categories,
  name text not null,
  summary text not null default '',
  material text not null default '',
  stretch text check (stretch in ('none', 'low', 'high')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  size_system text not null default 'alpha',
  measurement_type text not null default 'garment' check (measurement_type in ('garment', 'body')),
  size_chart_version integer not null default 1,
  sample boolean not null default false,
  source text not null default 'shop',
  print_width_cm real,
  print_height_cm real,
  print_sides text[] not null default '{}',
  design_fee_kobo bigint not null default 0 check (design_fee_kobo >= 0),
  design_days integer not null default 0 check (design_days between 0 and 60),
  position integer not null default 0,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_by_category on products (vendor_id, category_id);
create table size_charts (
  product_id text not null references products on delete cascade,
  version integer not null,
  sizes jsonb not null,
  created_at timestamptz not null default now(),
  primary key (product_id, version)
);
create table product_colors (
  product_id text not null references products on delete cascade,
  id text not null,
  label text not null,
  hex text not null,
  picture text,
  position integer not null default 0,
  primary key (product_id, id)
);
create table variants (
  id text primary key,
  vendor_id text not null references vendors,
  product_id text not null references products,
  color_id text not null,
  size_id text not null,
  size_label text not null,
  sku text not null,
  price_kobo bigint not null check (price_kobo >= 0),
  stock integer not null default 0 check (stock >= 0),
  reserved integer not null default 0 check (reserved >= 0 and reserved <= stock),
  active boolean not null default true,
  position integer not null default 0,
  version integer not null default 1,
  unique (vendor_id, sku),
  unique (product_id, color_id, size_id)
);
create table stock_moves (
  id bigint generated always as identity primary key,
  variant_id text not null references variants,
  change integer not null,
  stock_after integer not null,
  reason text not null,
  note text not null default '',
  actor text not null,
  order_id text,
  created_at timestamptz not null default now()
);
create index stock_moves_by_variant on stock_moves (variant_id, id desc);
create table media (
  id text primary key,
  vendor_id text not null references vendors,
  kind text not null check (kind in ('product', 'artwork', 'preview')),
  owner text not null,
  type text not null,
  bytes bytea not null,
  width integer not null,
  height integer not null,
  created_at timestamptz not null default now()
);

create table users (
  id text primary key,
  email text not null unique,
  name text not null,
  phone text not null default '',
  password text,
  address jsonb,
  demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table user_sessions (
  token_hash text primary key,
  user_id text not null references users on delete cascade,
  expires_at timestamptz not null
);
create table staff (
  user_id text not null references users on delete cascade,
  vendor_id text not null references vendors,
  role text not null check (role in ('owner', 'admin', 'editor', 'fulfilment', 'support')),
  created_at timestamptz not null default now(),
  primary key (user_id, vendor_id)
);
create table outfits (
  user_id text primary key references users on delete cascade,
  revision integer not null,
  slots jsonb not null,
  body jsonb,
  updated_at timestamptz not null default now()
);

create table designs (
  id text primary key,
  vendor_id text not null references vendors,
  owner text not null,
  product_id text not null references products,
  revision integer not null,
  parent_id text,
  document jsonb not null,
  preview_id text references media,
  created_at timestamptz not null default now()
);
create table carts (
  id text primary key,
  token_hash text unique,
  user_id text unique references users on delete cascade,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
create table cart_lines (
  id text primary key,
  cart_id text not null references carts on delete cascade,
  variant_id text not null references variants,
  design_id text not null default '',
  quantity integer not null check (quantity between 1 and 20),
  added_at timestamptz not null default now(),
  unique (cart_id, variant_id, design_id)
);
create table idempotency (
  scope text not null,
  key text not null,
  created_at timestamptz not null default now(),
  primary key (scope, key)
);

create table delivery_policies (
  id text primary key,
  vendor_id text not null references vendors,
  name text not null,
  states text[] not null,
  fee_kobo bigint not null check (fee_kobo >= 0),
  min_days integer not null check (min_days >= 0),
  max_days integer not null,
  cutoff_hour integer not null default 14 check (cutoff_hour between 0 and 24),
  active boolean not null default true,
  position integer not null default 0,
  version integer not null default 1,
  check (max_days >= min_days)
);
create table closed_days (
  vendor_id text not null references vendors,
  day date not null,
  note text not null default '',
  primary key (vendor_id, day)
);
create table discounts (
  vendor_id text not null references vendors,
  code text not null,
  percent integer not null default 0 check (percent between 0 and 100),
  amount_kobo bigint not null default 0 check (amount_kobo >= 0),
  minimum_kobo bigint not null default 0 check (minimum_kobo >= 0),
  max_uses integer check (max_uses > 0),
  used integer not null default 0,
  active boolean not null default true,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (vendor_id, code)
);
create table quotes (
  id text primary key,
  cart_id text not null references carts on delete cascade,
  body jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table orders (
  id text primary key,
  number text not null unique,
  vendor_id text not null references vendors,
  user_id text references users on delete set null,
  cart_id text,
  access_token text not null unique,
  request_key text not null unique,
  name text not null,
  email text not null,
  phone text not null,
  address jsonb not null,
  quote jsonb not null,
  discount_code text,
  total_kobo bigint not null check (total_kobo >= 0),
  currency text not null,
  payment_status text not null check (payment_status in ('pending', 'paid', 'failed', 'expired', 'review')),
  status text not null check (status in ('waiting', 'new', 'processing', 'dispatched', 'delivered', 'cancelled')),
  holds_stock boolean not null,
  reserved_until timestamptz,
  eta_from date not null,
  eta_to date not null,
  practice boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index orders_by_vendor on orders (vendor_id, created_at desc);
create index orders_by_user on orders (user_id, created_at desc);
create index orders_holding on orders (reserved_until) where holds_stock;
create table order_lines (
  id text primary key,
  order_id text not null references orders,
  position integer not null,
  product_id text not null,
  variant_id text not null references variants,
  sku text not null,
  name text not null,
  color text not null,
  size text not null,
  material text not null,
  picture text,
  quantity integer not null check (quantity > 0),
  unit_kobo bigint not null,
  design_id text,
  design_fee_kobo bigint not null default 0
);
create index order_lines_by_order on order_lines (order_id, position);
create table order_events (
  id bigint generated always as identity primary key,
  order_id text not null references orders,
  kind text not null,
  message text not null,
  actor text not null,
  for_buyer boolean not null default true,
  created_at timestamptz not null default now()
);
create index order_events_by_order on order_events (order_id, id);
create table payments (
  reference text primary key,
  order_id text not null references orders,
  provider text not null,
  amount_kobo bigint not null,
  currency text not null,
  status text not null check (status in ('started', 'success', 'failed', 'mismatch')),
  url text,
  outcome text,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);
create index payments_by_order on payments (order_id);
create table webhook_events (
  id text primary key,
  type text not null,
  reference text,
  created_at timestamptz not null default now()
);
create table audit (
  id bigint generated always as identity primary key,
  vendor_id text not null references vendors,
  actor_id text not null,
  actor text not null,
  action text not null,
  entity text not null,
  entity_id text not null,
  reason text not null default '',
  detail jsonb,
  created_at timestamptz not null default now()
);
create index audit_by_vendor on audit (vendor_id, id desc);

-- What somebody agreed to pay never changes afterwards, whatever a bug or a person tries.
create function keep_order_as_agreed() returns trigger language plpgsql as $$
begin
  if new.quote is distinct from old.quote or new.total_kobo <> old.total_kobo or new.currency <> old.currency then
    raise exception 'the agreed total of an order cannot change';
  end if;
  return new;
end $$;
create trigger orders_keep_total before update on orders for each row execute function keep_order_as_agreed();
create function keep_order_lines() returns trigger language plpgsql as $$
begin
  raise exception 'the lines of an order cannot change';
end $$;
create trigger order_lines_keep before update or delete on order_lines for each row execute function keep_order_lines();
`;
