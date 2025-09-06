// src/bot/commands/shop/shop.js
const { privateOnly } = require('../../middlewares/chatType');

module.exports = (bot) => {
  bot.hears('🛒 فروشگاه', privateOnly, async (ctx) => {
    return ctx.scene.enter('shop-scene');
  });
  // Also handle the command version
  bot.command('shop', privateOnly, async (ctx) => {
    return ctx.scene.enter('shop-scene');
  });
};