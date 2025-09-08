// src/models/country.model.js
module.exports = (sequelize, DataTypes) => {
  const Country = sequelize.define('Country', {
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
    flag: {
      type: DataTypes.STRING,
      allowNull: false,
    },
  });
  Country.associate = function (models) { Country.hasMany(models.Player); Country.hasMany(models.City); };
  return Country;
};