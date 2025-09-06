const { privateOnly } = require('../../middlewares/chatType');

module.exports = (bot) => {
  // This file only defines the command to enter the scene.
  // The scene itself is defined in `scenes/myArmy.scene.js` and registered in `bot.js`.
  bot.hears('🪖 ارتش من', privateOnly, (ctx) => ctx.scene.enter('my-army-scene'));
};

