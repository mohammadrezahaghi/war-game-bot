// src/bot/scenes/daily.scene.js
const { Scenes, Markup } = require('telegraf');
const { getAllPlayerGames, claimDailyReward } = require('../../services/playerService');

const dailyRewardScene = new Scenes.BaseScene('daily-reward-scene');

// Step 1: Enter scene, select game
dailyRewardScene.enter(async (ctx) => {
    const playerGames = await getAllPlayerGames(ctx.from.id);

    if (playerGames.length === 0) {
        await ctx.reply('شما در هیچ بازی‌ای عضو نیستید.');
        return ctx.scene.leave();
    }

    const keyboardButtons = playerGames.map(player => {
        return [Markup.button.callback(`گروه: ${player.Game.chatTitle}`, `CLAIM_DAILY_${player.id}`)];
    });

    await ctx.reply('می‌خواهید برای کدام بازی پاداش روزانه خود را دریافت کنید؟', Markup.inlineKeyboard(keyboardButtons));
});

// Step 2: Claim the reward for the selected game
dailyRewardScene.action(/^CLAIM_DAILY_(\d+)$/, async (ctx) => {
    const playerId = parseInt(ctx.match[1], 10);
    
    await ctx.answerCbQuery();
    const result = await claimDailyReward(playerId);
    
    await ctx.editMessageText(result.message);
    return ctx.scene.leave();
});

module.exports = dailyRewardScene;