// src/jobs/cityCapture.job.js
const { City, Player, Game, Country, CityOwner, User, database } = require('../models');
const { Op } = require('sequelize');

function escapeHTML(str) {
  return str ? String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : '';
}

async function checkAndFinalizeCaptures(bot) {
  const t = await database.transaction();
  try {
    const vulnerableCities = await City.findAll({
      where: {
        status: 'under_capture',
        statusUntil: { [Op.lt]: new Date() }
      },
      include: [{ 
        model: Player, 
        as: 'pendingOwner', 
        include: [ Game, Country, User ] 
      }],
      transaction: t
    });

    for (const city of vulnerableCities) {
      if (!city.pendingOwner || !city.pendingOwner.Game) continue;
        
      const newOwner = city.pendingOwner;
      const game = newOwner.Game;
      const plunderedAmount = city.lastPlunderAmount || 0;

      const ownershipRecord = await CityOwner.findOne({
          where: { CityId: city.id, GameId: game.id },
          transaction: t
      });

      if (ownershipRecord) {
          ownershipRecord.PlayerId = newOwner.id;
          await ownershipRecord.save({ transaction: t });
      }

      city.status = 'available';
      city.statusUntil = null;
      city.pendingOwnerPlayerId = null;
      city.lastPlunderAmount = 0;
      await city.save({ transaction: t });

      let announcement = `🔔 <b>تصرف نهایی شد!</b> 🔔\n\n`;
      announcement += `شهر <b>${escapeHTML(city.name)}</b> رسماً به قلمرو کشور ${newOwner.Country.flag} <b>${escapeHTML(newOwner.Country.name)}</b> پیوست!`;
      if (plunderedAmount > 0) {
        announcement += `\n💰 در این عملیات مجموعاً <code>${plunderedAmount.toLocaleString()}</code> سکه به غنیمت گرفته شد.`;
      }
      
      await bot.telegram.sendMessage(game.chatId, announcement, { parse_mode: 'HTML' });

      try {
        let privateMessage = `گزارش فرماندهی:\n\n`
        privateMessage += `✅ تصرف شهر <b>${escapeHTML(city.name)}</b> با موفقیت نهایی شد و به کنترل کامل شما درآمد.`;
        if (plunderedAmount > 0) {
            privateMessage += `\n💰 یادآوری: شما در نبرد این شهر <code>${plunderedAmount.toLocaleString()}</code> سکه به غنیمت گرفتید.`;
        }
        await bot.telegram.sendMessage(newOwner.User.telegramId, privateMessage, { parse_mode: 'HTML' });
      } catch(e) {
          console.error(`Failed to send capture PM to ${newOwner.User.telegramId}: ${e.message}`);
      }
    }

    await t.commit();
  } catch (error) {
    await t.rollback();
    console.error('Error in city capture job:', error);
  }
}

function startCityCaptureJob(bot) {
  console.log('City capture job started. Checking every 30 seconds.');
  setInterval(() => checkAndFinalizeCaptures(bot), 30000);
}

module.exports = { startCityCaptureJob };