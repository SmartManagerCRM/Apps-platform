-- SmartManager corporate website — PostgreSQL schema (idempotent)
-- All user-facing copy is stored in `translations` JSONB keyed by locale: { "en": {...}, "fr": {...}, "ar": {...} }

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text,
  name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','content_manager','support_manager','super_admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
  email_verified_at timestamptz,
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en','fr','ar')),
  google_sub text UNIQUE,
  deletion_requested_at timestamptz,
  failed_logins int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_hash text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS email_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('verify','reset')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  sort int NOT NULL DEFAULT 0,
  translations jsonb NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS payment_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,                 -- adapter key in code, e.g. 'hosted-link'
  display_name text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,   -- never enabled until configured
  secret_env_name text,                     -- NAME of env var holding the webhook secret (never the secret)
  config jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  product_type text NOT NULL DEFAULT 'saas' CHECK (product_type IN ('ai','saas','web-app','desktop','mobile','api')),
  status text NOT NULL DEFAULT 'coming_soon' CHECK (status IN ('available','beta','coming_soon','unavailable')),
  pricing_model text NOT NULL DEFAULT 'contact' CHECK (pricing_model IN ('subscription','one_time','lifetime','free','contact')),
  cta_mode text NOT NULL DEFAULT 'learn' CHECK (cta_mode IN ('visit','checkout','download','contact','learn')),
  external_url text,                        -- independent product website, e.g. https://ai-agent.smartmanager.me/
  icon_key text NOT NULL DEFAULT 'cube',
  accent text NOT NULL DEFAULT '#3478F6',
  featured boolean NOT NULL DEFAULT false,
  published boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0,
  checkout_provider_id uuid REFERENCES payment_providers(id) ON DELETE SET NULL,
  translations jsonb NOT NULL DEFAULT '{}', -- {en:{name,tagline,short,description,features[],benefits[],howItWorks[{title,text}],targets[],tech[],faq[{q,a}],seoTitle,seoDescription}}
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'screenshot' CHECK (kind IN ('screenshot','demo-video','logo')),
  url text NOT NULL,                        -- https URL or /media/<file> (public media only)
  alt jsonb NOT NULL DEFAULT '{}',
  sort int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pricing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  code text NOT NULL,
  billing_interval text NOT NULL CHECK (billing_interval IN ('month','year','one_time','lifetime')),
  price_amount numeric(12,2),               -- NULL = price not published
  currency text NOT NULL DEFAULT 'USD',
  provider_id uuid REFERENCES payment_providers(id) ON DELETE SET NULL,
  checkout_url text,                        -- hosted checkout URL (https only)
  provider_product_ref text,
  issues_license boolean NOT NULL DEFAULT false,   -- a paid order on this plan generates a license key
  license_max_activations int NOT NULL DEFAULT 1,
  published boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0,
  translations jsonb NOT NULL DEFAULT '{}', -- {en:{name,description,features[]}}
  UNIQUE (product_id, code)
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  email text NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  plan_id uuid REFERENCES pricing_plans(id) ON DELETE SET NULL,
  provider_id uuid REFERENCES payment_providers(id) ON DELETE SET NULL,
  provider_order_ref text,
  amount numeric(12,2),
  currency text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','refunded','cancelled')),
  receipt_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, provider_order_ref)
);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS orders_email ON orders(lower(email));

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  provider_id uuid REFERENCES payment_providers(id) ON DELETE SET NULL,
  provider_event_id text NOT NULL,
  event_type text NOT NULL,
  amount numeric(12,2),
  currency text,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, provider_event_id)   -- webhook idempotency
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  email text NOT NULL,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  plan_id uuid REFERENCES pricing_plans(id) ON DELETE SET NULL,
  provider_id uuid REFERENCES payment_providers(id) ON DELETE SET NULL,
  provider_subscription_ref text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','past_due','cancelled','expired','paused')),
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  manage_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, provider_subscription_ref)
);

CREATE TABLE IF NOT EXISTS entitlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,                      -- links guest purchases to an account created later
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  subscription_id uuid REFERENCES subscriptions(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired')),
  valid_until timestamptz,                  -- NULL = no expiry (lifetime / one-time)
  access_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ent_user ON entitlements(user_id);
CREATE INDEX IF NOT EXISTS ent_email ON entitlements(lower(email));

CREATE TABLE IF NOT EXISTS licenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  email text,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  entitlement_id uuid REFERENCES entitlements(id) ON DELETE SET NULL,
  license_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired')),
  max_activations int NOT NULL DEFAULT 1,
  expires_at timestamptz,
  license_type text NOT NULL DEFAULT 'lifetime' CHECK (license_type IN ('lifetime','limited','subscription')),
  subscription_id uuid REFERENCES subscriptions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Upgrade path for databases created before license types existed (idempotent).
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS license_type text NOT NULL DEFAULT 'lifetime' CHECK (license_type IN ('lifetime','limited','subscription'));
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS subscription_id uuid REFERENCES subscriptions(id) ON DELETE SET NULL;
UPDATE licenses l SET license_type = 'subscription', subscription_id = e.subscription_id FROM entitlements e WHERE l.entitlement_id = e.id AND e.subscription_id IS NOT NULL AND l.license_type = 'lifetime' AND l.subscription_id IS NULL;
UPDATE licenses SET license_type = 'limited' WHERE license_type = 'lifetime' AND expires_at IS NOT NULL;
CREATE TABLE IF NOT EXISTS license_activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  license_id uuid NOT NULL REFERENCES licenses(id) ON DELETE CASCADE,
  device_label text NOT NULL,
  activated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS downloads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  access text NOT NULL DEFAULT 'purchase' CHECK (access IN ('public','purchase','license')),
  published boolean NOT NULL DEFAULT false,
  translations jsonb NOT NULL DEFAULT '{}'  -- {en:{title,description}}
);
CREATE TABLE IF NOT EXISTS download_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  download_id uuid NOT NULL REFERENCES downloads(id) ON DELETE CASCADE,
  version text NOT NULL,
  os text NOT NULL CHECK (os IN ('windows','macos','linux','android','ios','web')),
  min_os_version text,
  file_key text,                            -- opaque key under STORAGE_DIR (never a public path)
  file_name text,
  file_size bigint,
  sha256 text,
  external_url text,                        -- e.g. official store listing (Google Play / App Store) — used instead of a file
  release_notes jsonb NOT NULL DEFAULT '{}',
  release_date date NOT NULL DEFAULT current_date,
  published boolean NOT NULL DEFAULT false,
  UNIQUE (download_id, version, os),
  CHECK (NOT published OR file_key IS NOT NULL OR external_url IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS download_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid REFERENCES download_versions(id) ON DELETE SET NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  ip_hash text,
  user_agent text,
  result text NOT NULL CHECK (result IN ('granted','denied','not_found')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL,
  sort int NOT NULL DEFAULT 0,
  published boolean NOT NULL DEFAULT true,
  translations jsonb NOT NULL DEFAULT '{}'  -- {en:{q,a}}
);

CREATE TABLE IF NOT EXISTS pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,                -- about, terms, privacy, ...
  kind text NOT NULL DEFAULT 'custom' CHECK (kind IN ('about','legal','custom')),
  published boolean NOT NULL DEFAULT true,
  needs_confirmation boolean NOT NULL DEFAULT false,
  translations jsonb NOT NULL DEFAULT '{}', -- {en:{title,body,seoTitle,seoDescription}}
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','read','resolved','spam')),
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ui_overrides (   -- admin-editable overrides of interface strings
  locale text NOT NULL CHECK (locale IN ('en','fr','ar')),
  key text NOT NULL,
  value text NOT NULL,
  PRIMARY KEY (locale, key)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  entity_id text,
  meta jsonb NOT NULL DEFAULT '{}',
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  hits int NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);

-- Screenshots uploaded from the admin are stored in the database (survive redeploys) and served from /media/<id>.
ALTER TABLE product_media ADD COLUMN IF NOT EXISTS data bytea;
ALTER TABLE product_media ADD COLUMN IF NOT EXISTS mime text;

-- Free trial length (days) shown on the product page, and a link to the pricing page of an independent product website.
-- pricing_url may contain {lang} (replaced by en/fr/ar), e.g. https://ai-agent.smartmanager.me/{lang}/pricing
ALTER TABLE products ADD COLUMN IF NOT EXISTS trial_days int CHECK (trial_days IS NULL OR trial_days BETWEEN 1 AND 365);
ALTER TABLE products ADD COLUMN IF NOT EXISTS pricing_url text;

-- Installable apps are unlocked by the apps activation service (trial / paid). A product maps to its id there
-- (e.g. smartmanager.installments) so licenses created in the admin can unlock the app too.
ALTER TABLE products ADD COLUMN IF NOT EXISTS activation_product_id text;
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS activation_entitlement_id text;
ALTER TABLE licenses ADD COLUMN IF NOT EXISTS activation_sync text;
UPDATE products SET activation_product_id = 'smartmanager.installments' WHERE slug = 'smartmanager-installments' AND activation_product_id IS NULL;
UPDATE products SET activation_product_id = 'smartmanager.loyalty' WHERE slug = 'smartmanager-loyalty' AND activation_product_id IS NULL;
