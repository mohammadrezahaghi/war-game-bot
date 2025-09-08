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
    bot.command('debugdb', async (ctx) => {
      try {
        const query = `
      SELECT
          tc.constraint_name,
          kcu.column_name
      FROM
          information_schema.table_constraints AS tc
      JOIN
          information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
      WHERE
          tc.table_name = 'PlayerArmies' AND tc.constraint_type = 'UNIQUE';
    `;

        const [results] = await database.query(query);

        if (results.length === 0) {
          return ctx.reply('هیچ UNIQUE constraint روی جدول PlayerArmies پیدا نشد.');
        }

        let response = '<b>وضعیت UNIQUE constraints روی جدول PlayerArmies:</b>\n\n';
        const constraints = {};
        results.forEach(row => {
          if (!constraints[row.constraint_name]) {
            constraints[row.constraint_name] = [];
          }
          constraints[row.constraint_name].push(row.column_name);
        });

        for (const name in constraints) {
          response += `<b>Constraint:</b> <code>${name}</code>\n`;
          response += `<b>Columns:</b> <code>${constraints[name].join(', ')}</code>\n\n`;
        }

        await ctx.replyWithHTML(response);

      } catch (error) {
        console.error('Debug DB Error:', error);
        await ctx.reply('خطا در اجرای دستور دیباگ.');
      }
    });
    bot.command('forcemigrate', async (ctx) => {
      try {
        const constraintNameToDrop = 'PlayerArmies_playerId_unitId_key';
        const constraintNameToAdd = 'PlayerArmies_playerId_unitId_cityId_unique';

        await database.query(`ALTER TABLE "PlayerArmies" DROP CONSTRAINT IF EXISTS "${constraintNameToDrop}";`);
        await database.query(`ALTER TABLE "PlayerArmies" ADD CONSTRAINT "${constraintNameToAdd}" UNIQUE ("playerId", "unitId", "cityId");`);

        await ctx.reply('✅ مهاجرت با موفقیت انجام شد! Constraint قدیمی حذف و Constraint جدید (بر اساس playerId, unitId, cityId) اضافه شد.');

      } catch (error) {
        console.error('Migration Error:', error);
        await ctx.reply(`❌ خطا در هنگام مهاجرت: ${error.message}`);
      }
    });
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

startApp();