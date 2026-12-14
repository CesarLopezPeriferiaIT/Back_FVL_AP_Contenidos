/**
 * Entry point that reads the configuration and starts the AP content service.
 *
 * @author Jhon E. Perez Y. <jhonperez@cbit-online.com>
 * @version 1.0.0
 */
import { createApp } from './app.js';
import { readEnvironment } from './config/environment.js';
import { createDependencies } from './infrastructure/dependencies.js';

const environment = readEnvironment();
const dependencies = createDependencies(environment);
const app = createApp(environment, dependencies);
const server = app.listen(environment.port, environment.host, () => {
  process.stdout.write(`Back_FVL_AP_Contenidos listening on ${environment.host}:${environment.port}\n`);
});

function shutdown(signal: string): void {
  process.stdout.write(`Received ${signal}; closing HTTP server.\n`);
  server.close((error) => {
    if (error) {
      process.stderr.write('HTTP server shutdown failed.\n');
      process.exitCode = 1;
    }
  });
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
