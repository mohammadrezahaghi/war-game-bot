// src/jobs/attackResolution.job.js
const { AttackMission, City } = require('../models');
const BattleService = require('../services/battleService');
const { Op } = require('sequelize');

async function checkAndResolveAttacks(bot) {
  try {
    // Find missions where troops have arrived
    const arrivingMissions = await AttackMission.findAll({
      where: { arrivalAt: { [Op.lte]: new Date() } }
    });

    for (const mission of arrivingMissions) {
      // Resolve the battle and destroy the mission record
      await BattleService.resolveAttack(mission, bot);
      await mission.destroy();
    }
  } catch (error) {
    console.error('Error in attack resolution job:', error);
  }
}

// A new job to reset city statuses if they get stuck
async function cleanUpStuckCities() {
    try {
        await City.update(
            { status: 'available', statusUntil: null },
            // ما فقط شهرهایی را ریست می‌کنیم که در وضعیت 'under_attack' گیر کرده‌اند
            // و شهرهای 'under_capture' را نادیده می‌گیریم.
            { where: { status: 'under_attack', statusUntil: { [Op.lt]: new Date() } } }
        );
    } catch(error) {
        console.error('Error cleaning up stuck cities:', error);
    }
}

function startAttackJobs(bot) {
  console.log('Attack resolution jobs started.');
  setInterval(() => checkAndResolveAttacks(bot), 20000); // Check every 20 seconds
  setInterval(cleanUpStuckCities, 60000); // Check every minute
}

module.exports = { startAttackJobs };