import {createHash} from 'node:crypto';

import {database} from '../database.js';

export interface StoredAuthSession {
  displayName: string;
  expiresAt: string;
  issuedAt: string;
  username: string;
}

const insertAuthSessionStatement = database.prepare(`
  INSERT INTO auth_sessions (
    token_hash,
    username,
    display_name,
    issued_at,
    expires_at,
    revoked_at
  )
  VALUES (
    @tokenHash,
    @username,
    @displayName,
    @issuedAt,
    @expiresAt,
    ''
  )
`);

const getAuthSessionStatement = database.prepare(`
  SELECT
    username,
    display_name AS displayName,
    issued_at AS issuedAt,
    expires_at AS expiresAt
  FROM auth_sessions
  WHERE token_hash = @tokenHash
    AND revoked_at = ''
    AND expires_at > @now
`);

const revokeAuthSessionStatement = database.prepare(`
  UPDATE auth_sessions
  SET revoked_at = @revokedAt
  WHERE token_hash = @tokenHash
    AND revoked_at = ''
`);

const deleteExpiredAuthSessionsStatement = database.prepare(`
  DELETE FROM auth_sessions
  WHERE expires_at <= ?
`);

export function saveAuthSession(session: StoredAuthSession & {token: string}) {
  insertAuthSessionStatement.run({
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    issuedAt: session.issuedAt,
    tokenHash: hashAuthToken(session.token),
    username: session.username,
  });
}

export function findActiveAuthSession(token: string, now = new Date()): StoredAuthSession | null {
  const row = getAuthSessionStatement.get({
    now: now.toISOString(),
    tokenHash: hashAuthToken(token),
  }) as StoredAuthSession | undefined;

  return row ?? null;
}

export function revokeAuthSession(token: string, revokedAt = new Date()) {
  revokeAuthSessionStatement.run({
    revokedAt: revokedAt.toISOString(),
    tokenHash: hashAuthToken(token),
  });
}

export function deleteExpiredAuthSessions(now = new Date()) {
  deleteExpiredAuthSessionsStatement.run(now.toISOString());
}

function hashAuthToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
