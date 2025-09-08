// src/services/announcementService.js
const { User, Game } = require('../models');

// یک تابع کمکی برای ایجاد تاخیر بین ارسال‌ها
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class AnnouncementService {
    static async broadcast(ctx, target, messageToCopy) {
        let targets = [];
        let successCount = 0;
        let failureCount = 0;

        // مرحله ۱: جمع‌آوری لیست هدف‌ها
        if (target === 'pv' || target === 'all') {
            const users = await User.findAll({ attributes: ['telegramId'], raw: true });
            targets.push(...users.map(u => ({ type: 'pv', id: u.telegramId })));
        }
        if (target === 'groups' || target === 'all') {
            const games = await Game.findAll({ attributes: ['chatId'], raw: true });
            targets.push(...games.map(g => ({ type: 'group', id: g.chatId })));
        }

        // مرحله ۲: ارسال پیام اولیه به ادمین
        const feedbackMessage = await ctx.reply(`📣 فرآیند ارسال اعلان برای ${targets.length} هدف آغاز شد...`);

        // مرحله ۳: حلقه ارسال پیام‌ها با تاخیر
        for (const targetInfo of targets) {
            try {
                await ctx.telegram.copyMessage(targetInfo.id, messageToCopy.chat.id, messageToCopy.message_id);
                successCount++;
            } catch (error) {
                // خطاهایی مثل بلاک بودن ربات توسط کاربر یا خروج از گروه را ثبت می‌کنیم
                console.error(`Failed to send to ${targetInfo.id}: ${error.message}`);
                failureCount++;
            }
            // تاخیر ۱۵۰ میلی‌ثانیه‌ای برای جلوگیری از محدودیت تلگرام
            await sleep(150);
        }

        // مرحله ۴: ویرایش پیام اولیه و ارائه گزارش نهایی
        const finalReport = `✅ فرآیند ارسال اعلان به پایان رسید.\n\n` +
                            `- <b>ارسال موفق:</b> ${successCount}\n` +
                            `- <b>ارسال ناموفق:</b> ${failureCount}`;
        
        await ctx.telegram.editMessageText(feedbackMessage.chat.id, feedbackMessage.message_id, null, finalReport, { parse_mode: 'HTML' });
    }
}

module.exports = AnnouncementService;