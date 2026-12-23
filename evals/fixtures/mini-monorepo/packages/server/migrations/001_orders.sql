CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE customers (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE
);
CREATE INDEX customers_name_trgm ON customers USING gin (name gin_trgm_ops);

CREATE TABLE orders (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id integer NOT NULL REFERENCES customers (id),
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'confirmed')),
    legacy_ref text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_customer_id ON orders (customer_id);
CREATE INDEX orders_created_at ON orders (created_at DESC);

CREATE TABLE order_lines (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id integer NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    price_cents integer NOT NULL CHECK (price_cents >= 0)
);
CREATE INDEX order_lines_order_id ON order_lines (order_id);

CREATE TABLE daily_totals (
    day date NOT NULL,
    customer_id integer NOT NULL REFERENCES customers (id),
    cents bigint NOT NULL,
    PRIMARY KEY (day, customer_id)
);
CREATE INDEX daily_totals_customer_id ON daily_totals (customer_id);
