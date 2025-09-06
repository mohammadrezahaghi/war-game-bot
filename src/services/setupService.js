const { Country, City, ArmyUnit } = require('../models');

// داده‌های اولیه بازی
const COUNTRIES_DATA = [
  { name: 'ایالات متحده', flag: '🇺🇸' },
  { name: 'روسیه', flag: '🇷🇺' },
  { name: 'ایران', flag: '🇮🇷' },
  { name: 'چین', flag: '🇨🇳' },
];

const CITIES_DATA = [
  { name: 'نیویورک', countryName: 'ایالات متحده' },
  { name: 'واشنگتن', countryName: 'ایالات متحده' },
  { name: 'لس آنجلس', countryName: 'ایالات متحده' },
  { name: 'مسکو', countryName: 'روسیه' },
  { name: 'سن پترزبورگ', countryName: 'روسیه' },
  { name: 'کازان', countryName: 'روسیه' },
  { name: 'تهران', countryName: 'ایران' },
  { name: 'اصفهان', countryName: 'ایران' },
  { name: 'شیراز', countryName: 'ایران' },
  { name: 'پکن', countryName: 'چین' },
  { name: 'شانگهای', countryName: 'چین' },
  { name: 'شنژن', countryName: 'چین' },
];

const UNITS_DATA = [
    { name: 'سرباز پیاده', cost: 50, attackPower: 10, defensePower: 15 },
    { name: 'تانک', cost: 250, attackPower: 50, defensePower: 80 },
    { name: 'جت جنگنده', cost: 600, attackPower: 120, defensePower: 70 },
    { name: 'موشک بالستیک', cost: 1500, attackPower: 400, defensePower: 20 },
    // ناو بزودی
];

/**
 * This idempotent function seeds the database with initial game data.
 * It checks for existence before creating anything, making it safe to run on every startup.
 */
async function seedDatabase() {
  try {
    // Seed Countries safely
    for (const countryData of COUNTRIES_DATA) {
      await Country.findOrCreate({ where: { name: countryData.name }, defaults: countryData });
    }

    // Seed Cities safely
    for (const cityData of CITIES_DATA) {
      const country = await Country.findOne({ where: { name: cityData.countryName } });
      if (country) {
        await City.findOrCreate({
          where: { name: cityData.name, CountryId: country.id },
          defaults: { name: cityData.name, CountryId: country.id }
        });
      }
    }

    // Seed Army Units safely
    for (const unitData of UNITS_DATA) {
        await ArmyUnit.findOrCreate({ where: { name: unitData.name }, defaults: unitData });
    }

    console.log('Database seeding check complete.');
  } catch (error) {
    console.error('Error during database seeding:', error);
  }
}

module.exports = { seedDatabase };
