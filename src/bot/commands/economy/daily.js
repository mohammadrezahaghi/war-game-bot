// src/bot/commands/economy/daily.js
const { privateOnly } = require('../../middlewares/chatType');

module.exports = (bot) => {
  bot.hears('💰 سکه روزانه', privateOnly, async (ctx) => {
    return ctx.scene.enter('daily-reward-scene');
  });
  bot.command('daily', privateOnly, async (ctx) => {
    return ctx.scene.enter('daily-reward-scene');
  });
};