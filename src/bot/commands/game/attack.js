const { Markup } = require('telegraf');
const { groupOnly } = require('../../middlewares/chatType');
const { getPlayerInGame } = require('../../../services/playerService');
const { City, Player, User, Game } = require('../../../models');
const { Op } = require('sequelize');

/**
 * A robust handler for initiating an attack.
 * It can be triggered by a command (/attack) or by text (حمله).
 * It handles both direct attacks and reply-based attacks.
 */
const attackHandler = async (ctx) => {
    // Check if the sender is a valid player
    const attackerPlayer = await getPlayerInGame(ctx.from.id, ctx.chat.id);
    if (!attackerPlayer) {
        return ctx.reply('شما هنوز به بازی نپیوسته‌اید! لطفا ابتدا با دستور /start کشور خود را انتخاب کنید.');
    }

    // --- Case 1: The command is a reply to another user ---
    if (ctx.message.reply_to_message && !ctx.message.reply_to_message.from.is_bot) {
        const targetTelegramId = ctx.message.reply_to_message.from.id;

        if (targetTelegramId === ctx.from.id) {
            return ctx.reply('شما نمی‌توانید به خودتان حمله کنید!');
        }

        const targetPlayer = await getPlayerInGame(targetTelegramId, ctx.chat.id);
        if (!targetPlayer) {
            return ctx.reply('بازیکن مورد نظر در این بازی عضو نیست یا اطلاعاتش یافت نشد.');
        }

        const targetCities = await City.findAll({ where: { CountryId: targetPlayer.CountryId } });
        if (targetCities.length === 0) {
            return ctx.reply('بازیکن مورد نظر هیچ شهری برای حمله ندارد.');
        }

        // Enter the scene with the target's data
        // وقتی وارد scene میشی
        return ctx.scene.enter('attack-scene', {
            targetPlayerId: targetPlayer.id,
            targetPlayerName: ctx.message.reply_to_message.from.first_name,
            targetCities: targetCities.map(c => ({ id: c.id, name: c.name })),
            replyTo: ctx.message?.message_id // 👈 اینجا ذخیره کن
        });

    }

    // --- Case 2: The command is NOT a reply ---
    // Fetch all other players in the same game
    const otherPlayers = await Player.findAll({
        where: { id: { [Op.ne]: attackerPlayer.id } }, // Exclude the attacker
        include: [
            { model: Game, where: { chatId: ctx.chat.id }, required: true, attributes: [] },
            { model: User, required: true, attributes: ['firstName'] }
        ]
    });

    if (!otherPlayers || otherPlayers.length === 0) {
        return ctx.reply('بازیکن دیگری برای حمله در این گروه وجود ندارد.');
    }

    // Create an inline keyboard with a button for each player
    const playerButtons = otherPlayers.map(player => {
        return [Markup.button.callback(player.User.firstName, `ATTACK_PLAYER_${player.id}`)]
    });

    return ctx.reply(
        'می‌خواهید به کدام بازیکن حمله کنید؟',
        {
            reply_to_message_id: ctx.message.message_id, // پیام ریپلای بشه
            ...Markup.inlineKeyboard(playerButtons)
        }
    );
};


module.exports = (bot) => {
    // Attach the single, powerful handler to both triggers
    bot.command('attack', groupOnly, attackHandler);
    bot.hears(['حمله', '⚔️ حمله'], groupOnly, attackHandler);

    // Action handler for the player selection buttons
    bot.action(/^ATTACK_PLAYER_(\d+)$/, groupOnly, async (ctx) => {
        const targetPlayerId = parseInt(ctx.match[1], 10);
        const attackerTelegramId = ctx.from.id;

        const targetPlayer = await Player.findByPk(targetPlayerId, { include: [User] });

        // Ensure the attacker is not the target
        if (targetPlayer.UserId === attackerTelegramId) {
            await ctx.answerCbQuery('شما نمی‌توانید به خودتان حمله کنید!', { show_alert: true });
            return ctx.deleteMessage();
        }

        if (!targetPlayer) {
            await ctx.answerCbQuery('بازیکن مورد نظر یافت نشد.', { show_alert: true });
            return ctx.deleteMessage();
        }

        const targetCities = await City.findAll({ where: { CountryId: targetPlayer.CountryId } });
        if (targetCities.length === 0) {
            await ctx.answerCbQuery('بازیکن مورد نظر هیچ شهری برای حمله ندارد.', { show_alert: true });
            return ctx.deleteMessage();
        }

        await ctx.answerCbQuery();
        await ctx.deleteMessage(); // Clean up the player list message

        // Enter the attack scene with the selected target's data
        return ctx.scene.enter('attack-scene', {
            targetPlayerId: targetPlayer.id,
            targetPlayerName: targetPlayer.User.firstName,
            targetCities: targetCities.map(c => ({ id: c.id, name: c.name })),
        });
    });
};

