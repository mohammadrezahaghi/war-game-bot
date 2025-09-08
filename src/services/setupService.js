// src/services/setupService.js
const { Country, City, ArmyUnit } = require('../models');

const COUNTRIES_DATA = [
  { name: 'ایران', flag: '🇮🇷' },
  { name: 'ایالات متحده', flag: '🇺🇸' },
  { name: 'روسیه', flag: '🇷🇺' },
  { name: 'چین', flag: '🇨🇳' },
  // کشورهای جدید
  { name: 'بریتانیا', flag: '🇬🇧' },
  { name: 'آلمان', flag: '🇩🇪' },
  { name: 'فرانسه', flag: '🇫🇷' },
  { name: 'ترکیه', flag: '🇹🇷' },
];

const CITIES_DATA = [
  // ایران
  { name: 'تهران', countryName: 'ایران', isCapital: true },
  { name: 'اصفهان', countryName: 'ایران' },
  { name: 'شیراز', countryName: 'ایران' },

  // ایالات متحده
  { name: 'واشنگتن', countryName: 'ایالات متحده', isCapital: true },
  { name: 'نیویورک', countryName: 'ایالات متحده' },
  { name: 'لس آنجلس', countryName: 'ایالات متحده' },

  // روسیه
  { name: 'مسکو', countryName: 'روسیه', isCapital: true },
  { name: 'سن پترزبورگ', countryName: 'روسیه' },
  { name: 'کازان', countryName: 'روسیه' },

  // چین
  { name: 'پکن', countryName: 'چین', isCapital: true },
  { name: 'شانگهای', countryName: 'چین' },
  { name: 'شنژن', countryName: 'چین' },

  // --- شهرهای جدید ---

  // بریتانیا
  { name: 'لندن', countryName: 'بریتانیا', isCapital: true },
  { name: 'منچستر', countryName: 'بریتانیا' },
  { name: 'بیرمنگام', countryName: 'بریتانیا' },

  // آلمان
  { name: 'برلین', countryName: 'آلمان', isCapital: true },
  { name: 'مونیخ', countryName: 'آلمان' },
  { name: 'هامبورگ', countryName: 'آلمان' },

  // فرانسه
  { name: 'پاریس', countryName: 'فرانسه', isCapital: true },
  { name: 'مارسی', countryName: 'فرانسه' },
  { name: 'لیون', countryName: 'فرانسه' },
    
  // ترکیه
  { name: 'آنکارا', countryName: 'ترکیه', isCapital: true },
  { name: 'استانبول', countryName: 'ترکیه' },
  { name: 'ازمیر', countryName: 'ترکیه' },
];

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
          defaults: {
            name: cityData.name,
            CountryId: country.id,
            isCapital: cityData.isCapital || false,
          }
        });
      }
    }
    for (const unitData of UNITS_DATA) {
      await ArmyUnit.findOrCreate({ where: { name: unitData.name }, defaults: unitData });
    }
    console.log('Database seeding check complete.');
  } catch (error) {
    console.error('Error during database seeding:', error);
  }
}

module.exports = { seedDatabase };