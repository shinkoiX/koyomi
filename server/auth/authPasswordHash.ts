import {pbkdf2Sync, randomBytes, timingSafeEqual} from 'node:crypto';

const passwordHashAlgorithm = 'pbkdf2_sha256';
const passwordHashIterations = 210_000;
const passwordHashKeyLength = 32;

export function createAuthPasswordHash(password: string) {
  const salt = randomBytes(16);
  const hash = hashPassword(password, salt, passwordHashIterations);

  return [
    passwordHashAlgorithm,
    String(passwordHashIterations),
    salt.toString('base64url'),
    hash.toString('base64url'),
  ].join('$');
}

export function verifyAuthPasswordHash(password: string, passwordHash: string) {
  const parsedHash = parseAuthPasswordHash(passwordHash);
  const hash = hashPassword(password, parsedHash.salt, parsedHash.iterations);

  return timingSafeEqual(hash, parsedHash.hash);
}

function parseAuthPasswordHash(value: string) {
  const [algorithm, iterationsValue, saltValue, hashValue] = value.split('$');

  if (algorithm !== passwordHashAlgorithm || !iterationsValue || !saltValue || !hashValue) {
    throw new Error('Invalid auth password hash format.');
  }

  const iterations = Number(iterationsValue);

  if (!Number.isInteger(iterations) || iterations <= 0) {
    throw new Error('Invalid auth password hash iterations.');
  }

  const salt = Buffer.from(saltValue, 'base64url');
  const hash = Buffer.from(hashValue, 'base64url');

  if (salt.length === 0 || hash.length !== passwordHashKeyLength) {
    throw new Error('Invalid auth password hash value.');
  }

  return {
    hash,
    iterations,
    salt,
  };
}

function hashPassword(password: string, salt: Buffer, iterations: number) {
  return pbkdf2Sync(password, salt, iterations, passwordHashKeyLength, 'sha256');
}
