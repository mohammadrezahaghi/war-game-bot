const { Scenes, Markup } = require('telegraf');
const { PlayerArmy, ArmyUnit, City, database } = require('../../models');
const BattleService = require('../../services/battleService');
const { getPlayerInGame } = require('../../services/playerService'); // <<-- وارد کردن تابع ضروری
const { Op } = require('sequelize');

/**
 * A utility function to escape characters that are special in HTML.
 * @param {string} str The string to escape.
 * @returns {string} The escaped string.
 */
function escapeHTML(str) {
    return str ? String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}

/**
 * Parses the new input format: "UnitName Quantity UnitName Quantity ..."
 * This parser is smart enough to handle multi-word unit names.
 * @param {string} text The user's input string.
 * @param {number} playerId The ID of the player to validate their army against.
 * @returns {Promise<object>} An object with { success, forces, error }
 */
async function parseAndValidateForces(text, playerId) {
    const parts = text.match(/([^\d\s]+(?:\s+[^\d\s]+)*)\s+(\d+)/g);
    if (!parts) {
        return { success: false, error: 'فرمت ورودی صحیح نیست. مثال: تانک 5 سرباز 20' };
    }

    const forces = {}; // { unitId: quantity }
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

        const totalOwned = await PlayerArmy.sum('quantity', { where: { playerId, unitId: unit.id } });
        if (totalOwned < quantity) {
            return { success: false, error: `شما فقط ${totalOwned} عدد ${unit.name} دارید و نمی‌توانید ${quantity} عدد اعزام کنید.` };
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
    const message = `شما در حال حمله به <b>${safePlayerName}</b> هستید.\nکدام شهر را برای حمله انتخاب می‌کنید؟`;
    const cityButtons = targetCities.map(city => [Markup.button.callback(city.name, `TARGET_CITY_${city.id}`)]);
    await ctx.replyWithHTML(message, Markup.inlineKeyboard([...cityButtons, [Markup.button.callback('❌ لغو عملیات', 'CANCEL_ATTACK')]]));
});

// Step 2: City selected, ask for forces
attackScene.action(/^TARGET_CITY_(\d+)$/, async (ctx) => {
    ctx.scene.state.targetCityId = parseInt(ctx.match[1], 10);
    
    // >>>>>>>> FIX IS HERE: Reliably get the attacker's player ID <<<<<<<<<<
    const attackerPlayer = await getPlayerInGame(ctx.from.id, ctx.chat.id);
    if (!attackerPlayer) {
        await ctx.answerCbQuery('خطا: اطلاعات شما به عنوان مهاجم یافت نشد.', { show_alert: true });
        return ctx.scene.leave();
    }
    // Store the correct ID in the scene state for later steps
    ctx.scene.state.attackerPlayerId = attackerPlayer.id;
    // >>>>>>>> END OF FIX <<<<<<<<<<

    const playerArmies = await PlayerArmy.findAll({
        where: { playerId: attackerPlayer.id, quantity: { [Op.gt]: 0 } },
        include: [ArmyUnit, City]
    });

    let armyText = 'نیروهای موجود شما:\n\n';
    if(playerArmies.length > 0) {
        playerArmies.forEach(army => {
            armyText += `- <b>${escapeHTML(army.ArmyUnit.name)}</b> در ${escapeHTML(army.City.name)}: <code>${army.quantity}</code>\n`;
        });
    } else {
        armyText += 'شما هیچ نیرویی ندارید!\n';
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

// Step 3: Parse forces and show confirmation
attackScene.on('text', async (ctx) => {
    if (!ctx.scene.state.targetCityId || !ctx.message.reply_to_message || ctx.message.reply_to_message.message_id !== ctx.scene.state.promptMessageId) {
        return;
    }

    const text = ctx.message.text;
    const { attackerPlayerId } = ctx.scene.state;

    // The attackerPlayerId is now reliably available from the previous step
    const parsed = await parseAndValidateForces(text, attackerPlayerId);
    if (!parsed.success) {
        return ctx.reply(parsed.error, { reply_to_message_id: ctx.message.message_id });
    }
    
    ctx.scene.state.attackingForces = parsed.forces;

    let confirmationText = '<b><u>خلاصه طرح حمله</u></b>\n\n';
    const targetCity = ctx.scene.state.targetCities.find(c => c.id === ctx.scene.state.targetCityId);
    confirmationText += `<b>هدف:</b> شهر ${escapeHTML(targetCity.name)}\n`;
    confirmationText += `<b>دشمن:</b> ${escapeHTML(ctx.scene.state.targetPlayerName)}\n\n`;
    confirmationText += '<b>نیروهای اعزامی:</b>\n';

    for (const unitId in parsed.forces) {
        const unit = await ArmyUnit.findByPk(unitId);
        confirmationText += `- ${escapeHTML(unit.name)}: <code>${parsed.forces[unitId]}</code> عدد\n`;
    }
    
    confirmationText += '\nآیا حمله را تایید می‌کنید؟';
    await ctx.replyWithHTML(confirmationText, Markup.inlineKeyboard([
        Markup.button.callback('✅ تایید و اجرای حمله', 'CONFIRM_ATTACK'),
        Markup.button.callback('❌ لغو عملیات', 'CANCEL_ATTACK')
    ]));
});


// Final Step: Confirm and execute attack
attackScene.action('CONFIRM_ATTACK', async (ctx) => {
    const { attackerPlayerId, targetCityId, attackingForces } = ctx.scene.state;
    await ctx.answerCbQuery();
    await ctx.editMessageText('... در حال آماده‌سازی و اعزام نیروها ...');

    // >>>>>>>> FIX IS HERE: Using the correct function name <<<<<<<<<<
    const result = await BattleService.dispatchAttack(attackerPlayerId, targetCityId, attackingForces);
    
    await ctx.editMessageText(result.message);
    return ctx.scene.leave();
});

// Universal cancel handler
attackScene.action('CANCEL_ATTACK', async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText('❌ عملیات حمله لغو شد.');
    return ctx.scene.leave();
});

// Ignore any other message that is not a reply to the prompt
attackScene.on('message', (ctx) => {});

module.exports = attackScene;

