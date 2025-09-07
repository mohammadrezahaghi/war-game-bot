// src/models/city.model.js
module.exports = (sequelize, DataTypes) => {
  const City = sequelize.define('City', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    // فیلدهای صحیح برای سیستم حمله پیشرفته
    status: {
      type: DataTypes.ENUM('available', 'under_attack', 'under_capture'),
      allowNull: false,
      defaultValue: 'available',
    },
    statusUntil: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    pendingOwnerPlayerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'Players',
        key: 'id',
      }
    }
  });
  return City;
};