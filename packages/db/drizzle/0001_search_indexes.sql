CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

ALTER TABLE "asset"
  ADD COLUMN IF NOT EXISTS "search_vector" tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce("title", '')), 'A') ||
    setweight(to_tsvector('simple', coalesce("description", '')), 'B') ||
    setweight(to_tsvector('simple', coalesce("location_name", '')), 'B') ||
    setweight(to_tsvector('simple', coalesce("original_filename", '')), 'C') ||
    setweight(to_tsvector('simple', coalesce("credit", '')), 'C')
  ) STORED;

CREATE INDEX IF NOT EXISTS "asset_search_vector_idx"
  ON "asset" USING gin ("search_vector");

CREATE INDEX IF NOT EXISTS "asset_title_trgm_idx"
  ON "asset" USING gin ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "asset_location_trgm_idx"
  ON "asset" USING gin ("location_name" gin_trgm_ops);
