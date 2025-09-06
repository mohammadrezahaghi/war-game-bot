const { Telegraf, session, Scenes } = require('telegraf');
const fs = require('fs');
const path = require('path');
const config = require('../config');

// --- 1. Import ALL scenes ---
// مطمئن شوید که مسیر این فایل‌ها درست است
const joinGameScene = require('./scenes/joinGame.scene');
const shopScene = require('./scenes/shop.scene');
const dailyRewardScene = require('./scenes/daily.scene');
const attackScene = require('./scenes/attack.scene');
const myArmyScene = require('./scenes/myArmy.scene');

/**
 * Recursively loads command files from a directory and its subdirectories.
 * @param {Telegraf} bot The Telegraf bot instance.
 * @param {string} dirPath The directory to load commands from.
 */
function loadCommands(bot, dirPath) {
  fs.readdirSync(dirPath, { withFileTypes: true }).forEach(entry => {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      // If it's a directory, recurse into it
      loadCommands(bot, fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      // If it's a JS file, require and register it
      const command = require(fullPath);
      if (typeof command === 'function') {
        command(bot);
      }
    }
  });
}

function initializeBot() {
  const bot = new Telegraf(config.botToken);

  // --- 2. Register ALL scenes in the Stage ---
  // این بخش تمام صحنه‌ها را به ربات معرفی می‌کند
  const stage = new Scenes.Stage([
    joinGameScene,
    shopScene,
    dailyRewardScene,
    attackScene,
    myArmyScene
  ]);
  
  bot.use(session());
  bot.use(stage.middleware());

  // --- Dynamic Command Loading from subdirectories ---
  const commandsPath = path.join(__dirname, 'commands');
  loadCommands(bot, commandsPath);

  // --- Error Handling ---
  bot.catch((err, ctx) => {
    console.error(`Error for ${ctx.updateType}`, err);
    try {
      ctx.reply('متاسفانه خطایی رخ داد. لطفا دوباره تلاش کنید.');
    } catch (e) {
      console.error('Failed to send error message', e);
    }
  });
  
  return bot;
}

module.exports = { initializeBot };

