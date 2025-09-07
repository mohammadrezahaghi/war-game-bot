// src/models/attackMission.model.js
module.exports = (sequelize, DataTypes) => {
  const AttackMission = sequelize.define('AttackMission', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    arrivalAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    forces: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
  });
  return AttackMission;
};