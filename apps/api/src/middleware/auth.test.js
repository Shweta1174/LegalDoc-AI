import assert from 'node:assert/strict'
import { test } from 'node:test'
import { issueAccessToken } from '../auth/tokens.js'
import {
  createAuthenticate,
  createRequireWorkspaceAccess,
} from './auth.js'

const env = {
  AUTH_ACCESS_TOKEN_SECRET: Buffer.alloc(32, 7).toString('base64url'),
  AUTH_ACCESS_TOKEN_ISSUER: 'legal-doc-api-test',
  AUTH_ACCESS_TOKEN_AUDIENCE: 'legal-doc-app-test',
  AUTH_ACCESS_TOKEN_TTL_SECONDS: 600,
}

function responseMock() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      this.body = body
      return this
    },
  }
}

async function runMiddleware(middleware, request) {
  const response = responseMock()
  let nextCalled = false
  let nextError
  await middleware(request, response, (error) => {
    nextCalled = true
    nextError = error
  })
  return { response, nextCalled, nextError }
}

async function authenticatedRequest(userId, userStatus) {
  const token = await issueAccessToken(userId, env)
  const middleware = createAuthenticate({
    env,
    pool: {
      async query(_sql, params) {
        assert.equal(params[0], userId)
        assert.match(_sql, /status = 'active' AND email_verified_at IS NOT NULL/)
        return userStatus === 'active'
          ? {
              rowCount: 1,
              rows: [{ id: userId }],
            }
          : { rowCount: 0, rows: [] }
      },
    },
  })
  const request = {
    get(name) {
      return name === 'authorization' ? `Bearer ${token}` : undefined
    },
  }
  return { ...(await runMiddleware(middleware, request)), request }
}

test('active verified users pass authentication', async () => {
  const userId = '4d9b4046-1b86-469c-9341-c7b9684b0cb0'
  const { response, nextCalled, request } = await authenticatedRequest(
    userId,
    'active',
  )

  assert.equal(nextCalled, true)
  assert.equal(response.statusCode, undefined)
  assert.equal(request.auth.userId, userId)
})

test('suspended and deleted users cannot authenticate', async (t) => {
  for (const status of ['suspended', 'deleted']) {
    await t.test(status, async () => {
      const { response, nextCalled } = await authenticatedRequest(
        '4d9b4046-1b86-469c-9341-c7b9684b0cb0',
        status,
      )
      assert.equal(nextCalled, false)
      assert.equal(response.statusCode, 401)
    })
  }
})

test('organization owners can access workspaces in their organization', async () => {
  const request = {
    auth: { userId: 'user-owner' },
    params: { workspaceId: 'workspace-owned' },
  }
  const middleware = createRequireWorkspaceAccess({
    pool: {
      async query(sql, params) {
        assert.match(sql, /om\.role IN \('owner', 'admin'\)/)
        assert.deepEqual(params, ['workspace-owned', 'user-owner'])
        return {
          rowCount: 1,
          rows: [{
            workspace_id: 'workspace-owned',
            organization_id: 'organization-a',
            organization_role: 'owner',
            workspace_role: null,
          }],
        }
      },
    },
  })

  const { nextCalled, response } = await runMiddleware(middleware, request)
  assert.equal(nextCalled, true)
  assert.equal(response.statusCode, undefined)
  assert.equal(request.tenant.organizationId, 'organization-a')
})

test('active workspace membership authorizes a member', async () => {
  const request = {
    auth: { userId: 'user-member' },
    params: { workspaceId: 'workspace-member' },
  }
  const middleware = createRequireWorkspaceAccess({
    pool: {
      async query(_sql, params) {
        assert.deepEqual(params, ['workspace-member', 'user-member'])
        return {
          rowCount: 1,
          rows: [{
            workspace_id: 'workspace-member',
            organization_id: 'organization-a',
            organization_role: 'member',
            workspace_role: 'editor',
          }],
        }
      },
    },
  })

  const { nextCalled } = await runMiddleware(middleware, request)
  assert.equal(nextCalled, true)
  assert.equal(request.tenant.workspaceRole, 'editor')
})

test('workspace role restrictions reject insufficient membership roles', async () => {
  const request = {
    auth: { userId: 'user-viewer' },
    params: { workspaceId: 'workspace-viewer' },
  }
  const middleware = createRequireWorkspaceAccess({
    roles: ['editor', 'manager'],
    pool: {
      async query() {
        return {
          rowCount: 1,
          rows: [{
            workspace_id: 'workspace-viewer',
            organization_id: 'organization-a',
            organization_role: 'member',
            workspace_role: 'viewer',
          }],
        }
      },
    },
  })

  const { nextCalled, response } = await runMiddleware(middleware, request)
  assert.equal(nextCalled, false)
  assert.equal(response.statusCode, 403)
  assert.equal(request.tenant, undefined)
})

test('cross-organization workspace access is rejected', async () => {
  const request = {
    auth: { userId: 'user-other-org' },
    params: { workspaceId: 'workspace-private' },
  }
  const middleware = createRequireWorkspaceAccess({
    pool: {
      async query(_sql, params) {
        assert.deepEqual(params, ['workspace-private', 'user-other-org'])
        return { rowCount: 0, rows: [] }
      },
    },
  })

  const { nextCalled, response } = await runMiddleware(middleware, request)
  assert.equal(nextCalled, false)
  assert.equal(response.statusCode, 404)
  assert.equal(request.tenant, undefined)
})
