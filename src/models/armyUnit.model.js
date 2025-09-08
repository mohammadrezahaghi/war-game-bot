// src/models/armyUnit.model.js
module.exports = (sequelize, DataTypes) => {
  const ArmyUnit = sequelize.define('ArmyUnit', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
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
  ArmyUnit.associate = function (models) {
    ArmyUnit.hasMany(models.PlayerArmy, { foreignKey: 'unitId' });
    ArmyUnit.belongsToMany(models.Player, {
      through: { model: models.PlayerArmy, unique: false }, // به Sequelize می‌گوییم constraint خودکار نسازد
      foreignKey: 'unitId'
    });
  };
  return ArmyUnit;
};