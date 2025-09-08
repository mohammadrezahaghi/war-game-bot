// src/models/index.js
const { Sequelize } = require('sequelize');
const path = require('path');

try {
    require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
} catch (e) {}

const database = new Sequelize(process.env.DB_URL, {
  dialect: 'postgres',
  logging: false,
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  }
});

const models = {
  Game: require('./game.model')(database, Sequelize),
  User: require('./user.model')(database, Sequelize),
  Player: require('./player.model')(database, Sequelize),
  Country: require('./country.model')(database, Sequelize),
  City: require('./city.model')(database, Sequelize),
  CityOwner: require('./cityOwner.model')(database, Sequelize), // <-- این خط را اضافه کنید
  ArmyUnit: require('./armyUnit.model')(database, Sequelize),
  PlayerArmy: require('./playerArmy.model')(database, Sequelize),
  AttackMission: require('./attackMission.model')(database, Sequelize),
};

// حلقه استاندارد برای فراخوانی خودکار روابط از هر مدل
Object.keys(models).forEach(modelName => {
  if (models[modelName].associate) {
    models[modelName].associate(models);
  }
});

models.database = database;
models.Sequelize = Sequelize;

module.exports = models;