import {createKoyomiApp} from './app.js';
import {loadDotEnvFile} from './env.js';
import {logger} from './logger.js';
import {startTrackingUpdateScheduler} from './tracking/trackingService.js';

loadDotEnvFile();

const serverPort = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 4000);
const serverHost = process.env.HOST ?? process.env.SERVER_HOST ?? '127.0.0.1';
const app = createKoyomiApp();

app.listen(serverPort, serverHost, () => {
  startTrackingUpdateScheduler();
  logger.info(
    {
      serverHost,
      serverPort,
    },
    'Shelf API listening',
  );
});
