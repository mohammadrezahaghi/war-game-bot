// src/models/armyUnit.model.js
module.exports = (sequelize, DataTypes) => {
  const ArmyUnit = sequelize.define('ArmyUnit', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING, // e.g., 'Tank', 'Fighter Jet', 'Missile'
      allowNull: false,
      unique: true,
    },
    cost: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    attackPower: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    defensePower: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  });
  return ArmyUnit;
};