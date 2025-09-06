// src/bot/middlewares/chatType.js

// This middleware ensures the command is only used in a group or supergroup.
const groupOnly = async (ctx, next) => {
  if (ctx.chat.type === 'group' || ctx.chat.type === 'supergroup') {
    return next(); // Continue to the next middleware or the command handler
  }
  await ctx.reply('این دستور فقط در گروه‌ها قابل استفاده است.');
};

// This middleware ensures the command is only used in a private chat.
const privateOnly = async (ctx, next) => {
  if (ctx.chat.type === 'private') {
    return next();
  }
  await ctx.reply('این دستور فقط در چت خصوصی با ربات قابل استفاده است.');
};

module.exports = { groupOnly, privateOnly };