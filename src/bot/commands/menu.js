const { Markup } = require('telegraf');
const { privateOnly } = require('../middlewares/chatType');

module.exports = (bot) => {
    bot.command('menu', privateOnly, async (ctx) => {
        const message = "منوی اصلی بازی:";
        
        await ctx.reply(message, Markup.keyboard([
            ['🛒 فروشگاه', '💰 سکه روزانه'],
            ['🪖 ارتش من'] // <-- دکمه جدید
        ]).resize());
    });
};
