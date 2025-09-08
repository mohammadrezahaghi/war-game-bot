// src/models/playerArmy.model.js
module.exports = (sequelize, DataTypes) => {
  const PlayerArmy = sequelize.define('PlayerArmy', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  }, {
    indexes: [{ unique: true, fields: ['playerId', 'unitId', 'cityId'] }]
  });

  PlayerArmy.associate = function(models) {
    PlayerArmy.belongsTo(models.City, { foreignKey: 'cityId' });
    PlayerArmy.belongsTo(models.Player, { foreignKey: 'playerId' });
    PlayerArmy.belongsTo(models.ArmyUnit, { foreignKey: 'unitId' });
  };

  return PlayerArmy;
};