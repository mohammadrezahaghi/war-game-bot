const { Player, City, PlayerArmy, ArmyUnit, Country, database } = require('../models');
const { Op } = require('sequelize');

class BattleService {
    /**
     * Calculates the outcome of an attack.
     * @param {number} attackerPlayerId - The ID of the attacking player.
     * @param {number} targetCityId - The ID of the city being attacked.
     * @param {object} attackingForces - An object mapping unitId to quantity, e.g., { 1: 10, 2: 5 }.
     * @returns {Promise<string>} A formatted battle report string.
     */
    static async initiateAttack(attackerPlayerId, targetCityId, attackingForces) {
        const t = await database.transaction();
        try {
            // --- 1. Fetch all necessary data ---
            const attacker = await Player.findByPk(attackerPlayerId, { transaction: t });
            const targetCity = await City.findByPk(targetCityId, {
                include: [{ model: Country, as: 'originalOwner' }],
                transaction: t,
            });

            if (targetCity.CountryId === attacker.CountryId) {
                await t.rollback();
                return 'شما نمی‌توانید به شهرهای کشور خودتان حمله کنید!';
            }

            const defenderPlayer = await Player.findOne({ where: { CountryId: targetCity.CountryId }, transaction: t });

            const defendingForces = await PlayerArmy.findAll({
                where: { cityId: targetCityId, playerId: defenderPlayer ? defenderPlayer.id : null },
                include: [ArmyUnit],
                transaction: t,
            });

            // --- 2. Calculate Battle Powers with randomness ---
            let totalAttackPower = 0;
            for (const unitId in attackingForces) {
                const unit = await ArmyUnit.findByPk(unitId, { transaction: t });
                totalAttackPower += unit.attackPower * attackingForces[unitId];
            }

            let totalDefensePower = defendingForces.reduce((sum, army) => {
                return sum + (army.ArmyUnit.defensePower * army.quantity);
            }, 0);

            const finalAttackPower = Math.round(totalAttackPower * (Math.random() * 0.4 + 0.8));
            const finalDefensePower = Math.round(totalDefensePower * (Math.random() * 0.4 + 0.8));

            // --- 3. Determine Outcome and Apply Damage ---
            let report = `📜 <b>گزارش نبرد برای شهر ${targetCity.name}</b> 📜\n\n`;
            report += `نیروی مهاجم: ⚔️ ${finalAttackPower}\n`;
            report += `نیروی مدافع: 🛡️ ${finalDefensePower}\n\n`;

            if (finalAttackPower > finalDefensePower) { // Attacker Wins
                report += `<b>پیروزی برای مهاجم!</b> ✅\n\n`;

                if (defenderPlayer) {
                    await PlayerArmy.destroy({ where: { cityId: targetCityId, playerId: defenderPlayer.id }, transaction: t });
                    report += `تمام نیروهای مدافع در شهر ${targetCity.name} نابود شدند.\n`;
                }

                const lossRatio = Math.min(finalDefensePower / finalAttackPower, 0.8);
                let attackerLossesReport = 'تلفات نیروهای مهاجم:\n';

                for (const unitId in attackingForces) {
                    const sentQuantity = attackingForces[unitId];
                    const losses = Math.floor(sentQuantity * lossRatio);

                    // >>>>>>>> FIX IS HERE: We must include ArmyUnit to get its name <<<<<<<<<<
                    const playerArmyStack = await PlayerArmy.findOne({
                        where: { playerId: attackerPlayerId, unitId: unitId, quantity: { [Op.gt]: 0 } },
                        include: [ArmyUnit],
                        transaction: t
                    });

                    if (playerArmyStack) {
                        playerArmyStack.quantity -= losses;
                        await playerArmyStack.save({ transaction: t });
                        // The error was caused because playerArmyStack.ArmyUnit was undefined without the include
                        attackerLossesReport += ` - ${losses} عدد ${playerArmyStack.ArmyUnit.name} از دست رفت.\n`;
                    }
                }
                report += attackerLossesReport;

                targetCity.captureCooldownUntil = new Date(Date.now() + 10 * 1000);
                targetCity.pendingOwnerPlayerId = attackerPlayerId;
                await targetCity.save({ transaction: t });

                report += `\nشهر ${targetCity.name} آسیب‌پذیر شده و تا <b>۵ دقیقه دیگر</b> به تصرف شما در خواهد آمد!`;

            } else { // Defender Wins or Draw
                report += `<b>شکست برای مهاجم!</b> ❌\n\n`;

                let remainingToDeduct = { ...attackingForces };
                const attackerArmyStacks = await PlayerArmy.findAll({ where: { playerId: attackerPlayerId }, transaction: t });

                for (const stack of attackerArmyStacks) {
                    if (remainingToDeduct[stack.unitId] && remainingToDeduct[stack.unitId] > 0) {
                        const deduction = Math.min(stack.quantity, remainingToDeduct[stack.unitId]);
                        stack.quantity -= deduction;
                        remainingToDeduct[stack.unitId] -= deduction;
                        await stack.save({ transaction: t });
                    }
                }

                report += 'تمام نیروهای اعزامی شما در این حمله نابود شدند.\n';
            }

            await t.commit();
            return report;

        } catch (error) {
            await t.rollback();
            console.error('BattleService error:', error);
            return 'یک خطای ناشناخته در حین نبرد رخ داد. عملیات لغو شد.';
        }
    }
}

module.exports = BattleService;
