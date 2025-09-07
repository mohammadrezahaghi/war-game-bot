const { Player, City, AttackMission, PlayerArmy, ArmyUnit, Country, Game, database, User } = require('../models');
const { Op } = require('sequelize');

/**
 * A utility function to escape characters that are special in HTML.
 * @param {string} str The string to escape.
 * @returns {string} The escaped string.
 */
function escapeHTML(str) {
    return str ? String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}

class BattleService {
  /**
   * Dispatches an attack mission and returns the created mission object.
   */
  static async dispatchAttack(attackerPlayerId, targetCityId, forces) {
    const t = await database.transaction();
    try {
      const targetCity = await City.findByPk(targetCityId, { transaction: t });
      
      if (targetCity.status !== 'available') {
        await t.rollback();
        return { success: false, message: '❌ این شهر در حال حاضر هدف یک عملیات دیگر است و نمی‌توان به آن حمله کرد.' };
      }

      const travelTimeMinutes = 3;
      const arrivalAt = new Date(Date.now() + travelTimeMinutes * 60 * 1000);

      // Create the mission
      const newAttackMission = await AttackMission.create({
        attackerPlayerId,
        targetCityId,
        arrivalAt,
        forces,
      }, { transaction: t });

      targetCity.status = 'under_attack';
      targetCity.statusUntil = arrivalAt;
      await targetCity.save({ transaction: t });

      await t.commit();
      
      // >>>>>>>> FIX IS HERE: Return the created mission object <<<<<<<<<<
      return {
        success: true,
        message: `✅ نیروهای شما اعزام شدند! زمان تقریبی رسیدن به هدف: ${travelTimeMinutes} دقیقه.`,
        mission: newAttackMission 
      };
    } catch (error) {
      await t.rollback();
      console.error('Dispatch Attack Error:', error);
      return { success: false, message: 'خطایی در اعزام نیروها رخ داد.' };
    }
  }

  /**
   * Resolves an arrived attack mission and then destroys it.
   */
  static async resolveAttack(mission, bot) {
    const t = await database.transaction();
    try {
        const { attackerPlayerId, targetCityId, forces: attackingForces } = mission;
        
        // Fetch players with all necessary associations (User, Game, Country)
        const attacker = await Player.findByPk(attackerPlayerId, { include: [Game, Country, User], transaction: t });
        const targetCity = await City.findByPk(targetCityId, { include: [Country], transaction: t });
        const defenderPlayer = await Player.findOne({ where: { CountryId: targetCity.CountryId }, include: [Country, User], transaction: t });
        
        if (!attacker || !attacker.Game) {
            console.error(`Attacker or Game not found for mission ${mission.id}. Deleting mission.`);
            await mission.destroy();
            await t.commit();
            return;
        }

        const battleStartMessage = `⚔️ <b>نبرد آغاز شد!</b> ⚔️\nنیروهای ${attacker.Country.flag} ${attacker.Country.name} به شهر ${targetCity.name} رسیدند...`;
        bot.telegram.sendMessage(attacker.Game.chatId, battleStartMessage, { parse_mode: 'HTML' });
        
        const battleDurationMillis = 10 * 1000; // 10 seconds for a quicker battle simulation
        await new Promise(resolve => setTimeout(resolve, battleDurationMillis));
        
        const defendingForces = await PlayerArmy.findAll({
            where: { cityId: targetCityId, playerId: defenderPlayer ? defenderPlayer.id : null },
            include: [ArmyUnit],
            transaction: t,
        });

        let totalAttackPower = 0;
        for (const unitId in attackingForces) {
            const unit = await ArmyUnit.findByPk(unitId, { transaction: t });
            if (unit) totalAttackPower += unit.attackPower * attackingForces[unitId];
        }
      
        let totalDefensePower = defendingForces.reduce((sum, army) => sum + (army.ArmyUnit.defensePower * army.quantity), 0);

        const finalAttackPower = Math.round(totalAttackPower * (Math.random() * 0.4 + 0.8));
        const finalDefensePower = Math.round(totalDefensePower * (Math.random() * 0.4 + 0.8));
        
        // --- Build Detailed Battle Report ---
        let report = `📜 <b>گزارش نبرد برای شهر ${escapeHTML(targetCity.name)}</b> 📜\n\n`;
        report += `<b>مهاجم:</b> ${attacker.Country.flag} ${escapeHTML(attacker.User.firstName)} (${escapeHTML(attacker.Country.name)})\n`;
        if (defenderPlayer && defenderPlayer.User && defenderPlayer.Country) {
            report += `<b>مدافع:</b> ${defenderPlayer.Country.flag} ${escapeHTML(defenderPlayer.User.firstName)} (${escapeHTML(defenderPlayer.Country.name)})\n\n`;
        }
        report += `⚔️ قدرت نهایی حمله: <code>${finalAttackPower}</code>\n`;
        report += `🛡️ قدرت نهایی دفاع: <code>${finalDefensePower}</code>\n\n`;
        report += `------------------------------------\n\n`;

        if (finalAttackPower > finalDefensePower) {
            report += `🏆 <b>نتیجه: پیروزی برای ${escapeHTML(attacker.User.firstName)}!</b> ✅\n\n`;
            
            if (defenderPlayer) {
                await PlayerArmy.destroy({ where: { cityId: targetCityId, playerId: defenderPlayer.id }, transaction: t });
                report += `- تمام نیروهای مدافع نابود شدند.\n`;
            }

            // Attacker casualties
            const lossRatio = Math.min(finalDefensePower / finalAttackPower, 0.8);
            report += '<b>تلفات نیروهای مهاجم:</b>\n';
            for (const unitId in attackingForces) {
                const sentQuantity = attackingForces[unitId];
                const losses = Math.floor(sentQuantity * lossRatio);
                const unit = await ArmyUnit.findByPk(unitId, { transaction: t });
                if (losses > 0 && unit) {
                    report += ` - ${losses} عدد ${escapeHTML(unit.name)} از دست رفت.\n`;
                }
            }
            
            targetCity.status = 'under_capture';
            targetCity.statusUntil = new Date(Date.now() + 5 * 60 * 1000);
            targetCity.pendingOwnerPlayerId = attackerPlayerId;
            report += `\n🔔 <b>اطلاعیه:</b>\nشهر <b>${escapeHTML(targetCity.name)}</b> آسیب‌پذیر شده و تا <b>۵ دقیقه دیگر</b> به تصرف در خواهد آمد!`;

        } else {
            report += `☠️ <b>نتیجه: شکست برای ${escapeHTML(attacker.User.firstName)}!</b> ❌\n\n`;
            
            report += '<b>تلفات نیروهای مهاجم:</b>\n- تمام نیروهای اعزامی نابود شدند.\n';

            targetCity.status = 'available';
            targetCity.statusUntil = null;
        }

        await targetCity.save({ transaction: t });
        await t.commit();
        
        bot.telegram.sendMessage(attacker.Game.chatId, report, { parse_mode: 'HTML' });
        
    } catch (error) {
        await t.rollback();
        console.error(`Error resolving mission ${mission.id}:`, error);
    }
    
    try {
        await mission.destroy();
    } catch (destroyError) {
        console.error(`Failed to destroy mission ${mission.id}:`, destroyError);
    }
  }
}

module.exports = BattleService;

