import { verifyAccessToken } from '../auth/tokens.js'

function unauthorized(response) {
  response.status(401).json({ error: { message: 'Authentication required.' } })
}

export function createAuthenticate({ pool, env }) {
  return async function authenticate(request, response, next) {
    const authorization = request.get('authorization') || ''
    const match = /^Bearer ([^\s]+)$/.exec(authorization)
    if (!match) return unauthorized(response)

    let claims
    try {
      claims = await verifyAccessToken(match[1], env)
    } catch {
      return unauthorized(response)
    }

    if (
      typeof claims.sub !== 'string' ||
      typeof claims.jti !== 'string'
    ) {
      return unauthorized(response)
    }

    try {
      const result = await pool.query(
        `SELECT id
         FROM users
         WHERE id = $1 AND status = 'active' AND email_verified_at IS NOT NULL`,
        [claims.sub],
      )
      if (result.rowCount !== 1) return unauthorized(response)

      request.auth = { userId: result.rows[0].id, tokenId: claims.jti }
      return next()
    } catch (error) {
      return next(error)
    }
  }
}

export function createRequireWorkspaceAccess({ pool, roles }) {
  return function requireWorkspaceAccess(request, response, next) {
    const workspaceId = request.params.workspaceId
    if (!request.auth?.userId || !workspaceId) {
      return response.status(404).json({ error: { message: 'Workspace not found.' } })
    }

    pool
      .query(
        `SELECT w.id AS workspace_id, w.organization_id,
                om.role AS organization_role, wm.role AS workspace_role
         FROM workspaces w
         JOIN organizations o
           ON o.id = w.organization_id AND o.status = 'active'
         JOIN organization_memberships om
           ON om.organization_id = w.organization_id
          AND om.user_id = $2 AND om.status = 'active'
         LEFT JOIN workspace_memberships wm
           ON wm.organization_id = w.organization_id
          AND wm.workspace_id = w.id
          AND wm.user_id = $2 AND wm.status = 'active'
         WHERE w.id = $1 AND w.status = 'active'
           AND (om.role IN ('owner', 'admin') OR wm.user_id IS NOT NULL)`,
        [workspaceId, request.auth.userId],
      )
      .then((result) => {
        if (result.rowCount !== 1) {
          return response
            .status(404)
            .json({ error: { message: 'Workspace not found.' } })
        }
        const isOrganizationAdmin = ['owner', 'admin'].includes(
          result.rows[0].organization_role,
        )
        if (
          roles &&
          !isOrganizationAdmin &&
          !roles.includes(result.rows[0].workspace_role)
        ) {
          return response
            .status(403)
            .json({ error: { message: 'Workspace access is not permitted.' } })
        }
        request.tenant = {
          organizationId: result.rows[0].organization_id,
          workspaceId: result.rows[0].workspace_id,
          organizationRole: result.rows[0].organization_role,
          workspaceRole: result.rows[0].workspace_role,
        }
        return next()
      })
      .catch(next)
  }
}
