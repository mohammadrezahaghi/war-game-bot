// index.js (در ریشه پروژه)
require('dotenv').config();
const { initializeBot } = require('./src/bot/bot');
const { database } = require('./src/models');
const { seedDatabase } = require('./src/services/setupService');
const { startCityCaptureJob } = require('./src/jobs/cityCapture.job.js');
const { startAttackJobs } = require('./src/jobs/attackResolution.job.js');

async function startApp() {
  try {
    await database.sync({ alter: true });
    console.log('Database connected and models synchronized.');
    await seedDatabase();
    const bot = initializeBot();
    bot.launch();
    startCityCaptureJob(bot);
    startAttackJobs(bot); // فراخوانی کار پس‌زمینه جدید

    console.log('Bot is up and running...');
    // ...
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

startApp();