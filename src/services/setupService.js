// src/services/setupService.js
const { Country, City, ArmyUnit } = require('../models');

const COUNTRIES_DATA = [
  { name: 'ایران', flag: '🇮🇷' },
  { name: 'ایالات متحده', flag: '🇺🇸' },
  { name: 'روسیه', flag: '🇷🇺' },
  { name: 'چین', flag: '🇨🇳' },
];

const CITIES_DATA = [
  { name: 'تهران', countryName: 'ایران' }, { name: 'اصفهان', countryName: 'ایران' }, { name: 'شیراز', countryName: 'ایران' },
  { name: 'نیویورک', countryName: 'ایالات متحده' }, { name: 'واشنگتن', countryName: 'ایالات متحده' }, { name: 'لس آنجلس', countryName: 'ایالات متحده' },
  { name: 'مسکو', countryName: 'روسیه' }, { name: 'سن پترزبورگ', countryName: 'روسیه' }, { name: 'کازان', countryName: 'روسیه' },
  { name: 'پکن', countryName: 'چین' }, { name: 'شانگهای', countryName: 'چین' }, { name: 'شنژن', countryName: 'چین' },
];

// Back to generic units for all countries
const UNITS_DATA = [
  { name: 'سرباز پیاده', cost: 50, attackPower: 10, defensePower: 15 },
  { name: 'تانک', cost: 250, attackPower: 50, defensePower: 80 },
  { name: 'جت جنگنده', cost: 600, attackPower: 120, defensePower: 70 },
  { name: 'موشک بالستیک', cost: 1500, attackPower: 400, defensePower: 20 },
];

async function seedDatabase() {
  try {
    for (const countryData of COUNTRIES_DATA) {
      await Country.findOrCreate({ where: { name: countryData.name }, defaults: countryData });
    }
    for (const cityData of CITIES_DATA) {
      const country = await Country.findOne({ where: { name: cityData.countryName } });
      if (country) {
        await City.findOrCreate({
          where: { name: cityData.name, CountryId: country.id },
          defaults: { name: cityData.name, CountryId: country.id }
        });
      }
    }
    // Simple unit creation without country association
    for (const unitData of UNITS_DATA) {
      await ArmyUnit.findOrCreate({ where: { name: unitData.name }, defaults: unitData });
    }
    console.log('Database seeding check complete.');
  } catch (error) {
    console.error('Error during database seeding:', error);
  }
}
module.exports = { seedDatabase };