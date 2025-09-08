// src/bot/commands/start.js
const { Markup } = require('telegraf');
const { findOrCreateUser, getPlayerInGame } = require('../../services/playerService');
const { Game } = require('../../models');
const { groupOnly } = require('../middlewares/chatType');

module.exports = (bot) => {
  bot.start(groupOnly, async (ctx) => {
    // Robustly find or create the game and ensure title is up-to-date
    let game = await Game.findOne({ where: { chatId: ctx.chat.id } });
    if (!game) {
      game = await Game.create({ chatId: ctx.chat.id, chatTitle: ctx.chat.title });
    } else if (game.chatTitle !== ctx.chat.title) {
      game.chatTitle = ctx.chat.title;
      await game.save();
    }

    const user = await findOrCreateUser(ctx.from);
    const player = await getPlayerInGame(user.telegramId, ctx.chat.id);

    if (player) {
      // >>>>>>>> FIX IS HERE: REMOVED THE KEYBOARD <<<<<<<<<<
      await ctx.reply(`سلام ${user.firstName} عزیز، خوش برگشتی!\nبرای دیدن وضعیت، کلمه "وضعیت" را بفرست و برای حمله، کلمه "حمله".\nبرای خرید و گرفتن سکه روزانه به چت خصوصی ربات مراجعه کن.`);
    } else {
      const welcomeMessage = `سلام ${user.firstName}! برای پیوستن به بازی در گروه "${ctx.chat.title}"، روی دکمه زیر کلیک کن:`;
      ctx.reply(
        welcomeMessage,
        {
          reply_to_message_id: ctx.message.message_id,
          reply_markup: Markup.inlineKeyboard([
            Markup.button.callback('📜 پیوستن به بازی', 'JOIN_GAME'),
          ]).reply_markup
        }
      );

    }
  });

  bot.action('JOIN_GAME', (ctx) => {
    ctx.answerCbQuery();
    ctx.deleteMessage().catch(() => { }); // Ignore error if message is old
    return ctx.scene.enter('join-game-scene');
  });
};