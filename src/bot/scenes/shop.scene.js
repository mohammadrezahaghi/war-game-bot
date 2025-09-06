const { Scenes, Markup } = require('telegraf');
const { ArmyUnit, Player, City, PlayerArmy, Game, database, User } = require('../../models'); // User model is needed
const { getAllPlayerGames } = require('../../services/playerService');

const shopScene = new Scenes.BaseScene('shop-scene');

// --- Helper function to show the main shop keyboard ---
async function showShopKeyboard(ctx, playerId) {
    const player = await Player.findByPk(playerId);
    const units = await ArmyUnit.findAll({ order: [['cost', 'ASC']] });
    const unitButtons = units.map(unit => `خرید ${unit.name} (💰${unit.cost})`);
    
    const keyboard = Markup.keyboard([
        ...unitButtons.map(btn => [btn]), // Each button on a new row
        ['🔙 بازگشت به منوی اصلی']
    ]).resize();

    await ctx.reply(`فروشگاه باز است.\n💰 موجودی شما: ${player.balance} سکه`, keyboard);
}

// --- Step 1: Enter scene, show games with a REPLY KEYBOARD ---
shopScene.enter(async (ctx) => {
  ctx.scene.state = {}; // Reset state on every entry

  const playerGames = await getAllPlayerGames(ctx.from.id);
  if (!playerGames || playerGames.length === 0) {
    await ctx.reply('شما در هیچ بازی‌ای عضو نیستید.', Markup.removeKeyboard());
    return ctx.scene.leave();
  }

  // Create buttons for the reply keyboard
  const gameButtons = playerGames.map(p => `گروه: ${p.Game.chatTitle}`);

  const keyboard = Markup.keyboard([
      ...gameButtons.map(btn => [btn]), // Each game on its own row
      ['🔙 بازگشت به منوی اصلی'] // Allow exiting from the start
  ]).resize();

  await ctx.reply('می‌خواهید برای کدام بازی خرید کنید؟', keyboard);
});

// --- Step 2: Game selected via text, show the main shop keyboard ---
shopScene.hears(/^گروه: (.+)$/, async (ctx) => {
    const chatTitle = ctx.match[1];

    // Find the specific player profile for the selected game
    const player = await Player.findOne({
        include: [
            { model: User, where: { telegramId: ctx.from.id }, required: true },
            { model: Game, where: { chatTitle: chatTitle }, required: true }
        ]
    });

    if (!player) {
        // This can happen if the user clicks a stale button after a game title changes
        return ctx.reply('بازی مورد نظر یافت نشد. لطفا دوباره تلاش کنید.');
    }

    ctx.scene.state.playerId = player.id;
    await showShopKeyboard(ctx, player.id);
});

// --- Step 3: User clicks a unit button, ask for city ---
shopScene.hears(/^خرید (.+) \(💰(\d+)\)$/, async (ctx) => {
    if (!ctx.scene.state.playerId) return;

    const unitName = ctx.match[1];
    const unit = await ArmyUnit.findOne({ where: { name: unitName } });
    if (!unit) return;
    
    ctx.scene.state.unitToBuy = unit;

    const player = await Player.findByPk(ctx.scene.state.playerId);

    if (player.balance < unit.cost) {
        return ctx.reply(`❌ موجودی شما برای خرید ${unit.name} کافی نیست.`);
    }

    const playerCities = await City.findAll({ where: { CountryId: player.CountryId } });
    if (playerCities.length === 0) {
        return ctx.reply('⚠️ شما شهری برای استقرار نیرو ندارید!');
    }

    const cityButtons = playerCities.map(city => city.name);
    const keyboard = Markup.keyboard([
        ...cityButtons.map(btn => [btn]),
        ['🛒 بازگشت به فروشگاه']
    ]).resize();

    await ctx.reply(`یک عدد ${unit.name} را در کدام شهر مستقر می‌کنید؟`, keyboard);
});

// --- Step 4: A single, powerful handler for all text inputs ---
shopScene.on('text', async (ctx) => {
    const text = ctx.message.text;
    const { playerId, unitToBuy } = ctx.scene.state;

    // --- Navigation Handler 1: Back to Main Menu ---
    if (text === '🔙 بازگشت به منوی اصلی') {
        await ctx.reply('بازگشت به منوی اصلی...', Markup.keyboard([
            ['🛒 فروشگاه', '💰 سکه روزانه'],
            ['🪖 ارتش من']
        ]).resize());
        return ctx.scene.leave();
    }

    // --- Navigation Handler 2: Back to Shop ---
    if (text === '🛒 بازگشت به فروشگاه') {
        if (!playerId) return ctx.scene.leave();
        delete ctx.scene.state.unitToBuy; 
        return await showShopKeyboard(ctx, playerId);
    }

    // --- Purchase Handler: City Selection ---
    if (playerId && unitToBuy) {
        const cityName = text;
        const player = await Player.findByPk(playerId);
        if (!player || !player.CountryId) return;

        const city = await City.findOne({ where: { name: cityName, CountryId: player.CountryId } });

        // If the text is a valid city for the player, proceed with purchase
        if (city) {
            const t = await database.transaction();
            try {
                const playerInTransaction = await Player.findByPk(playerId, { lock: t.LOCK.UPDATE, transaction: t });

                if (playerInTransaction.balance < unitToBuy.cost) {
                    await t.rollback();
                    await ctx.reply('❌ در حین پردازش، موجودی شما کافی نبود.');
                    return await showShopKeyboard(ctx, playerId);
                }

                playerInTransaction.balance -= unitToBuy.cost;
                await playerInTransaction.save({ transaction: t });

                const [playerArmy] = await PlayerArmy.findOrCreate({
                    where: { playerId, unitId: unitToBuy.id, cityId: city.id },
                    defaults: { quantity: 0 },
                    transaction: t,
                });

                playerArmy.quantity += 1;
                await playerArmy.save({ transaction: t });
                await t.commit();

                await ctx.reply(`✅ یک عدد ${unitToBuy.name} با موفقیت برای شهر ${city.name} خریداری شد.`);
                await showShopKeyboard(ctx, playerId); // Go back to the shop menu

            } catch (error) {
                await t.rollback();
                console.error('Shop purchase error:', error);
                await ctx.reply('⚠️ خطایی در فرآیند خرید رخ داد.');
            }
        }
    }
});

module.exports = shopScene;

