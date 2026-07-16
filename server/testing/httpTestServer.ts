import http, {type RequestListener} from 'node:http';
import type {AddressInfo} from 'node:net';

export async function withHttpTestServer(
  app: RequestListener,
  run: (baseUrl: string) => Promise<void>,
) {
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}
