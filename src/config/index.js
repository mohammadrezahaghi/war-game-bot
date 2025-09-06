// src/config/index.js
require('dotenv').config();

module.exports = {
  botToken: process.env.BOT_TOKEN,
  dbUrl: process.env.DB_URL,
  dailyReward: parseInt(process.env.DAILY_COIN_REWARD, 10) || 100,
  initialBalance: parseInt(process.env.INITIAL_BALANCE, 10) || 500,
};