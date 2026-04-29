import { readEnv } from "./config/env.js";
import { buildServer } from "./server.js";

const env = readEnv();
const app = await buildServer(env);

app
  .listen({ port: env.API_PORT, host: env.API_HOST })
  .then(() => {
    app.log.info(`TrenchFlow API running on http://${env.API_HOST}:${env.API_PORT}`);
  })
  .catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
