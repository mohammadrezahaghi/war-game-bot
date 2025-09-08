// sync-db.js
const { database } = require('./src/models');
const { seedDatabase } = require('./src/services/setupService');

async function forceSync() {
  console.log('--- STARTING DATABASE SYNC SCRIPT ---');
  try {
    console.log('Connecting to the database...');
    await database.authenticate();
    console.log('Connection successful.');

    console.log('!!! DROPPING ALL TABLES AND REBUILDING SCHEMA. THIS WILL DELETE ALL DATA !!!');
    await database.sync({ force: true });
    console.log('✅✅✅ Schema synced successfully. All tables dropped and recreated.');

    console.log('Seeding initial data (countries, cities, units)...');
    await seedDatabase();
    console.log('✅✅✅ Initial data seeded successfully.');

  } catch (error) {
    console.error('❌❌❌ AN ERROR OCCURRED DURING SYNC:');
    console.error(error);
    process.exit(1); // Exit with an error code
  } finally {
    console.log('Closing database connection...');
    await database.close();
    console.log('--- SYNC SCRIPT FINISHED ---');
  }
}

forceSync();