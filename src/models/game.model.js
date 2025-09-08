// src/models/game.model.js
module.exports = (sequelize, DataTypes) => {
  const Game = sequelize.define('Game', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    chatId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      unique: true,
    },
    // Field to store the group's name for easy identification
    chatTitle: { // <-- فیلد جدید
      type: DataTypes.STRING,
      allowNull: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  });
  Game.associate = function (models) {
    Game.hasMany(models.Player);
    Game.hasMany(models.CityOwner); // <-- رابطه جدید
    Game.belongsToMany(models.City, { through: models.CityOwner }); // <-- رابطه جدید
  };
  return Game;
};