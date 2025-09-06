// index.js
require('dotenv').config();
const { initializeBot } = require('./src/bot/bot');
const { database } = require('./src/models');
const { seedDatabase } = require('./src/services/setupService');
const { startCityCaptureJob } = require('./src/jobs/cityCapture.job.js'); // <-- Import Job

async function startApp() {
  try {
    await database.sync({ alter: true });
    console.log('Database connected and models synchronized.');

    await seedDatabase();

    const bot = initializeBot();
    bot.launch();

    startCityCaptureJob(bot); // <-- Start the job after bot launches

    console.log('Bot is up and running...');

    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));

  } catch (error) {
    console.error('Failed to start the application:', error);
    process.exit(1);
  }
}

startApp();