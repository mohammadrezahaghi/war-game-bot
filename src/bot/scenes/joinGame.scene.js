// src/bot/scenes/joinGame.scene.js
const { Scenes, Markup } = require('telegraf');
const { Game, Player, Country, User, City, ArmyUnit, PlayerArmy, database } = require('../../models');
const config = require('../../config');

const joinGameScene = new Scenes.BaseScene('join-game-scene');

// --- 1. When user enters the scene ---
joinGameScene.enter(async (ctx) => {
    try {
        const chatId = ctx.chat.id;

        // Find which countries are already taken in this specific game (chat)
        const takenCountries = await Player.findAll({
            attributes: ['CountryId'],
            include: [{
                model: Game,
                where: { chatId },
                attributes: [], // We don't need Game attributes, just the condition
            }],
            raw: true,
        });
        const takenCountryIds = takenCountries.map(p => p.CountryId);

        // Get all countries that are NOT taken
        const availableCountries = await Country.findAll({
            where: {
                id: { [database.Sequelize.Op.notIn]: takenCountryIds }
            }
        });

        if (availableCountries.length === 0) {
            ctx.reply('متاسفانه تمام کشورها توسط بازیکنان دیگر انتخاب شده‌اند.');
            return ctx.scene.leave();
        }

        // Create an inline keyboard with buttons for each available country
        const keyboardButtons = availableCountries.map(country => {
            return [Markup.button.callback(`${country.flag} ${country.name}`, `SELECT_COUNTRY_${country.id}`)];
        });

        await ctx.reply('یک کشور را برای شروع انتخاب کن:', Markup.inlineKeyboard(keyboardButtons));

    } catch (error) {
        console.error('Error in joinGameScene.enter:', error);
        await ctx.reply('خطایی در نمایش لیست کشورها رخ داد. لطفا دوباره تلاش کنید.');
        return ctx.scene.leave();
    }
});

// --- 2. When user clicks on a country button ---
joinGameScene.action(/^SELECT_COUNTRY_(\d+)$/, async (ctx) => {
    const countryId = parseInt(ctx.match[1], 10);
    const telegramUser = ctx.from;
    const chatId = ctx.chat.id;
    const chatTitle = ctx.chat.title; // Get chat title

    const t = await database.transaction();

    try {
        // Step 1: Find or Create User
        const [user] = await User.findOrCreate({
            where: { telegramId: telegramUser.id },
            defaults: {
                firstName: telegramUser.first_name,
                username: telegramUser.username,
            },
            transaction: t,
        });

        // Step 2: Find or Create Game (and ensure title is correct)
        const [game] = await Game.findOrCreate({
            where: { chatId: chatId },
            defaults: { chatTitle: chatTitle },
            transaction: t,
        });
        if (game.chatTitle !== chatTitle) {
            game.chatTitle = chatTitle;
            await game.save({ transaction: t });
        }

        // Step 3: Double-check country availability
        const existingPlayer = await Player.findOne({
            where: { CountryId: countryId, GameId: game.id },
            transaction: t,
        });

        if (existingPlayer) {
            await ctx.answerCbQuery('متاسفم، این کشور همین الان توسط شخص دیگری انتخاب شد!');
            await t.rollback();
            return ctx.scene.reenter();
        }

        // Step 4: Create the Player profile with CORRECT associations
        const player = await Player.create({
            balance: config.initialBalance,
            UserId: user.telegramId, // Foreign key for User model association
            CountryId: countryId,
            GameId: game.id,
        }, { transaction: t });
        
        // ==========================================================
        // ### شروع کد جدید برای رفع باگ غارت ###
        // اختصاص دادن شهرهای بی‌صاحب کشور به بازیکن جدید
        // ==========================================================
        await City.update(
            { currentOwnerPlayerId: player.id }, // صاحب شهر را ID بازیکن جدید قرار بده
            { 
                where: { 
                    CountryId: countryId,           // برای شهرهای همان کشور
                    currentOwnerPlayerId: null      // فقط شهرهایی که هنوز صاحبی ندارند
                },
                transaction: t // اطمینان از انجام عملیات در ترنزکشن
            }
        );
        // ==========================================================
        // ### پایان کد جدید ###
        // ==========================================================


        // Step 5: Give the player a starting army
        const startingCity = await City.findOne({ where: { CountryId: countryId, isCapital: true }, transaction: t });
        const infantryUnit = await ArmyUnit.findOne({ where: { name: 'سرباز پیاده' }, transaction: t });
        const tankUnit = await ArmyUnit.findOne({ where: { name: 'تانک' }, transaction: t });

        if (startingCity && infantryUnit && tankUnit) {
            await PlayerArmy.bulkCreate([
                { playerId: player.id, unitId: infantryUnit.id, cityId: startingCity.id, quantity: 5 },
                { playerId: player.id, unitId: tankUnit.id, cityId: startingCity.id, quantity: 1 },
            ], { transaction: t });
        }

        await t.commit(); // Everything is successful, commit to database

        // Step 6: Final feedback to the user
        await ctx.answerCbQuery('انتخاب شما ثبت شد!');
        const selectedCountry = await Country.findByPk(countryId);
        await ctx.editMessageText(`🎉 شما با موفقیت رهبر کشور ${selectedCountry.flag} ${selectedCountry.name} شدید!`);

        const finalMessage = `از الان، سرنوشت این ملت در دستان توست.\n\n**مهم:** برای مدیریت بازی (خرید، سکه روزانه و...)، به چت خصوصی ربات برو و دستور /menu را ارسال کن.`;
        await ctx.reply(finalMessage, Markup.removeKeyboard());

        return ctx.scene.leave();

    } catch (error) {
        console.error('CRITICAL ERROR during country selection:', error);
        await t.rollback();
        await ctx.reply('یک خطای اساسی در ثبت اطلاعات شما رخ داد. لطفا دوباره تلاش کنید.');
        return ctx.scene.leave();
    }
});


// --- Handle any other message ---
joinGameScene.on('message', (ctx) => {
    ctx.reply('لطفا فقط یکی از کشورهای موجود را از طریق دکمه‌ها انتخاب کن.');
});


module.exports = joinGameScene;