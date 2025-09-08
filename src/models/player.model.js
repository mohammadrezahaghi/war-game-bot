// src/models/player.model.js
module.exports = (sequelize, DataTypes) => {
  const Player = sequelize.define('Player', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    balance: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 500 },
    lastDailyReward: { type: DataTypes.DATE, allowNull: true },
  });

  Player.associate = function(models) {
    Player.belongsTo(models.Game);
    Player.belongsTo(models.User, { foreignKey: 'UserId', targetKey: 'telegramId' });
    Player.belongsTo(models.Country);
    Player.hasMany(models.PlayerArmy, { foreignKey: 'playerId' });

    // این بخش اصلاح شده است
    Player.belongsToMany(models.ArmyUnit, {
      through: { model: models.PlayerArmy, unique: false }, // جلوگیری از ساخت constraint خودکار
      foreignKey: 'playerId'
    });
  };

  return Player;
};