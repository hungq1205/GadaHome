-- Posts people write on the website themselves, and the photos they send with them.
CREATE TABLE posts (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     text NOT NULL,                    -- whatever who(request) gives; Accounts will own these ids
  user_name   text NOT NULL,
  form        jsonb NOT NULL,                   -- { home, description } as last sent
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_user ON posts (user_id);

-- One row for each uploaded picture; the file itself is on disk. post_id is empty until the post is sent.
CREATE TABLE photos (
  name        text PRIMARY KEY,                 -- the file's name, random
  user_id     text NOT NULL,
  post_id     bigint REFERENCES posts (id) ON DELETE CASCADE,
  position    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX photos_post ON photos (post_id);
