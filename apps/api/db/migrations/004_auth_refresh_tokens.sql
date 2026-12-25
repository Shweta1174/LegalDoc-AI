CREATE TABLE auth_refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  family_id uuid NOT NULL,
  token_hash bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT auth_refresh_tokens_hash_key UNIQUE (token_hash),
  CONSTRAINT auth_refresh_tokens_hash_length_check
    CHECK (octet_length(token_hash) = 32),
  CONSTRAINT auth_refresh_tokens_expiry_check
    CHECK (expires_at > created_at),
  CONSTRAINT auth_refresh_tokens_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX auth_refresh_tokens_family_idx
  ON auth_refresh_tokens (family_id);

CREATE INDEX auth_refresh_tokens_user_created_idx
  ON auth_refresh_tokens (user_id, created_at DESC);

CREATE INDEX auth_refresh_tokens_expiry_idx
  ON auth_refresh_tokens (expires_at)
  WHERE revoked_at IS NULL;

COMMENT ON TABLE auth_refresh_tokens IS
  'Stores only hashes of opaque refresh tokens. Used rows are retained for rotation replay detection.';
