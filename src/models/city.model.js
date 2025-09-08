// src/models/city.model.js
module.exports = (sequelize, DataTypes) => {
  const City = sequelize.define('City', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING, allowNull: false },
    status: { type: DataTypes.ENUM('available', 'under_attack', 'under_capture'), allowNull: false, defaultValue: 'available' },
    statusUntil: { type: DataTypes.DATE, allowNull: true },
    pendingOwnerPlayerId: { type: DataTypes.INTEGER, allowNull: true }, // این برای فرآیند حمله باقی می‌ماند
    isCapital: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    lastPlunderAmount: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
    // فیلد currentOwnerPlayerId به طور کامل حذف شد
  });

  City.associate = function(models) {
    City.belongsTo(models.Country);
    City.hasMany(models.CityOwner); // <-- رابطه جدید
    City.belongsToMany(models.Game, { through: models.CityOwner }); // <-- رابطه جدید
    City.belongsTo(models.Player, { as: 'pendingOwner', foreignKey: 'pendingOwnerPlayerId' });
    City.hasMany(models.PlayerArmy, { foreignKey: 'cityId' });
  };

  return City;
};