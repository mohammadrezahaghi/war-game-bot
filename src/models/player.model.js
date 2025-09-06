// src/models/player.model.js
module.exports = (sequelize, DataTypes) => {
  const Player = sequelize.define('Player', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    balance: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 500,
    },
    lastDailyReward: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    // Foreign keys for User and Country will be added by associations
  });
  return Player;
};