const { getPlayerInGame, getPlayerStatus } = require('../../../services/playerService');
const { groupOnly } = require('../../middlewares/chatType');
const { Markup } = require('telegraf');

/**
 * A utility function to escape characters that are special in HTML.
 * @param {string} str The string to escape.
 * @returns {string} The escaped string.
 */
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}


module.exports = (bot) => {
    const handleStatus = async (ctx) => {
        const player = await getPlayerInGame(ctx.from.id, ctx.chat.id);

        if (!player) {
            if (ctx.callbackQuery) await ctx.answerCbQuery();
            return ctx.reply('شما هنوز به بازی نپیوسته‌اید! لطفا ابتدا با دستور /start کشور خود را انتخاب کنید.');
        }

        const status = await getPlayerStatus(player.id, player.GameId); 

        if (!status) {
            if (ctx.callbackQuery) await ctx.answerCbQuery();
            return ctx.reply('خطایی در دریافت اطلاعات شما رخ داد. لطفا دوباره تلاش کنید.');
        }

        // >>>>>>>> FIX IS HERE: Escaping the player's name before displaying <<<<<<<<<<
        const safePlayerName = escapeHTML(status.playerName);

        let message = `🎖️ <b>وضعیت امپراطوری شما</b> 🎖️\n\n`;
        message += `فرمانروا: <code>${safePlayerName}</code>\n`;
        message += `کشور: ${status.country.flag} <b>${status.country.name}</b>\n`;
        message += `خزانه: 💰 <b>${status.balance}</b> سکه\n\n`;
        message += `--- <b>شهرها و ارتش‌ها</b> ---\n`;

        if (status.cities.length === 0) {
            message += 'شما هیچ شهری در اختیار ندارید.';
        } else {
            status.cities.forEach(city => {
                message += `\n🏙️ <b>${escapeHTML(city.name)}</b>\n`;
                if (city.armies.length === 0) {
                    message += `   - (بدون نیروی نظامی)\n`;
                } else {
                    city.armies.forEach(army => {
                        message += `   - ${escapeHTML(army.unitName)}: <b>${army.quantity}</b> عدد\n`;
                    });
                }
            });
        }

        const keyboard = Markup.inlineKeyboard([
            Markup.button.callback('🔄 بروزرسانی', `UPDATE_STATUS`)
        ]);

        if (ctx.callbackQuery) {
            try {
                await ctx.answerCbQuery('وضعیت بروزرسانی شد!');
                await ctx.editMessageText(message, { ...keyboard, parse_mode: 'HTML' });
            } catch (error) {
                // Ignore error if message is not modified, which can happen on rapid clicks
            }
        } else {
            await ctx.replyWithHTML(message, {
                ...keyboard,
                reply_to_message_id: ctx.message.message_id
            });
        }
    };

    bot.hears(['وضعیت', '🎖️ وضعیت'], groupOnly, handleStatus);

    bot.action('UPDATE_STATUS', groupOnly, handleStatus);
};

