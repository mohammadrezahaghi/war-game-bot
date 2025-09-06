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
    // New fields for the 5-minute capture timer
    captureCooldownUntil: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    pendingOwnerPlayerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'Players', // Note: This should match the table name of the Player model
        key: 'id',
      }
    }
    // Foreign keys for originalOwner (Country) and currentOwner (Player)
    // will be added via associations.
  });
  return City;
};