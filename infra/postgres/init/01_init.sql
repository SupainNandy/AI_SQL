-- =============================================================================
-- AI SQL & BI Copilot - PostgreSQL Initialization Script
-- =============================================================================
-- Executed automatically by the official Postgres Docker entrypoint on first boot.
-- Provisions:
--   1. Least-privilege roles: `app_user` (for Node/Prisma) and `analytics_reader` (for AI Service)
--   2. Logical databases: `app_db` and `analytics_db` with cross-DB isolation
--   3. E-commerce schema in `analytics_db`: customers, products, orders, order_items
--   4. Deterministic realistic seed data (350 customers, 45 products, 1,200 orders, ~3,000 items)
--   5. Zero-Trust read-only permissions + 5s statement_timeout for `analytics_reader`
--
-- Note: Dev passwords below match .env.example for local Docker Compose.
--       In production, inject credentials via Secrets Manager / Terraform.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Roles & Resource/Timeout Guardrails
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user WITH
            LOGIN
            PASSWORD 'app_user_dev_pw'
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOREPLICATION
            NOBYPASSRLS;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'analytics_reader') THEN
        CREATE ROLE analytics_reader WITH
            LOGIN
            PASSWORD 'analytics_readonly_dev_pw'
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOINHERIT
            NOREPLICATION
            NOBYPASSRLS
            CONNECTION LIMIT 20;
    END IF;
END
$$;

-- Layer 2 SQL Security Guardrails enforced directly by PostgreSQL on the role:
--   - statement_timeout: kills runaway/expensive LLM queries after 5 seconds
--   - lock_timeout: prevents waiting indefinitely behind DDL/maintenance locks
--   - idle_in_transaction_session_timeout: prevents leaked idle transactions
--   - default_transaction_read_only: defaults every session transaction to READ ONLY
ALTER ROLE analytics_reader SET statement_timeout = '5s';
ALTER ROLE analytics_reader SET lock_timeout = '2s';
ALTER ROLE analytics_reader SET idle_in_transaction_session_timeout = '10s';
ALTER ROLE analytics_reader SET default_transaction_read_only = on;

-- -----------------------------------------------------------------------------
-- 2. Logical Databases & Cross-Database Isolation
-- -----------------------------------------------------------------------------
SELECT 'CREATE DATABASE app_db'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'app_db')\gexec

SELECT 'CREATE DATABASE analytics_db'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'analytics_db')\gexec

-- Revoke default PUBLIC access so roles cannot cross between app_db and analytics_db
REVOKE ALL ON DATABASE app_db FROM PUBLIC;
REVOKE ALL ON DATABASE analytics_db FROM PUBLIC;

GRANT CONNECT, TEMPORARY ON DATABASE app_db TO app_user;
GRANT CONNECT ON DATABASE analytics_db TO analytics_reader;

-- Harden `app_db` schema for Prisma / Node.js gateway
\connect app_db

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO app_user;

-- -----------------------------------------------------------------------------
-- 3. `analytics_db` Schema & Indexes
-- -----------------------------------------------------------------------------
\connect analytics_db

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE USAGE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO analytics_reader;

CREATE TABLE IF NOT EXISTS customers (
    customer_id         SERIAL PRIMARY KEY,
    full_name           VARCHAR(120) NOT NULL,
    email               VARCHAR(255) NOT NULL UNIQUE,
    country             VARCHAR(60)  NOT NULL,
    city                VARCHAR(80)  NOT NULL,
    segment             VARCHAR(30)  NOT NULL CHECK (segment IN ('Consumer', 'SMB', 'Enterprise')),
    acquisition_channel VARCHAR(30)  NOT NULL CHECK (acquisition_channel IN ('Organic Search', 'Paid Ads', 'Referral', 'Email', 'Social')),
    created_at          DATE         NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
    product_id     SERIAL PRIMARY KEY,
    sku            VARCHAR(32)    NOT NULL UNIQUE,
    product_name   VARCHAR(150)   NOT NULL,
    category       VARCHAR(60)    NOT NULL,
    sub_category   VARCHAR(60)    NOT NULL,
    unit_cost      NUMERIC(10, 2) NOT NULL CHECK (unit_cost >= 0),
    unit_price     NUMERIC(10, 2) NOT NULL CHECK (unit_price >= unit_cost),
    stock_quantity INTEGER        NOT NULL CHECK (stock_quantity >= 0),
    is_active      BOOLEAN        NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS orders (
    order_id         SERIAL PRIMARY KEY,
    customer_id      INTEGER        NOT NULL REFERENCES customers(customer_id) ON DELETE RESTRICT,
    order_date       DATE           NOT NULL,
    status           VARCHAR(20)    NOT NULL CHECK (status IN ('completed', 'shipped', 'processing', 'cancelled', 'refunded')),
    payment_method   VARCHAR(30)    NOT NULL CHECK (payment_method IN ('credit_card', 'debit_card', 'upi', 'paypal', 'wire_transfer')),
    shipping_country VARCHAR(60)    NOT NULL,
    discount_amount  NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
    total_amount     NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0)
);

CREATE TABLE IF NOT EXISTS order_items (
    order_item_id SERIAL PRIMARY KEY,
    order_id      INTEGER        NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
    product_id    INTEGER        NOT NULL REFERENCES products(product_id) ON DELETE RESTRICT,
    quantity      INTEGER        NOT NULL CHECK (quantity > 0),
    unit_price    NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    line_total    NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
    UNIQUE (order_id, product_id)
);

-- Indexes to keep analytical aggregations & joins fast
CREATE INDEX IF NOT EXISTS idx_customers_country  ON customers(country);
CREATE INDEX IF NOT EXISTS idx_customers_segment  ON customers(segment);
CREATE INDEX IF NOT EXISTS idx_products_category  ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_order_date  ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_status      ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order  ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_prod   ON order_items(product_id);

-- Table & key column comments (helpful for schema-retrieval prompts in Phase 2/6)
COMMENT ON TABLE customers IS 'E-commerce customer profiles, geographic region, segment, and acquisition channel.';
COMMENT ON TABLE products IS 'Product catalog with unit_cost, unit_price, category hierarchy, and inventory level.';
COMMENT ON TABLE orders IS 'Customer order headers with status, payment method, discount, and net total_amount.';
COMMENT ON TABLE order_items IS 'Line-item breakdown per order with quantity, snapshot unit_price, and line_total.';

-- -----------------------------------------------------------------------------
-- 4. Strict Read-Only Table Permissions for `analytics_reader`
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

-- Whitelist SELECT only on the 4 analytics tables (no INSERT/UPDATE/DELETE/TRUNCATE)
GRANT SELECT ON TABLE
    customers,
    products,
    orders,
    order_items
TO analytics_reader;
