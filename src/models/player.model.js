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
    Player.hasMany(models.CityOwner, { foreignKey: 'PlayerId' }); // <-- رابطه جدید
    Player.hasMany(models.PlayerArmy, { foreignKey: 'playerId' });
    Player.belongsToMany(models.ArmyUnit, { through: { model: models.PlayerArmy, unique: false }, foreignKey: 'playerId' });
  };

  return Player;
};