// src/models/city.model.js
module.exports = (sequelize, DataTypes) => {
  const City = sequelize.define('City', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    status: { type: DataTypes.ENUM('available', 'under_attack', 'under_capture'), allowNull: false, defaultValue: 'available' },
    statusUntil: { type: DataTypes.DATE, allowNull: true },
    pendingOwnerPlayerId: { type: DataTypes.INTEGER, allowNull: true },
    currentOwnerPlayerId: { type: DataTypes.INTEGER, allowNull: true },
    isCapital: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // فیلد جدید برای ذخیره موقت مقدار غارت
    lastPlunderAmount: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0,
    },
  });

  City.associate = function (models) {
    City.belongsTo(models.Country);
    City.belongsTo(models.Player, { as: 'currentOwner', foreignKey: 'currentOwnerPlayerId' });
    City.belongsTo(models.Player, { as: 'pendingOwner', foreignKey: 'pendingOwnerPlayerId' });
    City.hasMany(models.PlayerArmy, { foreignKey: 'cityId' });
  };

  return City;
};