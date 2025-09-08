// src/services/battleService.js
const { Player, City, AttackMission, PlayerArmy, ArmyUnit, Country, Game, database, User, CityOwner } = require('../models');
const { Op } = require('sequelize');

function escapeHTML(str) {
  return str ? String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}

class BattleService {
  /**
   * Dispatches an attack mission and deducts forces from the origin city.
   */
  static async dispatchAttack(attackerPlayerId, targetCityId, originCityId, forces) {
    const t = await database.transaction();
    try {
      const targetCity = await City.findByPk(targetCityId, { transaction: t });
      if (targetCity.status !== 'available') {
        await t.rollback();
        return { success: false, message: '❌ این شهر در حال حاضر هدف یک عملیات دیگر است.' };
      }

      // Deduct forces from origin city
      for (const unitId in forces) {
        const quantityToSend = forces[unitId];
        const armyStack = await PlayerArmy.findOne({
          where: { playerId: attackerPlayerId, unitId, cityId: originCityId },
          transaction: t
        });
        if (!armyStack || armyStack.quantity < quantityToSend) {
          await t.rollback();
          const unit = await ArmyUnit.findByPk(unitId);
          return { success: false, message: `خطا: شما به تعداد کافی ${unit.name} در شهر مبدأ ندارید.` };
        }
        armyStack.quantity -= quantityToSend;
        await armyStack.save({ transaction: t });
      }

      const travelTimeMinutes = 0.1;
      const arrivalAt = new Date(Date.now() + travelTimeMinutes * 60 * 1000);

      const newAttackMission = await AttackMission.create({
        attackerPlayerId,
        targetCityId,
        originCityId,
        arrivalAt,
        forces,
      }, { transaction: t });

      targetCity.status = 'under_attack';
      targetCity.statusUntil = arrivalAt;
      await targetCity.save({ transaction: t });

      await t.commit();
      return { success: true, message: `✅ نیروهای شما از شهر مبدأ اعزام شدند! زمان تقریبی رسیدن: ${travelTimeMinutes} دقیقه.`, mission: newAttackMission };
    } catch (error) {
      await t.rollback();
      console.error('Dispatch Attack Error:', error);
      return { success: false, message: 'خطایی در اعزام نیروها رخ داد.' };
    }
  }

  /**
   * Resolves an arrived attack mission with a more detailed and roleplay-focused report.
   */
  static async resolveAttack(mission, bot) {
    const t = await database.transaction();
    try {
      // ==========================================================
      // ### شروع بخش اصلاح شده ###
      // متغیر attackingForces اینجا استخراج نشده بود که باعث خطا می‌شد
      // ==========================================================
      const { attackerPlayerId, targetCityId, forces: attackingForces } = mission;
      // ==========================================================
      // ### پایان بخش اصلاح شده ###
      // ==========================================================
      
      const attacker = await Player.findByPk(attackerPlayerId, { include: [Game, Country, User], transaction: t });
      const targetCity = await City.findByPk(targetCityId, { include: [Country], transaction: t });

      const cityOwnership = await CityOwner.findOne({
          where: { CityId: targetCityId, GameId: attacker.GameId },
          transaction: t
      });

      const defenderPlayer = cityOwnership ? await Player.findByPk(cityOwnership.PlayerId, {
          include: [Country, User],
          transaction: t
      }) : null;

      if (!attacker || !attacker.Game) {
        console.error(`Attacker or Game not found for mission ${mission.id}.`);
        await t.commit();
        return;
      }

      const battleStartMessage = `⚔️ <b>نبرد آغاز شد!</b> ⚔️\nنیروهای ${attacker.Country.flag} ${attacker.Country.name} به حومه شهر <b>${targetCity.name}</b> رسیدند و درگیری با نیروهای دفاعی ${targetCity.Country.flag} ${targetCity.Country.name} شروع شده است...`;
      await bot.telegram.sendMessage(attacker.Game.chatId, battleStartMessage, { parse_mode: 'HTML' });

      await new Promise(resolve => setTimeout(resolve, 10 * 1000));

      const defendingForces = await PlayerArmy.findAll({
        where: { cityId: targetCityId, playerId: defenderPlayer ? defenderPlayer.id : null },
        include: [ArmyUnit], transaction: t,
      });

      let totalAttackPower = 0;
      for (const unitId in attackingForces) {
        const unit = await ArmyUnit.findByPk(unitId, { transaction: t });
        if (unit) totalAttackPower += unit.attackPower * attackingForces[unitId];
      }

      let totalDefensePower = defendingForces.reduce((sum, army) => sum + (army.ArmyUnit.defensePower * army.quantity), 0);

      const finalAttackPower = Math.round(totalAttackPower * (Math.random() * 0.4 + 0.8));
      const finalDefensePower = Math.round(totalDefensePower * (Math.random() * 0.4 + 0.8));

      let groupReport = `📜 <b>گزارش نهایی نبرد ${escapeHTML(targetCity.name)}</b> 📜\n\n`;
      groupReport += `<b>فاتح (مهاجم):</b> ${attacker.Country.flag} فرمانده ${escapeHTML(attacker.User.firstName)}\n`;
      if (defenderPlayer) {
        groupReport += `<b>مغلوب (مدافع):</b> ${defenderPlayer.Country.flag} فرمانده ${escapeHTML(defenderPlayer.User.firstName)}\n\n`;
      } else {
        groupReport += `<b>مغلوب (مدافع):</b> (شهر بدون دفاع بود)\n\n`;
      }
      groupReport += `⚔️ <b>قدرت نهایی حمله:</b> <code>${finalAttackPower}</code>\n`;
      groupReport += `🛡️ <b>قدرت نهایی دفاع:</b> <code>${finalDefensePower}</code>\n\n`;
      groupReport += `------------------------------------\n\n`;

      let attackerPrivateReport = "<b>گزارش محرمانه فرماندهی</b>\n\n";
      let defenderPrivateReport = "<b>گزارش محرمانه فرماندهی</b>\n\n";

      if (finalAttackPower > finalDefensePower) {
        // ... (بقیه کد بدون تغییر باقی می‌ماند)
        let plunderedAmount = 0;
        if (defenderPlayer) {
          const plunderPercentage = targetCity.isCapital ? 0.30 : 0.20;
          const plunderProtection = 200;
          const plunderableBalance = Math.max(0, defenderPlayer.balance - plunderProtection);
          if (plunderableBalance > 0) {
            plunderedAmount = Math.floor(plunderableBalance * plunderPercentage);
            defenderPlayer.balance -= plunderedAmount;
            attacker.balance += plunderedAmount;
            await defenderPlayer.save({ transaction: t });
            await attacker.save({ transaction: t });
          }
        }

        groupReport += `🏆 <b>نتیجه: پیروزی قاطع برای ${escapeHTML(attacker.User.firstName)}!</b> ✅\n\n`;
        attackerPrivateReport += `✅ شما در نبرد شهر <b>${escapeHTML(targetCity.name)}</b> پیروز شدید.\n`;
        if (plunderedAmount > 0) {
            attackerPrivateReport += `💰 <code>${plunderedAmount.toLocaleString()}</code> سکه به غنیمت گرفتید و موجودی شما به <code>${attacker.balance.toLocaleString()}</code> رسید.\n`;
        }
        if (defenderPlayer) {
          defenderPrivateReport += `❌ شما در دفاع از شهر <b>${escapeHTML(targetCity.name)}</b> شکست خوردید.\n`;
          if (plunderedAmount > 0) {
            defenderPrivateReport += `💸 <code>${plunderedAmount.toLocaleString()}</code> سکه از شما غارت شد و موجودی شما به <code>${defenderPlayer.balance.toLocaleString()}</code> رسید.\n`;
          }
          await PlayerArmy.destroy({ where: { cityId: targetCityId, playerId: defenderPlayer.id }, transaction: t });
          groupReport += `🔥 تمام نیروهای مدافع در شهر نابود شدند.\n`;
        }

        const lossRatio = Math.min(finalDefensePower / finalAttackPower, 0.8);
        const survivingForces = {};
        let attackerLossesText = "<b>تلفات شما:</b>\n";
        let groupLossesText = '<b>تلفات نیروهای مهاجم:</b>\n';
        let hasLosses = false;

        for (const unitId in attackingForces) {
            const sentQuantity = attackingForces[unitId];
            const losses = Math.floor(sentQuantity * lossRatio);
            const survivors = sentQuantity - losses;
            if (survivors > 0) survivingForces[unitId] = survivors;
            const unit = await ArmyUnit.findByPk(unitId, { transaction: t });
            if (losses > 0 && unit) {
                const lossLine = ` - ${losses} عدد ${escapeHTML(unit.name)} از دست رفت.\n`;
                attackerLossesText += lossLine;
                groupLossesText += lossLine;
                hasLosses = true;
            }
        }
        
        if (!hasLosses) {
            attackerLossesText += `- خوشبختانه تلفاتی نداشتید.\n`;
            groupLossesText += `- تلفاتی ثبت نشد.\n`;
        }
        
        groupReport += groupLossesText;
        attackerPrivateReport += attackerLossesText;

        for (const unitId in survivingForces) {
            const [army] = await PlayerArmy.findOrCreate({ where: { playerId: attackerPlayerId, unitId, cityId: targetCityId }, defaults: { quantity: 0 }, transaction: t });
            army.quantity += survivingForces[unitId];
            await army.save({ transaction: t });
        }

        targetCity.status = 'under_capture';
        targetCity.statusUntil = new Date(Date.now() + 5 * 60 * 1000);
        targetCity.pendingOwnerPlayerId = attackerPlayerId;
        
        targetCity.lastPlunderAmount = plunderedAmount;
        
        groupReport += `\n🔔 <b>اطلاعیه مهم:</b>\nشهر <b>${escapeHTML(targetCity.name)}</b> اکنون بی‌دفاع است و تا <b>۵ دقیقه دیگر</b> به طور کامل به تصرف ${attacker.Country.flag} در خواهد آمد!`;
        attackerPrivateReport += `\nشهر تا <b>۵ دقیقه دیگر</b> به نام شما خواهد شد. نیروهای باقی‌مانده شما در آنجا مستقر شدند.`;

      } else {
        groupReport += `☠️ <b>نتیجه: شکستی سنگین برای ${escapeHTML(attacker.User.firstName)}!</b> ❌\n\n`;
        groupReport += '<b>تلفات نیروهای مهاجم:</b>\n- تمام نیروهای اعزامی در این حمله نابود شدند.\n';
        
        attackerPrivateReport += `❌ شما در حمله به شهر <b>${escapeHTML(targetCity.name)}</b> شکست خوردید.\n- تمام نیروهای اعزامی شما نابود شدند.\n`;
        if (defenderPlayer) {
            defenderPrivateReport += `✅ شما با موفقیت از شهر <b>${escapeHTML(targetCity.name)}</b> دفاع کردید!\n- تمام نیروهای دشمن نابود شدند.\n`;
        }

        targetCity.status = 'available';
        targetCity.statusUntil = null;
      }

      await targetCity.save({ transaction: t });
      await t.commit();

      await bot.telegram.sendMessage(attacker.Game.chatId, groupReport, { parse_mode: 'HTML' });
      
      try {
        await bot.telegram.sendMessage(attacker.User.telegramId, attackerPrivateReport, { parse_mode: 'HTML' });
      } catch (e) { console.error(`Failed to send PM to attacker ${attacker.User.telegramId}: ${e.message}`); }

      if (defenderPlayer) {
        try {
          await bot.telegram.sendMessage(defenderPlayer.User.telegramId, defenderPrivateReport, { parse_mode: 'HTML' });
        } catch (e) { console.error(`Failed to send PM to defender ${defenderPlayer.User.telegramId}: ${e.message}`); }
      }

    } catch (error) {
      await t.rollback();
      console.error(`Error resolving mission ${mission.id}:`, error);
    }

    try {
        const missionToDestroy = await AttackMission.findByPk(mission.id);
        if (missionToDestroy) await missionToDestroy.destroy();
    } catch (destroyError) {
        console.error(`Failed to destroy mission ${mission.id}:`, destroyError);
    }
  }
}

module.exports = BattleService;