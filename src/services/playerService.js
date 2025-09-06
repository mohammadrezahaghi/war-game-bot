const { User, Player, Game, Country, City, PlayerArmy, ArmyUnit } = require('../models');
const config = require('../config');
const { Op } = require('sequelize');


/**
 * Finds a user by their telegramId, or creates a new one if not found.
 */
async function findOrCreateUser(telegramUser) {
  const [user] = await User.findOrCreate({
    where: { telegramId: telegramUser.id },
    defaults: {
      firstName: telegramUser.first_name,
      username: telegramUser.username,
    },
  });
  return user;
}

/**
 * Finds a player associated with a user and a specific game (chat).
 */
async function getPlayerInGame(userId, chatId) {
  return await Player.findOne({
    include: [
      { model: User, where: { telegramId: userId }, required: true, attributes: [] },
      { model: Game, where: { chatId: chatId }, required: true, attributes: [] },
    ]
  });
}

/**
 * Gets all games a user is currently a player in.
 */
async function getAllPlayerGames(userId) {
    return await Player.findAll({
      include: [
        { model: User, where: { telegramId: userId }, required: true, attributes: [] },
        { model: Game, required: true, attributes: ['id', 'chatTitle'] }
      ]
    });
}

/**
 * Handles the logic for a player claiming their daily reward.
 */
async function claimDailyReward(playerId) {
  const player = await Player.findByPk(playerId);
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

  if (player.lastDailyReward && new Date(player.lastDailyReward) > twentyFourHoursAgo) {
    const nextRewardTime = new Date(player.lastDailyReward.getTime() + (24 * 60 * 60 * 1000));
    const remainingMillis = nextRewardTime - now;
    const remainingHours = Math.floor(remainingMillis / (1000 * 60 * 60));
    const remainingMinutes = Math.floor((remainingMillis % (1000 * 60 * 60)) / (1000 * 60));
    return {
      success: false,
      message: `هنوز نمی‌توانی پاداش خود را بگیری. لطفا ${remainingHours} ساعت و ${remainingMinutes} دقیقه دیگر تلاش کن.`
    };
  }

  player.balance += config.dailyReward;
  player.lastDailyReward = now;
  await player.save();

  return {
    success: true,
    message: `🎉 تبریک! ${config.dailyReward} سکه به عنوان پاداش روزانه دریافت کردی. موجودی فعلی: ${player.balance} سکه.`
  };
}

/**
 * Fetches a comprehensive status for a given player.
 */
async function getPlayerStatus(playerId) {
  const player = await Player.findByPk(playerId, {
    include: [
      { model: User, attributes: ['firstName'] },
      {
        model: Country,
        attributes: ['name', 'flag'],
        include: [{
          model: City,
          attributes: ['id', 'name'],
          include: [{
            model: PlayerArmy,
            where: { playerId: playerId },
            required: false,
            attributes: ['quantity'],
            include: [{
              model: ArmyUnit,
              attributes: ['name'],
            }]
          }]
        }]
      }
    ]
  });

  if (!player) return null;

  const status = {
    playerName: player.User.firstName,
    country: player.Country,
    balance: player.balance,
    cities: player.Country.Cities.map(city => ({
      name: city.name,
      armies: city.PlayerArmies.map(army => ({
        unitName: army.ArmyUnit.name,
        quantity: army.quantity,
      }))
    }))
  };

  return status;
}

// >>>>>>>> FIX IS HERE: The missing function is added <<<<<<<<<<
/**
 * Fetches a comprehensive army status for a given player.
 * @param {number} playerId - The ID of the player.
 * @returns {Promise<object|null>} A formatted object with player army status.
 */
async function getPlayerArmyStatus(playerId) {
  const armies = await PlayerArmy.findAll({
    where: { 
        playerId,
        quantity: { [Op.gt]: 0 } // Only show units they actually have
    },
    include: [
      { model: ArmyUnit, attributes: ['name'] },
      { model: City, attributes: ['name'] }
    ],
    order: [['cityId', 'ASC']]
  });

  if (!armies || armies.length === 0) return null;

  // Group armies by city
  const cities = {};
  armies.forEach(army => {
    const cityName = army.City.name;
    if (!cities[cityName]) {
      cities[cityName] = [];
    }
    cities[cityName].push({
      unitName: army.ArmyUnit.name,
      quantity: army.quantity,
    });
  });

  return cities;
}
// >>>>>>>> END OF FIX <<<<<<<<<<

module.exports = {
    findOrCreateUser,
    getPlayerInGame,
    claimDailyReward,
    getPlayerStatus,
    getAllPlayerGames,
    getPlayerArmyStatus // <-- And exported here
};

