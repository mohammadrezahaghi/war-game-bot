// src/models/attackMission.model.js
module.exports = (sequelize, DataTypes) => {
  const AttackMission = sequelize.define('AttackMission', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    arrivalAt: { type: DataTypes.DATE, allowNull: false },
    forces: { type: DataTypes.JSONB, allowNull: false },
    originCityId: { type: DataTypes.INTEGER, allowNull: false },
  });

  AttackMission.associate = function(models) {
    AttackMission.belongsTo(models.Player, { as: 'attacker', foreignKey: 'attackerPlayerId' });
    AttackMission.belongsTo(models.City, { as: 'targetCity', foreignKey: 'targetCityId' });
    AttackMission.belongsTo(models.City, { as: 'originCity', foreignKey: 'originCityId' });
  };

  return AttackMission;
};