// Boshlang'ich menyu va sozlamalar. Admin panel orqali hammasini o'zgartirish mumkin.

export const DEFAULT_SETTINGS = {
  name: 'Bekchi Shashlik',
  tagline: { uz: "Olovda pishgan shashliklar va milliy taomlar", ru: 'Шашлыки на углях и национальные блюда' },
  phone: '+998 90 000 00 00',
  address: { uz: "Manzil admin paneldan kiritiladi", ru: 'Адрес указывается в админ-панели' },
  mapUrl: '',
  openTime: '10:00',
  closeTime: '23:00',
  acceptOrders: true,
  deliveryEnabled: true,
  pickupEnabled: true,
  deliveryFee: 10000,
  freeDeliveryFrom: 0,
  minOrder: 30000,
  deliveryTime: { uz: '40–60 daqiqa', ru: '40–60 минут' },
  cashEnabled: true,
  cardEnabled: true,
  cardNumber: '8600 0000 0000 0000',
  cardHolder: 'ISM FAMILIYA',
  cardNote: { uz: "Click, Payme, Uzum yoki bank ilovasi orqali o'tkazing va chekni botga yuboring", ru: 'Переведите через Click, Payme, Uzum или банковское приложение и отправьте чек в бот' },
  appUrl: '',
};

const img = '';
let n = 0;
const it = (cat, uz, ru, duz, dru, price, unit, extra = {}) => ({
  id: `d${++n}`,
  cat,
  name: { uz, ru },
  desc: { uz: duz, ru: dru },
  price,
  unit,
  image: img,
  available: true,
  popular: false,
  ...extra,
});

export const DEFAULT_MENU = {
  categories: [
    { id: 'shashlik', name: { uz: 'Shashliklar', ru: 'Шашлыки' }, icon: '🍢' },
    { id: 'milliy', name: { uz: 'Milliy taomlar', ru: 'Национальные блюда' }, icon: '🍲' },
  ],
  items: [
    it('shashlik', "Qo'y go'shti shashlik", 'Шашлык из баранины', "Yumshoq qo'zichoq go'shti, ko'mirda pishirilgan", 'Нежная баранина, приготовленная на углях', 28000, 'skewer', { popular: true }),
    it('shashlik', "Mol go'shti shashlik", 'Шашлык из говядины', "Tanlangan mol go'shti, maxsus marinadda", 'Отборная говядина в фирменном маринаде', 26000, 'skewer'),
    it('shashlik', 'Qiyma kabob (lyulya)', 'Люля-кебаб', "Qo'y go'shti qiymasidan, ziravorlar bilan", 'Из рубленой баранины со специями', 22000, 'skewer', { popular: true }),
    it('shashlik', "Jigar shashlik dumba bilan", 'Печень с курдюком', "Yangi jigar va dumba bo'laklari", 'Свежая печень с кусочками курдюка', 20000, 'skewer'),
    it('shashlik', "Qovurg'a shashlik", 'Рёбрышки', "Qo'zichoq qovurg'asi, tilla rang qobiq bilan", 'Бараньи рёбрышки с золотистой корочкой', 32000, 'skewer'),
    it('shashlik', 'Tovuq shashlik', 'Куриный шашлык', "Marinadlangan tovuq son go'shti", 'Маринованное куриное бедро', 18000, 'skewer'),
    it('shashlik', 'Qanotcha shashlik', 'Крылышки', "Qarsildoq tovuq qanotchalari", 'Хрустящие куриные крылышки', 18000, 'skewer'),
    it('shashlik', 'Sabzavotli shashlik', 'Овощной шашлык', "Pomidor, qalampir, piyoz va baqlajon", 'Помидоры, перец, лук и баклажаны', 12000, 'skewer'),
    it('milliy', "To'y oshi", 'Свадебный плов', "Devzira guruch, qo'y go'shti, no'xat va mayiz", 'Рис девзира, баранина, нут и изюм', 45000, 'portion', { popular: true }),
    it('milliy', 'Qozon kabob', 'Казан-кебаб', "Qozonda qovurilgan go'sht va kartoshka", 'Мясо с картофелем, обжаренные в казане', 75000, 'portion'),
    it('milliy', "Lag'mon", 'Лагман', "Qo'lda cho'zilgan xamir, go'shtli sabzavot sousi", 'Тянутая лапша с мясным овощным соусом', 38000, 'portion'),
    it('milliy', 'Manti', 'Манты', "Bug'da pishgan, qo'y go'shti va piyozli (5 dona)", 'На пару, с бараниной и луком (5 шт)', 40000, 'portion'),
    it('milliy', "Sho'rva", 'Шурпа', "Go'sht va sabzavotli quyuq sho'rva", 'Наваристый суп с мясом и овощами', 38000, 'portion'),
    it('milliy', 'Norin', 'Нарын', "Ot go'shti va yupqa kesilgan xamir", 'Конина с тонко нарезанным тестом', 35000, 'portion'),
    it('milliy', 'Chuchvara', 'Чучвара', "Mayda go'shtli chuchvara, qatiq bilan", 'Мелкие пельмени с катыком', 32000, 'portion'),
    it('milliy', 'Tandir somsa', 'Тандырная самса', "Tandirda pishgan, qo'y go'shtli", 'Из тандыра, с бараниной', 12000, 'piece'),
  ],
};

export const UNITS = {
  skewer: { uz: 'six', ru: 'шампур' },
  portion: { uz: 'porsiya', ru: 'порция' },
  piece: { uz: 'dona', ru: 'шт' },
  kg: { uz: 'kg', ru: 'кг' },
  l: { uz: 'litr', ru: 'л' },
};

export const STATUSES = {
  new: { uz: 'Yangi', ru: 'Новый', emoji: '🆕' },
  accepted: { uz: 'Qabul qilindi', ru: 'Принят', emoji: '✅' },
  cooking: { uz: 'Tayyorlanmoqda', ru: 'Готовится', emoji: '🔥' },
  delivering: { uz: "Yo'lda", ru: 'В пути', emoji: '🚗' },
  ready: { uz: 'Tayyor, olib keting', ru: 'Готов к выдаче', emoji: '🛍' },
  done: { uz: 'Yakunlandi', ru: 'Завершён', emoji: '🎉' },
  cancelled: { uz: 'Bekor qilindi', ru: 'Отменён', emoji: '❌' },
};
