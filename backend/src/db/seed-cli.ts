import { loadConfig } from '../config/env';
import { DatabaseClient } from '../config/database';
import { seedMongoDatabase } from './seed';

const config = loadConfig();
const client = new DatabaseClient(config.mongoUri, config.mongoDb);

try {
  await client.connect();
  await seedMongoDatabase(client);
  console.log(`Demo data seeded into MongoDB database "${config.mongoDb}".`);
} finally {
  await client.close();
}
