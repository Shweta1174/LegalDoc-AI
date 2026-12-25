-- Applied by scripts/migrate.js inside a transaction.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  password_hash text NOT NULL,
  display_name text,
  status text NOT NULL DEFAULT 'pending_verification',
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT users_email_nonempty CHECK (length(btrim(email)) > 0),
  CONSTRAINT users_password_hash_argon2id
    CHECK (password_hash LIKE '$argon2id$%'),
  CONSTRAINT users_status_check
    CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted')),
  CONSTRAINT users_deleted_status_check
    CHECK ((status = 'deleted') = (deleted_at IS NOT NULL))
);

CREATE UNIQUE INDEX users_email_lower_uidx ON users (lower(email));

COMMENT ON COLUMN users.password_hash IS
  'Argon2id encoded password hash only; never store plaintext passwords.';

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  created_by_user_id uuid,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT organizations_name_nonempty CHECK (length(btrim(name)) > 0),
  CONSTRAINT organizations_slug_format
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT organizations_status_check
    CHECK (status IN ('active', 'suspended', 'deleted')),
  CONSTRAINT organizations_deleted_status_check
    CHECK ((status = 'deleted') = (deleted_at IS NOT NULL)),
  CONSTRAINT organizations_created_by_user_id_fkey
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX organizations_slug_lower_uidx
  ON organizations (lower(slug));

CREATE TABLE organization_memberships (
  organization_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT organization_memberships_pkey
    PRIMARY KEY (organization_id, user_id),
  CONSTRAINT organization_memberships_role_check
    CHECK (role IN ('owner', 'admin', 'member')),
  CONSTRAINT organization_memberships_status_check
    CHECK (status IN ('active', 'suspended')),
  CONSTRAINT organization_memberships_organization_id_fkey
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT organization_memberships_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE INDEX organization_memberships_user_id_idx
  ON organization_memberships (user_id, organization_id);

CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  created_by_user_id uuid,
  retention_days integer,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT workspaces_organization_id_id_key UNIQUE (organization_id, id),
  CONSTRAINT workspaces_name_nonempty CHECK (length(btrim(name)) > 0),
  CONSTRAINT workspaces_slug_format
    CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT workspaces_retention_days_check
    CHECK (retention_days IS NULL OR retention_days > 0),
  CONSTRAINT workspaces_status_check
    CHECK (status IN ('active', 'archived', 'deleted')),
  CONSTRAINT workspaces_deleted_status_check
    CHECK ((status = 'deleted') = (deleted_at IS NOT NULL)),
  CONSTRAINT workspaces_organization_id_fkey
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE RESTRICT,
  CONSTRAINT workspaces_created_by_user_id_fkey
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT workspaces_organization_slug_key UNIQUE (organization_id, slug)
);

CREATE INDEX workspaces_organization_id_idx
  ON workspaces (organization_id, status);

COMMENT ON COLUMN workspaces.retention_days IS
  'Optional workspace retention override; NULL uses the product default.';

CREATE TABLE workspace_memberships (
  organization_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'viewer',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT workspace_memberships_pkey
    PRIMARY KEY (workspace_id, user_id),
  CONSTRAINT workspace_memberships_role_check
    CHECK (role IN ('manager', 'editor', 'viewer')),
  CONSTRAINT workspace_memberships_status_check
    CHECK (status IN ('active', 'suspended')),
  CONSTRAINT workspace_memberships_workspace_organization_fkey
    FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces(organization_id, id) ON DELETE CASCADE,
  CONSTRAINT workspace_memberships_organization_user_fkey
    FOREIGN KEY (organization_id, user_id)
    REFERENCES organization_memberships(organization_id, user_id) ON DELETE CASCADE
);

CREATE INDEX workspace_memberships_organization_user_idx
  ON workspace_memberships (organization_id, user_id);

COMMENT ON COLUMN workspace_memberships.organization_id IS
  'Repeated to enforce that the member and workspace belong to the same organization.';

CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  uploaded_by_user_id uuid,
  original_filename text NOT NULL,
  storage_provider text NOT NULL DEFAULT 's3',
  storage_key text,
  mime_type text NOT NULL,
  byte_size bigint NOT NULL,
  checksum_sha256 text,
  lifecycle_status text NOT NULL DEFAULT 'active',
  retention_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT documents_workspace_id_id_key UNIQUE (workspace_id, id),
  CONSTRAINT documents_filename_nonempty
    CHECK (length(btrim(original_filename)) > 0),
  CONSTRAINT documents_storage_provider_nonempty
    CHECK (length(btrim(storage_provider)) > 0),
  CONSTRAINT documents_mime_type_nonempty
    CHECK (length(btrim(mime_type)) > 0),
  CONSTRAINT documents_byte_size_check CHECK (byte_size >= 0),
  CONSTRAINT documents_checksum_sha256_check
    CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT documents_lifecycle_status_check
    CHECK (lifecycle_status IN ('active', 'deletion_pending', 'deleted')),
  CONSTRAINT documents_deleted_at_check
    CHECK ((lifecycle_status IN ('deletion_pending', 'deleted')) = (deleted_at IS NOT NULL)),
  CONSTRAINT documents_storage_key_check
    CHECK ((lifecycle_status = 'deleted') = (storage_key IS NULL)),
  CONSTRAINT documents_workspace_id_fkey
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT,
  CONSTRAINT documents_uploaded_by_user_id_fkey
    FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT documents_workspace_storage_key_key
    UNIQUE (workspace_id, storage_key)
);

CREATE INDEX documents_workspace_created_at_idx
  ON documents (workspace_id, created_at DESC);
CREATE INDEX documents_workspace_lifecycle_idx
  ON documents (workspace_id, lifecycle_status);
CREATE INDEX documents_retention_until_idx
  ON documents (retention_until)
  WHERE lifecycle_status <> 'deleted' AND retention_until IS NOT NULL;

COMMENT ON TABLE documents IS
  'Stores document metadata only. File bytes live in object storage, not PostgreSQL.';
COMMENT ON COLUMN documents.storage_key IS
  'Object-storage key; cleared after external object deletion succeeds.';

CREATE TABLE document_processing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  document_id uuid NOT NULL,
  attempt_number integer NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  pipeline_version text NOT NULL,
  error_code text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT document_processing_attempt_number_check
    CHECK (attempt_number > 0),
  CONSTRAINT document_processing_status_check
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  CONSTRAINT document_processing_pipeline_version_nonempty
    CHECK (length(btrim(pipeline_version)) > 0),
  CONSTRAINT document_processing_started_check
    CHECK (status <> 'running' OR started_at IS NOT NULL),
  CONSTRAINT document_processing_completed_check
    CHECK (
      status NOT IN ('succeeded', 'failed', 'cancelled')
      OR completed_at IS NOT NULL
    ),
  CONSTRAINT document_processing_workspace_document_attempt_key
    UNIQUE (workspace_id, document_id, attempt_number),
  CONSTRAINT document_processing_document_fkey
    FOREIGN KEY (workspace_id, document_id)
    REFERENCES documents(workspace_id, id) ON DELETE CASCADE
);

CREATE INDEX document_processing_queue_idx
  ON document_processing (status, created_at);
CREATE INDEX document_processing_workspace_document_idx
  ON document_processing (workspace_id, document_id, created_at DESC);

COMMENT ON COLUMN document_processing.error_code IS
  'Use stable, sanitized error codes; do not store document text or raw secrets.';

CREATE TABLE usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  actor_user_id uuid,
  document_id uuid,
  event_type text NOT NULL,
  quantity numeric(20, 6) NOT NULL,
  unit text NOT NULL,
  idempotency_key text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT usage_records_event_type_nonempty
    CHECK (length(btrim(event_type)) > 0),
  CONSTRAINT usage_records_quantity_check CHECK (quantity > 0),
  CONSTRAINT usage_records_unit_nonempty CHECK (length(btrim(unit)) > 0),
  CONSTRAINT usage_records_metadata_object_check
    CHECK (jsonb_typeof(metadata) = 'object'),
  CONSTRAINT usage_records_workspace_id_fkey
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE RESTRICT,
  CONSTRAINT usage_records_actor_user_id_fkey
    FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT usage_records_workspace_document_fkey
    FOREIGN KEY (workspace_id, document_id)
    REFERENCES documents(workspace_id, id) ON DELETE SET NULL (document_id)
);

CREATE INDEX usage_records_workspace_occurred_at_idx
  ON usage_records (workspace_id, occurred_at DESC);
CREATE INDEX usage_records_workspace_event_occurred_at_idx
  ON usage_records (workspace_id, event_type, occurred_at DESC);
CREATE UNIQUE INDEX usage_records_workspace_idempotency_uidx
  ON usage_records (workspace_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

COMMENT ON TABLE usage_records IS
  'Append-only usage events. Application code should add correction events rather than update or delete history.';
COMMENT ON COLUMN usage_records.metadata IS
  'Allowlisted, non-sensitive event attributes only; never put credentials or document contents here.';

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid,
  workspace_id uuid,
  actor_user_id uuid,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  request_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_action_nonempty CHECK (length(btrim(action)) > 0),
  CONSTRAINT audit_logs_metadata_object_check
    CHECK (jsonb_typeof(metadata) = 'object'),
  CONSTRAINT audit_logs_workspace_requires_organization
    CHECK (workspace_id IS NULL OR organization_id IS NOT NULL),
  CONSTRAINT audit_logs_actor_user_id_fkey
    FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT audit_logs_organization_id_fkey
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  CONSTRAINT audit_logs_workspace_organization_fkey
    FOREIGN KEY (organization_id, workspace_id)
    REFERENCES workspaces(organization_id, id) ON DELETE SET NULL (workspace_id)
);

CREATE INDEX audit_logs_organization_created_at_idx
  ON audit_logs (organization_id, created_at DESC);
CREATE INDEX audit_logs_workspace_created_at_idx
  ON audit_logs (workspace_id, created_at DESC)
  WHERE workspace_id IS NOT NULL;
CREATE INDEX audit_logs_actor_created_at_idx
  ON audit_logs (actor_user_id, created_at DESC)
  WHERE actor_user_id IS NOT NULL;

COMMENT ON TABLE audit_logs IS
  'Append-only security and activity events; record identifiers and allowlisted metadata, never document contents, credentials, tokens, or connection strings.';
COMMENT ON COLUMN audit_logs.target_id IS
  'Polymorphic target identifier; target_type identifies its entity and no target content is copied here.';
