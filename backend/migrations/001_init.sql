-- Stage 1: collected posts, what was read from them, and the listings people see.
CREATE EXTENSION IF NOT EXISTS postgis;

-- One row per collected post, kept as it arrived.
CREATE TABLE raw_posts (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source          text NOT NULL,                 -- which app or crawl: 'facebook', 'crawl-2026-12-24-group1'
  source_post_id  text NOT NULL,                 -- the app's own post id, or the row number when there is none
  url             text,
  group_name      text,
  poster          text,
  poster_url      text,
  body            text NOT NULL,
  text_hash       text NOT NULL,                 -- same words = same hash, to catch exact reposts
  posted_at       timestamptz,
  first_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now(),
  duplicate_of    bigint REFERENCES raw_posts (id),
  UNIQUE (source, source_post_id)
);
CREATE INDEX raw_posts_text_hash ON raw_posts (text_hash);

-- What a reader (the model, or a hand label) got out of a post. Kept so a post can be read again and compared.
CREATE TABLE extractions (
  raw_post_id  bigint NOT NULL REFERENCES raw_posts (id) ON DELETE CASCADE,
  extractor    text NOT NULL,
  kind         text NOT NULL,
  output       jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (raw_post_id, extractor)
);

-- The final record of one home for rent. null always means "the post did not say".
CREATE TABLE listings (
  id                 bigint PRIMARY KEY,               -- made from the source post, so a rebuild keeps every link
  kind              text NOT NULL CHECK (kind IN ('house', 'room', 'shared_bed')),
  address            text,
  district           text,
  price_from         integer CHECK (price_from > 0),   -- dong per month
  price_to           integer CHECK (price_to > 0),
  negotiable         boolean,
  area_m2            real CHECK (area_m2 > 0),
  bedrooms           smallint,
  bathrooms          smallint,
  floors             smallint,
  on_floor           smallint,
  furnishing         text CHECK (furnishing IN ('full', 'basic', 'empty')),
  private_bathroom   boolean,
  washer             text CHECK (washer IN ('private', 'shared')),
  elevator           boolean,
  balcony_or_yard    boolean,
  car_access         text CHECK (car_access IN ('inside', 'door', 'near', 'none')),
  motorbike_parking  boolean,
  landlord_free      boolean,
  pets               boolean,
  layout             text,
  building           text,
  phones             text[] NOT NULL DEFAULT '{}',     -- only ever sent with one listing's details
  details            jsonb NOT NULL DEFAULT '{}',      -- everything else read from the post (fees, deposit, move-in date...)
  geom               geometry(Point, 4326),            -- longitude, latitude
  place_match        text NOT NULL DEFAULT 'none' CHECK (place_match IN ('building', 'street', 'area', 'district', 'none')),
  status             text NOT NULL CHECK (status IN ('published', 'review', 'hidden', 'expired')),
  posted_at          timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX listings_geom ON listings USING gist (geom);
CREATE INDEX listings_shown ON listings (kind, price_from) WHERE status = 'published';

-- Which posts a listing came from. unit is the position of the home inside a post that offers several.
CREATE TABLE listing_sources (
  listing_id   bigint NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  raw_post_id  bigint NOT NULL REFERENCES raw_posts (id) ON DELETE CASCADE,
  unit         integer NOT NULL,
  PRIMARY KEY (raw_post_id, unit)
);
CREATE INDEX listing_sources_listing ON listing_sources (listing_id);

-- Photo links only. Facebook links stop working at expires_at.
CREATE TABLE media (
  raw_post_id  bigint NOT NULL REFERENCES raw_posts (id) ON DELETE CASCADE,
  position     integer NOT NULL,
  url          text NOT NULL,
  page_url     text,
  expires_at   timestamptz,
  PRIMARY KEY (raw_post_id, position)
);
