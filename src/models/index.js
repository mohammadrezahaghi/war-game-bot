const { Sequelize } = require('sequelize');
const path = require('path');

// اطمینان از لود شدن متغیرهای محیطی
try {
    require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
} catch (e) {}

const database = new Sequelize(process.env.DB_URL, {
  dialect: 'postgres',
  logging: false,
});

const models = {
  Game: require('./game.model')(database, Sequelize),
  User: require('./user.model')(database, Sequelize),
  Player: require('./player.model')(database, Sequelize),
  Country: require('./country.model')(database, Sequelize),
  City: require('./city.model')(database, Sequelize),
  ArmyUnit: require('./armyUnit.model')(database, Sequelize),
  PlayerArmy: require('./playerArmy.model')(database, Sequelize),
};

// --- Define Associations ---

// 1. Basic Associations
models.Game.hasMany(models.Player);
models.Player.belongsTo(models.Game);

models.Player.belongsTo(models.User, { foreignKey: 'UserId', targetKey: 'telegramId' });
models.User.hasMany(models.Player, { foreignKey: 'UserId', sourceKey: 'telegramId' });

models.Player.belongsTo(models.Country);
models.Country.hasMany(models.Player);

models.Country.hasMany(models.City);
models.City.belongsTo(models.Country);

models.City.belongsTo(models.Country, { as: 'originalOwner' });
models.City.belongsTo(models.Player, { as: 'currentOwner', foreignKey: 'currentOwnerPlayerId', allowNull: true });
models.City.belongsTo(models.Player, { as: 'pendingOwner', foreignKey: 'pendingOwnerPlayerId', allowNull: true });


// 2. Direct Associations on the Join Table (`PlayerArmy`)
models.PlayerArmy.belongsTo(models.City, { foreignKey: 'cityId' });
models.PlayerArmy.belongsTo(models.Player, { foreignKey: 'playerId' });
models.PlayerArmy.belongsTo(models.ArmyUnit, { foreignKey: 'unitId' });

// 3. Reverse Direct Associations (`hasMany`)
// This explicitly tells Sequelize that a City can contain multiple army records.
models.City.hasMany(models.PlayerArmy, { foreignKey: 'cityId' });
models.Player.hasMany(models.PlayerArmy, { foreignKey: 'playerId' });
models.ArmyUnit.hasMany(models.PlayerArmy, { foreignKey: 'unitId' });


// 4. Many-to-Many Associations (Defined LAST to avoid conflicts)
models.Player.belongsToMany(models.ArmyUnit, {
  through: {
    model: models.PlayerArmy,
    unique: false // This disables Sequelize's default composite key
  },
  foreignKey: 'playerId',
  constraints: false
});
models.ArmyUnit.belongsToMany(models.Player, {
  through: {
    model: models.PlayerArmy,
    unique: false // Disabling it for the reverse association as well
  },
  foreignKey: 'unitId',
  constraints: false
});


models.database = database;
models.Sequelize = Sequelize;

module.exports = models;

