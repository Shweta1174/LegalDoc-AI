CREATE TABLE auth_verification_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_hash bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT auth_verification_tokens_hash_key UNIQUE (token_hash),
  CONSTRAINT auth_verification_tokens_hash_length_check
    CHECK (octet_length(token_hash) = 32),
  CONSTRAINT auth_verification_tokens_expiry_check
    CHECK (expires_at > created_at),
  CONSTRAINT auth_verification_tokens_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX auth_verification_tokens_user_created_idx
  ON auth_verification_tokens (user_id, created_at DESC);

CREATE INDEX auth_verification_tokens_expiry_idx
  ON auth_verification_tokens (expires_at)
  WHERE consumed_at IS NULL;

COMMENT ON TABLE auth_verification_tokens IS
  'Stores only SHA-256 hashes of single-use email verification tokens.';
