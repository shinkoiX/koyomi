import {
  createPublicKey,
  createVerify,
  type JsonWebKey as NodeJsonWebKey,
} from 'node:crypto';

export interface OidcIdTokenClaims {
  auth_time: number;
  aud: string | string[];
  email?: string;
  exp: number;
  iat: number;
  iss: string;
  name?: string;
  nonce: string;
  preferred_username?: string;
  sub: string;
  azp?: string;
}

export async function validateIdToken(
  idToken: string,
  input: {
    clientId: string;
    issuer: string;
    jwksUri: string;
    nonce: string;
  },
  fetchImplementation: typeof fetch = fetch,
): Promise<OidcIdTokenClaims | null> {
  const parts = idToken.split('.');

  if (parts.length !== 3) {
    return null;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeJsonRecord(encodedHeader);
  const payload = decodeJsonRecord(encodedPayload);

  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string') {
    return null;
  }

  const jwksResponse = await fetchImplementation(input.jwksUri, {
    headers: {Accept: 'application/json'},
  });

  if (!jwksResponse.ok) {
    return null;
  }

  const publicJwk = findSigningKey(await jwksResponse.json(), header.kid);

  if (
    !publicJwk
    || !verifySignature(encodedHeader, encodedPayload, encodedSignature, publicJwk)
    || !isValidClaims(payload, input)
  ) {
    return null;
  }

  return payload;
}

function findSigningKey(value: unknown, keyId: string): NodeJsonWebKey | null {
  if (!isRecord(value) || !Array.isArray(value.keys)) {
    return null;
  }

  const key = value.keys.find((candidate) => (
    isRecord(candidate)
    && candidate.kid === keyId
    && candidate.alg === 'RS256'
    && candidate.kty === 'RSA'
  ));

  return key as NodeJsonWebKey | undefined ?? null;
}

function verifySignature(
  encodedHeader: string,
  encodedPayload: string,
  encodedSignature: string,
  publicJwk: NodeJsonWebKey,
) {
  try {
    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();
    return verifier.verify(
      createPublicKey({format: 'jwk', key: publicJwk}),
      Buffer.from(encodedSignature, 'base64url'),
    );
  } catch {
    return false;
  }
}

function isValidClaims(
  payload: Record<string, unknown>,
  input: {
    clientId: string;
    issuer: string;
    nonce: string;
  },
): payload is Record<string, unknown> & OidcIdTokenClaims {
  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];

  return (
    payload.iss === input.issuer
    && audiences.every((audience) => typeof audience === 'string')
    && audiences.includes(input.clientId)
    && (audiences.length === 1 || payload.azp === input.clientId)
    && typeof payload.sub === 'string'
    && payload.sub.length > 0
    && typeof payload.exp === 'number'
    && payload.exp > now - 60
    && typeof payload.iat === 'number'
    && payload.iat <= now + 60
    && typeof payload.auth_time === 'number'
    && payload.auth_time <= now + 60
    && payload.nonce === input.nonce
    && (payload.preferred_username === undefined || typeof payload.preferred_username === 'string')
    && (payload.name === undefined || typeof payload.name === 'string')
    && (payload.email === undefined || typeof payload.email === 'string')
  );
}

function decodeJsonRecord(value: string) {
  try {
    const parsedValue = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown;
    return isRecord(parsedValue) ? parsedValue : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null;
}
