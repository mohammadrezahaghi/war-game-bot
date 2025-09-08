// src/bot/commands/admin/announcement.js
const AnnouncementService = require('../../../services/announcementService');

module.exports = (bot) => {
    bot.command('announce', async (ctx) => {
        // مرحله ۱: چک کردن اینکه آیا دستور توسط ادمین اجرا شده است
        if (ctx.from.id.toString() !== process.env.ADMIN_TELEGRAM_ID) {
            return ctx.reply('شما اجازه استفاده از این دستور را ندارید.');
        }

        // مرحله ۲: چک کردن اینکه آیا دستور روی یک پیام ریپلای شده است
        if (!ctx.message.reply_to_message) {
            return ctx.reply('لطفاً این دستور را روی پیامی که می‌خواهید ارسال شود، ریپلای کنید.');
        }

        // مرحله ۳: استخراج هدف ارسال (pv, groups, all)
        const args = ctx.message.text.split(' ');
        const target = args[1] || 'all'; // پیش‌فرض: ارسال به همه

        if (!['pv', 'groups', 'all'].includes(target)) {
            return ctx.reply('هدف نامعتبر است. لطفاً یکی از گزینه‌های زیر را انتخاب کنید:\n/announce pv\n/announce groups\n/announce all');
        }

        const messageToBroadcast = ctx.message.reply_to_message;
        
        // فراخوانی سرویس در پس‌زمینه (برای جلوگیری از هنگ کردن ربات)
        AnnouncementService.broadcast(ctx, target, messageToBroadcast);

        // ارسال تاییدیه فوری به ادمین
        ctx.reply(`دستور ارسال اعلان برای هدف "${target}" دریافت شد. فرآیند در پس‌زمینه اجرا می‌شود و در پایان به شما گزارش داده خواهد شد.`);
    });
};