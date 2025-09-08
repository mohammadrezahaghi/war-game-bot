// src/models/cityOwner.model.js
module.exports = (sequelize, DataTypes) => {
  const CityOwner = sequelize.define('CityOwner', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
  }, {
    timestamps: false // این جدول به timestamps نیاز ندارد
  });

  CityOwner.associate = function(models) {
    CityOwner.belongsTo(models.Game, { foreignKey: { allowNull: false }, onDelete: 'CASCADE' });
    CityOwner.belongsTo(models.City, { foreignKey: { allowNull: false }, onDelete: 'CASCADE' });
    CityOwner.belongsTo(models.Player, { as: 'owner', foreignKey: { name: 'PlayerId', allowNull: false }, onDelete: 'CASCADE' });
  };

  return CityOwner;
};