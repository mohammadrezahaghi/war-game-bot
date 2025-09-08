// src/bot/scenes/attack.scene.js
const { Scenes, Markup } = require('telegraf');
const { PlayerArmy, ArmyUnit, City, Player } = require('../../models');
const BattleService = require('../../services/battleService');
const { getPlayerInGame } = require('../../services/playerService');
const { Op } = require('sequelize');

function escapeHTML(str) {
    return str ? String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}

async function parseAndValidateForces(text, playerId, originCityId) {
    const parts = text.match(/([^\d\s]+(?:\s+[^\d\s]+)*)\s+(\d+)/g);
    if (!parts) {
        return { success: false, error: 'فرمت ورودی صحیح نیست. مثال: تانک 5 سرباز 20' };
    }

    const forces = {};
    const allUnits = await ArmyUnit.findAll();

    for (const part of parts) {
        const match = part.match(/([^\d\s]+(?:\s+[^\d\s]+)*)\s+(\d+)/);
        const nameAttempt = match[1].trim();
        const quantity = parseInt(match[2], 10);
        const unit = allUnits.find(u => u.name.includes(nameAttempt));

        if (!unit) {
            return { success: false, error: `نیرویی با نام "${nameAttempt}" یافت نشد.` };
        }
        if (quantity <= 0) {
            return { success: false, error: 'تعداد نیروها باید یک عدد مثبت باشد.' };
        }

        const armyStack = await PlayerArmy.findOne({ where: { playerId, unitId: unit.id, cityId: originCityId } });
        if (!armyStack || armyStack.quantity < quantity) {
            const unitName = (await ArmyUnit.findByPk(unit.id)).name;
            return { success: false, error: `شما فقط ${armyStack ? armyStack.quantity : 0} عدد ${unitName} در شهر مبدأ دارید.` };
        }

        forces[unit.id] = (forces[unit.id] || 0) + quantity;
    }
    return { success: true, forces };
}

const attackScene = new Scenes.BaseScene('attack-scene');

// Step 1: Enter scene, show target cities
attackScene.enter(async (ctx) => {
    const { targetPlayerName, targetCities } = ctx.scene.state;
    const safePlayerName = escapeHTML(targetPlayerName);
    const message = `🎯 شما در حال هدف‌گیری <b>${safePlayerName}</b> هستید.\nکدام شهر را برای حمله انتخاب می‌کنید؟`;
    const cityButtons = targetCities.map(city => [Markup.button.callback(`🏙️ ${city.name}`, `TARGET_CITY_${city.id}`)]);
    await ctx.replyWithHTML(message, Markup.inlineKeyboard([...cityButtons, [Markup.button.callback('❌ لغو عملیات', 'CANCEL_ATTACK')]]));
});


// Step 2: Target city selected, ask for origin city (only show cities with armies)
attackScene.action(/^TARGET_CITY_(\d+)$/, async (ctx) => {
    ctx.scene.state.targetCityId = parseInt(ctx.match[1], 10);
    const attackerPlayer = await getPlayerInGame(ctx.from.id, ctx.chat.id);
    if (!attackerPlayer) {
        await ctx.answerCbQuery('خطا: اطلاعات شما یافت نشد.', { show_alert: true });
        return ctx.scene.leave();
    }
    ctx.scene.state.attackerPlayerId = attackerPlayer.id;
    
    // Find all cities owned by the player that have at least one army unit
    const citiesWithForces = await City.findAll({
        where: { CountryId: attackerPlayer.CountryId },
        include: [{
            model: PlayerArmy,
            where: {
                playerId: attackerPlayer.id,
                quantity: { [Op.gt]: 0 }
            },
            required: true // INNER JOIN ensures we only get cities with armies
        }]
    });
    
    // Get unique cities, because the JOIN might create duplicates
    const uniqueCities = [...new Map(citiesWithForces.map(item => [item.id, item])).values()];

    if (uniqueCities.length === 0) {
        await ctx.answerCbQuery('شما در هیچ‌کدام از شهرهایتان نیروی آماده برای اعزام ندارید!', { show_alert: true });
        return ctx.scene.leave();
    }
    const cityButtons = uniqueCities.map(city => [Markup.button.callback(`📍 ${city.name}`, `ORIGIN_CITY_${city.id}`)]);

    await ctx.answerCbQuery();
    await ctx.editMessageText(
        '⚔️ نیروها را از کدام شهر خود اعزام می‌کنید؟',
        Markup.inlineKeyboard([...cityButtons, [Markup.button.callback('❌ لغو', 'CANCEL_ATTACK')]])
    );
});
// Step 3: Origin city selected, ask for forces from that city
attackScene.action(/^ORIGIN_CITY_(\d+)$/, async (ctx) => {
    ctx.scene.state.originCityId = parseInt(ctx.match[1], 10);
    const { attackerPlayerId, originCityId } = ctx.scene.state;

    const playerArmies = await PlayerArmy.findAll({
        where: { playerId: attackerPlayerId, cityId: originCityId, quantity: { [Op.gt]: 0 } },
        include: [ArmyUnit]
    });

    let armyText = `نیروهای موجود شما در شهر انتخاب شده:\n\n`;
    if (playerArmies.length > 0) {
        playerArmies.forEach(army => {
            armyText += `- <b>${escapeHTML(army.ArmyUnit.name)}</b>: <code>${army.quantity}</code>\n`;
        });
    } else {
        armyText += 'شما هیچ نیرویی در این شهر ندارید!\n';
    }

    armyText += '\nچه تعداد از نیروهای خود را برای این حمله اعزام می‌کنید؟\n';
    armyText += 'مثال: <code>تانک 5 سرباز 20</code>';

    await ctx.answerCbQuery();
    const sentMessage = await ctx.editMessageText(armyText, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([Markup.button.callback('❌ لغو عملیات', 'CANCEL_ATTACK')])
    });
    ctx.scene.state.promptMessageId = sentMessage.message_id;
});

// Step 4: Parse forces and show confirmation
// Step 4: Parse forces and show a more cinematic confirmation
attackScene.on('text', async (ctx) => {
    if (!ctx.scene.state.originCityId || !ctx.message.reply_to_message || ctx.message.reply_to_message.message_id !== ctx.scene.state.promptMessageId) {
        return;
    }

    const text = ctx.message.text;
    const { attackerPlayerId, originCityId } = ctx.scene.state;

    const parsed = await parseAndValidateForces(text, attackerPlayerId, originCityId);
    if (!parsed.success) {
        return ctx.reply(parsed.error, { reply_to_message_id: ctx.message.message_id });
    }

    ctx.scene.state.attackingForces = parsed.forces;

    let confirmationText = '📝 <b>فرمان حمله - فوق محرمانه</b> 📝\n\n';
    const originCity = await City.findByPk(originCityId);
    const targetCity = ctx.scene.state.targetCities.find(c => c.id === ctx.scene.state.targetCityId);
    
    confirmationText += `<b>از:</b> ستاد فرماندهی کل قوا\n`;
    confirmationText += `<b>به:</b> فرمانده میدانی\n\n`;
    confirmationText += `<b>موضوع:</b> دستور حمله به مواضع دشمن\n\n`;
    confirmationText += `📍 <b>مبدأ:</b> شهر ${escapeHTML(originCity.name)}\n`;
    confirmationText += `🎯 <b>مقصد:</b> شهر ${escapeHTML(targetCity.name)}\n`;
    confirmationText += `👤 <b>دشمن:</b> فرمانده ${escapeHTML(ctx.scene.state.targetPlayerName)}\n\n`;
    confirmationText += '📜 <b>لیست نیروهای اعزامی:</b>\n';

    for (const unitId in parsed.forces) {
        const unit = await ArmyUnit.findByPk(unitId);
        confirmationText += ` - 🚀 ${escapeHTML(unit.name)}: <code>${parsed.forces[unitId]}</code> واحد\n`;
    }

    confirmationText += '\n<i>فرمانده، آیا دستور حمله را تایید می‌کنید؟ سرنوشت نبرد در دستان شماست.</i>';
    await ctx.replyWithHTML(confirmationText, Markup.inlineKeyboard([
        [Markup.button.callback('✅ تایید و اعزام نیرو', 'CONFIRM_ATTACK')],
        [Markup.button.callback('❌ لغو عملیات', 'CANCEL_ATTACK')]
    ]));
});

// Final Step: Confirm and dispatch attack
attackScene.action('CONFIRM_ATTACK', async (ctx) => {
    const { attackerPlayerId, targetCityId, originCityId, attackingForces } = ctx.scene.state;
    await ctx.answerCbQuery();
    await ctx.editMessageText('... در حال آماده‌سازی و اعزام نیروها ...');

    const result = await BattleService.dispatchAttack(attackerPlayerId, targetCityId, originCityId, attackingForces);
    
    if (result.success) {
        await ctx.editMessageText(result.message);
        await ctx.reply('⏳');
        await ctx.reply(
            'می‌توانید وضعیت نیروهای اعزامی خود را بررسی کنید:',
            Markup.inlineKeyboard([
                Markup.button.callback('استعلام وضعیت حمله', `STATUS_ATTACK_${result.mission.id}`)
            ])
        );
    } else {
        await ctx.editMessageText(result.message);
    }
    
    return ctx.scene.leave();
});

// Universal cancel handler
attackScene.action('CANCEL_ATTACK', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText('❌ عملیات حمله لغو شد.');
    return ctx.scene.leave();
});

attackScene.on('message', (ctx) => {});

module.exports = attackScene;