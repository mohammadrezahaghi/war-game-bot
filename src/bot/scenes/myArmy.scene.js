const { Scenes, Markup } = require('telegraf');
const { getAllPlayerGames, getPlayerArmyStatus } = require('../../services/playerService');
const { Player, Game } = require('../../models');

// Define the scene
const myArmyScene = new Scenes.BaseScene('my-army-scene');

// Step 1: Enter scene, ask to select a game
myArmyScene.enter(async (ctx) => {
    try {
        const playerGames = await getAllPlayerGames(ctx.from.id);
        if (!playerGames || playerGames.length === 0) {
            await ctx.reply('شما در هیچ بازی‌ای عضو نیستید.');
            return ctx.scene.leave();
        }
        const gameButtons = playerGames.map(p => 
            [Markup.button.callback(`گروه: ${p.Game.chatTitle}`, `VIEW_ARMY_${p.id}`)]
        );
        await ctx.reply('وضعیت ارتش کدام بازی را می‌خواهید ببینید؟', Markup.inlineKeyboard(gameButtons));
    } catch (error) {
        console.error("Error in myArmyScene.enter:", error);
        await ctx.reply("خطایی در دریافت اطلاعات بازی‌های شما رخ داد.");
        return ctx.scene.leave();
    }
});

// Step 2: User selects game, show army status
myArmyScene.action(/^VIEW_ARMY_(\d+)$/, async (ctx) => {
    try {
        const playerId = parseInt(ctx.match[1], 10);
        
        const player = await Player.findByPk(playerId, {
            include: [{ model: Game, attributes: ['chatTitle'] }]
        });

        if (!player) {
            await ctx.answerCbQuery('بازیکن یافت نشد.', { show_alert: true });
            return ctx.scene.leave();
        }
        
        await ctx.answerCbQuery();
        
        const armyStatus = await getPlayerArmyStatus(playerId);

        let message = `🪖 **وضعیت ارتش شما در بازی گروه ${player.Game.chatTitle}** 🪖\n\n`;

        if (!armyStatus) {
            message += 'شما در حال حاضر هیچ نیروی نظامی‌ای ندارید.';
        } else {
            for (const cityName in armyStatus) {
                message += `📍 **شهر: ${cityName}**\n`;
                armyStatus[cityName].forEach(unit => {
                    message += ` - ${unit.unitName}: \`${unit.quantity}\` عدد\n`;
                });
                message += '\n';
            }
        }
        
        await ctx.editMessageText(message, { parse_mode: 'Markdown' });
        return ctx.scene.leave();
    } catch (error) {
        console.error("Error in myArmyScene.action:", error);
        await ctx.reply("خطایی در نمایش وضعیت ارتش رخ داد.");
        return ctx.scene.leave();
    }
});

module.exports = myArmyScene;
