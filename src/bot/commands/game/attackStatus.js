// src/bot/commands/game/attackStatus.js
const { AttackMission, Player } = require('../../../models');
const { groupOnly } = require('../../middlewares/chatType');

module.exports = (bot) => {
    bot.action(/^STATUS_ATTACK_(\d+)$/, groupOnly, async (ctx) => {
        const missionId = parseInt(ctx.match[1], 10);
        const clickerTelegramId = ctx.from.id; // ID کاربری که روی دکمه کلیک کرده

        const mission = await AttackMission.findByPk(missionId);

        if (!mission) {
            return ctx.answerCbQuery('این ماموریت دیگر وجود ندارد یا به پایان رسیده است.', { show_alert: true });
        }

        // پیدا کردن بازیکن مهاجم برای چک کردن ID
        const attacker = await Player.findByPk(mission.attackerPlayerId);

        // چک کردن دسترسی: فقط مهاجم می‌تواند وضعیت را ببیند
        if (!attacker || parseInt(attacker.UserId, 10) !== parseInt(clickerTelegramId, 10)) {
            return ctx.answerCbQuery('شما دسترسی به اطلاعات این حمله را ندارید.', { show_alert: true });
        }

        // محاسبه زمان باقی‌مانده
        const now = new Date();
        const arrivalAt = new Date(mission.arrivalAt);
        const remainingMillis = arrivalAt - now;

        if (remainingMillis <= 0) {
            return ctx.answerCbQuery('نیروهای شما به مقصد رسیده‌اند و نبرد در جریان است.', { show_alert: true });
        }

        const remainingSecondsTotal = Math.floor(remainingMillis / 1000);
        const minutes = Math.floor(remainingSecondsTotal / 60);
        const seconds = remainingSecondsTotal % 60;

        const message = `نیروها در راه هستند.\nزمان باقی‌مانده تا رسیدن: ${minutes} دقیقه و ${seconds} ثانیه`;

        // نمایش نتیجه در قالب پاپ آپ (alert)
        return ctx.answerCbQuery(message, { show_alert: true });
    });
};