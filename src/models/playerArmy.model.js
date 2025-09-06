module.exports = (sequelize, DataTypes) => {
  const PlayerArmy = sequelize.define('PlayerArmy', {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    // Foreign keys for playerId, unitId, and cityId will be added by associations
  }, {
    // This tells the database that the combination of these three fields must be unique.
    // A player can have tanks in Tehran AND tanks in Isfahan, but cannot have two separate
    // records for tanks in Tehran.
    indexes: [
      {
        unique: true,
        fields: ['playerId', 'unitId', 'cityId']
      }
    ]
  });
  return PlayerArmy;
};

