// src/jobs/cityCapture.job.js
const { City, Player, Game, Country } = require('../models');
const { Op } = require('sequelize');

async function checkAndFinalizeCaptures(bot) {
  try {
    const vulnerableCities = await City.findAll({
      where: {
        status: 'under_capture', // فقط شهرهای در حال تصرف را چک کن
        statusUntil: { [Op.lt]: new Date() } // که زمانشان تمام شده
      },
      include: [
        { 
          model: Player, 
          as: 'pendingOwner', 
          include: [ Game, Country ] 
        }
      ]
    });

    for (const city of vulnerableCities) {
      if (!city.pendingOwner || !city.pendingOwner.Game || !city.pendingOwner.Country) continue;
        
      const newOwner = city.pendingOwner;
      const gameChatId = newOwner.Game.chatId;

      city.currentOwnerPlayerId = newOwner.id;
      city.CountryId = newOwner.CountryId;
      city.status = 'available'; // شهر را آزاد کن
      city.statusUntil = null;
      city.pendingOwnerPlayerId = null;
      await city.save();

      let announcement = `🔔 <b>تصرف نهایی شد</b> 🔔\n\n`;
      announcement += `شهر <b>${city.name}</b> رسما به قلمرو کشور ${newOwner.Country.flag} <b>${newOwner.Country.name}</b> پیوست!`;
      
      bot.telegram.sendMessage(gameChatId, announcement, { parse_mode: 'HTML' });
    }
  } catch (error) {
    console.error('Error in city capture job:', error);
  }
}

function startCityCaptureJob(bot) {
  console.log('City capture job started. Checking every 30 seconds.');
  setInterval(() => checkAndFinalizeCaptures(bot), 30000);
}

module.exports = { startCityCaptureJob };