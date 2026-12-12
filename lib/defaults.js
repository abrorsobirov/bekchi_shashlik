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
  deliveryFee: 0,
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

// Rasmlar: Pexels va Unsplash bepul litsenziyali fotolari (admin paneldan o'z rasmingizga almashtirish mumkin)
const px = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800&h=700&fit=crop`;
const us = (id) => `https://images.unsplash.com/photo-${id}?w=800&h=700&fit=crop&q=80&auto=format`;

let n = 0;
const it = (cat, uz, ru, duz, dru, price, unit, image = '', extra = {}) => ({
  id: extra.id || `d${++n}`,
  cat,
  name: { uz, ru },
  desc: { uz: duz, ru: dru },
  price,
  unit,
  image,
  available: true,
  popular: false,
  ...extra,
});

export const DEFAULT_MENU = {
  categories: [
    { id: 'shashlik', name: { uz: 'Shashliklar', ru: 'Шашлыки' }, icon: '🍢' },
    { id: 'milliy', name: { uz: 'Milliy taomlar', ru: 'Национальные блюда' }, icon: '🍲' },
    { id: 'salat', name: { uz: 'Salatlar', ru: 'Салаты' }, icon: '🥗' },
    { id: 'non', name: { uz: 'Non', ru: 'Хлеб' }, icon: '🫓' },
    { id: 'ichimlik', name: { uz: 'Ichimliklar', ru: 'Напитки' }, icon: '🥤' },
  ],
  items: [
    // --- Shashliklar ---
    it('shashlik', "Qo'y go'shti shashlik", 'Шашлык из баранины', "Yumshoq qo'zichoq go'shti, ko'mirda pishirilgan", 'Нежная баранина, приготовленная на углях', 28000, 'skewer', px(9287802), { id: 'd1', popular: true }),
    it('shashlik', "Mol go'shti shashlik", 'Шашлык из говядины', "Tanlangan mol go'shti, maxsus marinadda", 'Отборная говядина в фирменном маринаде', 26000, 'skewer', px(37080266), { id: 'd2' }),
    it('shashlik', 'Qiyma kabob (lyulya)', 'Люля-кебаб', "Qo'y go'shti qiymasidan, ziravorlar bilan", 'Из рубленой баранины со специями', 22000, 'skewer', px(37080242), { id: 'd3', popular: true }),
    it('shashlik', 'Jigar shashlik dumba bilan', 'Печень с курдюком', "Yangi jigar va dumba bo'laklari", 'Свежая печень с кусочками курдюка', 20000, 'skewer', px(8813933), { id: 'd4' }),
    it('shashlik', "Qovurg'a shashlik", 'Рёбрышки', "Qo'zichoq qovurg'asi, tilla rang qobiq bilan", 'Бараньи рёбрышки с золотистой корочкой', 32000, 'skewer', us('1544025162-d76694265947'), { id: 'd5' }),
    it('shashlik', 'Tovuq shashlik', 'Куриный шашлык', "Marinadlangan tovuq son go'shti", 'Маринованное куриное бедро', 18000, 'skewer', px(7301037), { id: 'd6' }),
    it('shashlik', 'Qanotcha shashlik', 'Крылышки', 'Qarsildoq tovuq qanotchalari', 'Хрустящие куриные крылышки', 18000, 'skewer', us('1727280376746-b89107a5b0df'), { id: 'd7' }),
    it('shashlik', 'Sabzavotli shashlik', 'Овощной шашлык', 'Pomidor, qalampir, piyoz va baqlajon', 'Помидоры, перец, лук и баклажаны', 12000, 'skewer', px(20258774), { id: 'd8' }),
    it('shashlik', "Kuskovoy mol go'shti", 'Шашлык из говяжьей вырезки', "Katta bo'laklarda, sershira mol go'shti", 'Сочная говядина крупными кусками', 30000, 'skewer', px(37080236), { id: 'd17' }),
    it('shashlik', 'Tovuq va sabzavot shashlik', 'Шашлык из курицы с овощами', "Tovuq go'shti, bolgar qalampiri va piyoz", 'Курица с болгарским перцем и луком', 20000, 'skewer', us('1705359573325-f2006d5e459f'), { id: 'd18' }),
    it('shashlik', "Qo'ziqorinli shashlik", 'Шашлык из грибов', "Ko'mirda pishgan qo'ziqorin va sabzavotlar", 'Грибы и овощи на углях', 15000, 'skewer', us('1788843304249-b6fb1ac09191'), { id: 'd19' }),
    it('shashlik', 'Kartoshkali shashlik', 'Картофель на шампуре', "Dumba bilan pishgan kartoshka va pomidor", 'Картофель с курдюком и помидорами', 12000, 'skewer', px(12608722), { id: 'd20' }),
    it('shashlik', 'Assorti shashlik (4 kishilik)', 'Ассорти шашлыков (на 4 персоны)', "Lahm, qiyma, tovuq va qovurg'a — kartoshka fri va sabzavotlar bilan", 'Баранина, люля, курица и рёбрышки — с картофелем фри и овощами', 150000, 'portion', px(1651166), { id: 'd21', popular: true }),
    // --- Milliy taomlar ---
    it('milliy', "To'y oshi", 'Свадебный плов', "Devzira guruch, qo'y go'shti, no'xat va mayiz", 'Рис девзира, баранина, нут и изюм', 45000, 'portion', us('1785571903557-dce44dcf3eab'), { id: 'd9', popular: true }),
    it('milliy', 'Osh (choyxona oshi)', 'Плов (чайханский)', "Qozonda damlangan osh, go'sht va sariq sabzi bilan", 'Плов из казана с мясом и жёлтой морковью', 38000, 'portion', us('1793648127020-cd123f31f757'), { id: 'd22' }),
    it('milliy', 'Qozon kabob', 'Казан-кебаб', "Qozonda qovurilgan go'sht va kartoshka", 'Мясо с картофелем, обжаренные в казане', 75000, 'portion', px(34822475), { id: 'd10' }),
    it('milliy', 'Dimlama', 'Димлама', "Go'sht, kartoshka, karam va sabzavotlar o'z bug'ida", 'Мясо, картофель, капуста и овощи, томлённые в собственном соку', 45000, 'portion', px(5531292), { id: 'd23' }),
    it('milliy', "Lag'mon", 'Лагман', "Qo'lda cho'zilgan xamir, go'shtli sabzavot sousi", 'Тянутая лапша с мясным овощным соусом', 38000, 'portion', px(1907229), { id: 'd11' }),
    it('milliy', 'Manti', 'Манты', "Bug'da pishgan, qo'y go'shti va piyozli (5 dona)", 'На пару, с бараниной и луком (5 шт)', 40000, 'portion', px(17243554), { id: 'd12' }),
    it('milliy', "Sho'rva", 'Шурпа', "Go'sht va sabzavotli quyuq sho'rva", 'Наваристый суп с мясом и овощами', 38000, 'portion', px(9394514), { id: 'd13' }),
    it('milliy', 'Mastava', 'Мастава', "Guruchli, go'shtli va sabzavotli sho'rva, qatiq bilan", 'Рисовый суп с мясом и овощами, с катыком', 32000, 'portion', px(34636461), { id: 'd24' }),
    it('milliy', 'Chuchvara', 'Чучвара', "Mayda go'shtli chuchvara, qatiq bilan", 'Мелкие пельмени с катыком', 32000, 'portion', px(5305432), { id: 'd15' }),
    it('milliy', 'Norin', 'Нарын', "Ot go'shti va yupqa kesilgan xamir", 'Конина с тонко нарезанным тестом', 35000, 'portion', '', { id: 'd14' }),
    it('milliy', 'Tandir somsa', 'Тандырная самса', "Tandirda pishgan, qo'y go'shtli", 'Из тандыра, с бараниной', 12000, 'piece', px(16260568), { id: 'd16' }),
    // --- Salatlar ---
    it('salat', 'Achchiq-chuchuk', 'Аччик-чучук', "Pomidor, piyoz va achchiq qalampir — oshning eng yaxshi hamrohi", 'Помидоры, лук и острый перец — лучший спутник плова', 15000, 'portion', px(32754776), { id: 'd25' }),
    it('salat', 'Bahor salati', 'Весенний салат', "Yangi bodring, pomidor, bolgar qalampiri va ko'katlar", 'Свежие огурцы, помидоры, перец и зелень', 18000, 'portion', px(17303318), { id: 'd26' }),
    it('salat', 'Grek salati', 'Греческий салат', 'Feta pishlog\'i, zaytun, pomidor va bodring', 'Сыр фета, оливки, помидоры и огурцы', 28000, 'portion', px(724669), { id: 'd27' }),
    it('salat', 'Sezar salati', 'Салат «Цезарь»', "Tovuq go'shti, parmezan va qarsildoq suxariklar", 'Курица, пармезан и хрустящие сухарики', 32000, 'portion', px(19938473), { id: 'd28' }),
    it('salat', 'Tovuqli salat', 'Салат с курицей', "Grilda pishgan tovuq va yangi ko'katlar", 'Курица гриль и свежая зелень', 30000, 'portion', px(842545), { id: 'd29' }),
    // --- Non ---
    it('non', 'Tandir non', 'Тандырная лепёшка', "Kunjutli, tandirda yangi pishgan", 'С кунжутом, свежая из тандыра', 5000, 'piece', px(20045238), { id: 'd30', popular: true }),
    it('non', 'Patir non', 'Патыр', "Qatlamli, sariyog'li patir non", 'Слоёная лепёшка на сливочном масле', 12000, 'piece', px(4589176), { id: 'd31' }),
    it('non', 'Obi non', 'Оби нон', 'Issiq va yumshoq oddiy non', 'Горячая мягкая лепёшка', 4000, 'piece', px(40186966), { id: 'd32' }),
    // --- Ichimliklar ---
    it('ichimlik', 'Coca-Cola 1 L', 'Coca-Cola 1 л', 'Muzdek', 'Охлаждённая', 12000, 'piece', px(35020136), { id: 'd33' }),
    it('ichimlik', 'Coca-Cola 0,5 L', 'Coca-Cola 0,5 л', 'Muzdek', 'Охлаждённая', 7000, 'piece', px(9107277), { id: 'd34' }),
    it('ichimlik', 'Fanta 1 L', 'Fanta 1 л', 'Apelsinli, muzdek', 'Апельсиновая, охлаждённая', 12000, 'piece', px(35285836), { id: 'd35' }),
    it('ichimlik', 'Sprite 1 L', 'Sprite 1 л', 'Limonli, muzdek', 'Лимонная, охлаждённая', 12000, 'piece', px(4161715), { id: 'd36' }),
    it('ichimlik', 'Pepsi 0,33 L', 'Pepsi 0,33 л', 'Bankada, muzdek', 'В банке, охлаждённая', 8000, 'piece', px(17461398), { id: 'd37' }),
    it('ichimlik', 'Gazsiz suv 1 L', 'Вода без газа 1 л', 'Toza ichimlik suvi', 'Чистая питьевая вода', 5000, 'piece', px(1540235), { id: 'd38' }),
    it('ichimlik', 'Gazli mineral suv 0,5 L', 'Минеральная вода с газом 0,5 л', 'Muzdek', 'Охлаждённая', 6000, 'piece', px(113734), { id: 'd39' }),
    it('ichimlik', "Ko'k choy (choynak)", 'Зелёный чай (чайник)', 'Issiq, choynakda', 'Горячий, в чайнике', 5000, 'piece', px(8330245), { id: 'd40' }),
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
