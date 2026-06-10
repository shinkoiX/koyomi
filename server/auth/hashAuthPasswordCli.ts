import {createInterface} from 'node:readline/promises';
import {stdin as input, stdout as output} from 'node:process';

import {createAuthPasswordHash} from './authPasswordHash.js';

const password = await readPassword();

if (!password) {
  console.error('Password is required.');
  process.exitCode = 1;
} else {
  console.log(createAuthPasswordHash(password));
}

async function readPassword() {
  if (!input.isTTY) {
    return readStdinPassword();
  }

  const readline = createInterface({input, output});

  try {
    return await readline.question('Password: ');
  } finally {
    readline.close();
  }
}

async function readStdinPassword() {
  const chunks: Buffer[] = [];

  for await (const chunk of input) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
}
