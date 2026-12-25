-- Supporting indexes keep foreign-key deletes and SET NULL actions efficient.

CREATE INDEX organizations_created_by_user_idx
  ON organizations (created_by_user_id)
  WHERE created_by_user_id IS NOT NULL;

CREATE INDEX workspaces_created_by_user_idx
  ON workspaces (created_by_user_id)
  WHERE created_by_user_id IS NOT NULL;

CREATE INDEX workspace_memberships_organization_workspace_idx
  ON workspace_memberships (organization_id, workspace_id);

CREATE INDEX documents_uploaded_by_user_idx
  ON documents (uploaded_by_user_id)
  WHERE uploaded_by_user_id IS NOT NULL;

CREATE INDEX usage_records_actor_user_idx
  ON usage_records (actor_user_id)
  WHERE actor_user_id IS NOT NULL;

CREATE INDEX usage_records_workspace_document_idx
  ON usage_records (workspace_id, document_id)
  WHERE document_id IS NOT NULL;

CREATE INDEX audit_logs_organization_workspace_idx
  ON audit_logs (organization_id, workspace_id)
  WHERE workspace_id IS NOT NULL;
