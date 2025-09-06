const { City, Player, Game, Country } = require('../models'); // Import Country model
const { Op } = require('sequelize');

async function checkAndFinalizeCaptures(bot) {
  try {
    const vulnerableCities = await City.findAll({
      where: {
        captureCooldownUntil: { [Op.ne]: null, [Op.lt]: new Date() }
      },
      include: [
        { model: Player, as: 'currentOwner' },
        { 
          model: Player, 
          as: 'pendingOwner', 
          // >>>>>>>> FIX IS HERE: We must include the Country model to get its name <<<<<<<<<<
          include: [
            { model: Game },
            { model: Country } // This ensures `newOwner.Country` will exist
          ] 
        }
      ]
    });

    for (const city of vulnerableCities) {
      // Safety check in case something goes wrong with the data
      if (!city.pendingOwner || !city.pendingOwner.Game || !city.pendingOwner.Country) {
          console.error(`Skipping city capture for City ID ${city.id} due to incomplete data.`);
          continue;
      }
        
      const newOwner = city.pendingOwner;
      const gameChatId = newOwner.Game.chatId;

      // Update city ownership
      city.currentOwnerPlayerId = newOwner.id;
      city.CountryId = newOwner.CountryId; // Change city's country allegiance
      city.captureCooldownUntil = null;
      city.pendingOwnerPlayerId = null;
      await city.save();

      // Announce the capture in the group chat
      // The error was here because `newOwner.Country` was undefined
      let announcement = `🔔 <b>تصرف نهایی شد</b> 🔔\n\n`;
      announcement += `شهر <b>${city.name}</b> رسما به قلمرو کشور ${newOwner.Country.flag} <b>${newOwner.Country.name}</b> پیوست!`;
      
      // Use bot.telegram.sendMessage and parse_mode: 'HTML'
      bot.telegram.sendMessage(gameChatId, announcement, { parse_mode: 'HTML' });
    }
  } catch (error) {
    console.error('Error in city capture job:', error);
  }
}

function startCityCaptureJob(bot) {
  console.log('City capture job started. Checking every 30 seconds.');
  // Run every 30 seconds
  setInterval(() => checkAndFinalizeCaptures(bot), 30000);
}

module.exports = { startCityCaptureJob };
