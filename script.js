(() => {
"use strict";

const $ = (id) => document.getElementById(id);
const zodiac = [
  {key:"aries", name:"Овен", symbol:"♈", element:"Огонь"},
  {key:"taurus", name:"Телец", symbol:"♉", element:"Земля"},
  {key:"gemini", name:"Близнецы", symbol:"♊", element:"Воздух"},
  {key:"cancer", name:"Рак", symbol:"♋", element:"Вода"},
  {key:"leo", name:"Лев", symbol:"♌", element:"Огонь"},
  {key:"virgo", name:"Дева", symbol:"♍", element:"Земля"},
  {key:"libra", name:"Весы", symbol:"♎", element:"Воздух"},
  {key:"scorpio", name:"Скорпион", symbol:"♏", element:"Вода"},
  {key:"sagittarius", name:"Стрелец", symbol:"♐", element:"Огонь"},
  {key:"capricorn", name:"Козерог", symbol:"♑", element:"Земля"},
  {key:"aquarius", name:"Водолей", symbol:"♒", element:"Воздух"},
  {key:"pisces", name:"Рыбы", symbol:"♓", element:"Вода"}
];
const signsByKey = Object.fromEntries(zodiac.map((s) => [s.key, s]));
const signIndex = (key) => zodiac.findIndex((s) => s.key === key);
const labels = {day:"ПРОГНОЗ НА ДЕНЬ", week:"ПРОГНОЗ НА НЕДЕЛЮ", month:"ПРОГНОЗ НА МЕСЯЦ", year:"ПРОГНОЗ НА ГОД"};
const symbols = {Sun:"☉",Moon:"☾",Mercury:"☿",Venus:"♀",Mars:"♂",Jupiter:"♃",Saturn:"♄",Uranus:"♅",Neptune:"♆",Pluto:"♇"};
const planetNames = {Sun:"Солнце",Moon:"Луна",Mercury:"Меркурий",Venus:"Венера",Mars:"Марс",Jupiter:"Юпитер",Saturn:"Сатурн",Uranus:"Уран",Neptune:"Нептун",Pluto:"Плутон"};

const phaseNames = ["новолуние","растущий серп","первая четверть","растущая Луна","полнолуние","убывающая Луна","последняя четверть","убывающий серп"];

const aspectData = [
  {angle:0,name:"соединение",orb:5},
  {angle:60,name:"секстиль",orb:4},
  {angle:90,name:"квадрат",orb:5},
  {angle:120,name:"трин",orb:5},
  {angle:180,name:"оппозиция",orb:5}
];
const bodyOrbit = ["Moon","Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune","Pluto"];
const focusByPeriod = {
  day:["Moon","Mercury","Venus","Mars"],
  week:["Mercury","Venus","Mars","Jupiter"],
  month:["Venus","Mars","Jupiter","Saturn","Mercury"],
  year:["Jupiter","Saturn","Uranus","Neptune","Pluto"]
};
const colors = ["Аметист","Сапфир","Лунный серебристый","Индиго","Лавандовый","Бирюзовый","Звёздный белый","Ночной синий","Розовый кварц","Изумрудный"];

let profile = null;
let active = "day";

const variations = {day:0,week:0,month:0,year:0};

function hash(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function pick(array, seed, salt) { return array[(seed + (salt || 0)) % array.length]; }
function normAngle(a) { return ((a % 360) + 360) % 360; }
function signedAngle(a) { return ((a + 540) % 360) - 180; }
function getSunSign(longitude) { return zodiac[Math.floor(normAngle(longitude) / 30)]; }
function signIndexForLongitude(longitude) { return Math.floor(normAngle(longitude) / 30); }

function periodDate(period) {
  const d = new Date();
  d.setHours(12,0,0,0);
  if (period === "week") d.setDate(d.getDate() + 3);
  if (period === "month") d.setDate(d.getDate() + 15);
  if (period === "year") d.setDate(d.getDate() + 183);
  return d;
}
function periodStamp(period, date) {
  if (period === "day") return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
  if (period === "month") return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
  if (period === "year") return String(date.getFullYear());
  const utc = new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));
  utc.setUTCDate(utc.getUTCDate()+4-(utc.getUTCDay()||7));
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(),0,1));
  const week = Math.ceil((((utc-yearStart)/86400000)+1)/7);
  return utc.getUTCFullYear()+"-W"+String(week).padStart(2,"0");
}
function formatDate(date) { return date.toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}); }

function zodiacFromDate(value) {
  if (!value) return "";
  const d = new Date(value + "T12:00:00Z"), m = d.getUTCMonth()+1, day = d.getUTCDate();
  if ((m===3&&day>=21)||(m===4&&day<=19)) return "aries";
  if ((m===4&&day>=20)||(m===5&&day<=20)) return "taurus";
  if ((m===5&&day>=21)||(m===6&&day<=20)) return "gemini";
  if ((m===6&&day>=21)||(m===7&&day<=22)) return "cancer";
  if ((m===7&&day>=23)||(m===8&&day<=22)) return "leo";
  if ((m===8&&day>=23)||(m===9&&day<=22)) return "virgo";
  if ((m===9&&day>=23)||(m===10&&day<=22)) return "libra";
  if ((m===10&&day>=23)||(m===11&&day<=21)) return "scorpio";
  if ((m===11&&day>=22)||(m===12&&day<=21)) return "sagittarius";
  if ((m===12&&day>=22)||(m===1&&day<=19)) return "capricorn";
  if ((m===1&&day>=20)||(m===2&&day<=18)) return "aquarius";
  return "pisces";
}
function displayBirthDate(value) { return new Date(value+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}); }
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("visible");
  setTimeout(() => el.classList.remove("visible"), 3000);
}

function saveProfile() {
  try { localStorage.setItem("cosmicOracleProfile",JSON.stringify(profile)); } catch (error) { /* private browsing may block storage */ }
}

function longitudeOf(body, date) {
  const A = window.Astronomy;
  if (!A) return null;
  if (body === "Sun") {
    const p = A.SunPosition(date);
    return normAngle(p.elon);
  }
  if (body === "Moon") {
    const p = A.EclipticGeoMoon(date);
    return normAngle(p.lon);
  }
  const vector = A.GeoVector(A.Body[body], date, true);
  return normAngle(A.Ecliptic(vector).elon);
}
function getSky(date) {
  const sky = {};
  try {
    if (!window.Astronomy) throw new Error("Astronomy Engine not loaded");
    const nowDate = new Date(date.getTime());
    for (const body of ["Sun",...bodyOrbit]) {
      const longitude = longitudeOf(body,nowDate);
      const sign = getSunSign(longitude);
      sky[body] = {longitude,sign:sign.key,signName:sign.name,signIndex:signIndexForLongitude(longitude),element:sign.element};
    }
    sky.Moon.phase = normAngle(window.Astronomy.MoonPhase(nowDate));
    sky.Moon.phaseIndex = Math.floor((sky.Moon.phase+22.5)/45)%8;
    sky.Moon.phaseName = phaseNames[sky.Moon.phaseIndex];
    for (const body of ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune","Pluto"]) {
      const days = ["Jupiter","Saturn","Uranus","Neptune","Pluto"].includes(body) ? 5 : 2;
      const later = new Date(nowDate.getTime()+days*86400000);
      const delta = signedAngle(longitudeOf(body,later)-sky[body].longitude);
      sky[body].retrograde = delta < -0.025;
    }
    sky.calculated = true;
    return sky;
  } catch (error) {
    return fallbackSky(date);
  }
}
function fallbackSky(date) {
  const dayNumber = Math.floor(date.getTime()/86400000);
  const fallback = {};
  const speeds = {Sun:0.9856,Moon:13.176,Mercury:4.1,Venus:1.6,Mars:0.52,Jupiter:0.083,Saturn:0.034,Uranus:0.012,Neptune:0.006,Pluto:0.004};
  const epochs = {Sun:280.46,Moon:218.3,Mercury:252.3,Venus:181.9,Mars:355.4,Jupiter:34.4,Saturn:50.1,Uranus:314.1,Neptune:304.3,Pluto:238.9};
  for (const body of ["Sun",...bodyOrbit]) {
    const longitude = normAngle(epochs[body]+speeds[body]*(dayNumber-10957));
    const sign = getSunSign(longitude);
    fallback[body] = {longitude,sign:sign.key,signName:sign.name,signIndex:signIndexForLongitude(longitude),element:sign.element,retrograde:false};
  }
  fallback.Moon.phase = normAngle((dayNumber*12.19075)%360);
  fallback.Moon.phaseIndex = Math.floor((fallback.Moon.phase+22.5)/45)%8;
  fallback.Moon.phaseName = phaseNames[fallback.Moon.phaseIndex];
  fallback.calculated = false;
  return fallback;
}
function natalSunLongitude() {
  const birth = new Date(profile.birthDate+"T12:00:00Z");
  let longitude = null;
  try { longitude = longitudeOf("Sun",birth); } catch (error) { longitude = null; }
  const expected = signIndex(profile.zodiac);
  if (longitude === null || signIndexForLongitude(longitude) !== expected) longitude = expected*30+15;
  return longitude;
}
function aspectsToNatalSun(sky) {
  const natal = natalSunLongitude();
  const found = [];
  for (const body of bodyOrbit) {
    const difference = Math.abs(signedAngle(sky[body].longitude-natal));
    let nearest = null;
    for (const aspect of aspectData) {
      const orb = Math.abs(difference-aspect.angle);
      const allowed = aspect.angle === 60 ? 4 : (body === "Moon" ? 3.5 : aspect.orb);
      if (orb <= allowed && (!nearest || orb < nearest.orb)) nearest = {...aspect,orb};
    }
    if (nearest) found.push({body,...nearest});
  }
  return found.sort((a,b) => a.orb-b.orb);
}
function solarHouse(natalSignKey, transitSignIndex) {
  return ((transitSignIndex-signIndex(natalSignKey)+12)%12)+1;
}

// В каждой подборке темы идут по порядку двенадцати солнечных домов.
const readings = {
  day: [
    ["Слово за тобой", "Сегодня у тебя могут спросить, как лучше поступить.", "Предложи свой вариант и объясни на примере, чем он удобен."],
    ["Полезная находка", "Сегодня дома может найтись то, что ты уже собираешься купить.", "Перед походом в магазин загляни в дальний ящик."],
    ["Ответ в переписке", "Сегодня старое сообщение может подсказать, почему застопорилось дело.", "Перечитай, о чём вы договорились в самом начале."],
    ["Вечер дома", "К вечеру домашние планы могут поменяться из-за неожиданного звонка.", "Оставь в расписании свободный час для близких."],
    ["Спонтанное приглашение", "Сегодня тебе могут предложить сходить куда-то без долгих сборов.", "Если хочется пойти, сразу договорись о времени встречи."],
    ["Дело на десять минут", "Сегодня может выясниться, что для завершения дела не хватает одной мелочи.", "Уточни, какой шаг остался, и начни с него."],
    ["Удачный обмен", "Сегодня знакомый может предложить помощь с трудной задачей.", "Объясни, с чем именно нужна помощь и что можешь сделать в ответ."],
    ["Общий счёт", "Сегодня может всплыть забытая общая трата.", "Загляни в историю платежей и уточни у остальных, кто за что уже заплатил."],
    ["Новый маршрут", "По дороге сегодня тебе может попасться любопытное место.", "Отметь его на карте, чтобы вернуться, когда будет время."],
    ["Заметный результат", "Твоей работой сегодня может заинтересоваться человек из другой команды.", "Подготовь один пример, который легко показать с телефона."],
    ["Весточка от друзей", "Сегодня в общем чате может появиться идея для встречи.", "Предложи два удобных дня, пока все ещё обсуждают планы."],
    ["Время без спешки", "Сегодня отмена одной встречи может освободить часть дня.", "Оставь хотя бы полчаса на прогулку без звонков и переписки."]
  ],
  week: [
    ["Проба новой роли", "На этой неделе тебе могут предложить вести встречу или занятие.", "Заранее придумай первый вопрос к участникам."],
    ["Цена твоего времени", "На неделе может подвернуться небольшая подработка.", "Спроси про сроки и объём работы, прежде чем называть цену."],
    ["Короткая встреча", "На этой неделе случайный разговор может дать ответ на давний вопрос.", "Запиши имя собеседника и сразу попроси нужную ссылку."],
    ["Домашние перемены", "На неделе может появиться повод что-то переставить дома.", "Начни с места, где тебе чаще всего не хватает света или простора."],
    ["Забытое увлечение", "Ближе к выходным может снова потянуть к старому хобби.", "Достань всё нужное заранее и выдели час на любимое занятие."],
    ["Свободное утро", "На этой неделе ты можешь заметить, куда каждое утро уходит время.", "Попробуй три дня подряд готовить всё нужное с вечера."],
    ["Разговор о планах", "На этой неделе у вас могут разойтись планы на выходные.", "Спроси, что особенно важно для каждого, и выберите по одному занятию."],
    ["Помощь близкому", "На неделе близкий человек может доверить тебе непростую историю.", "Спроси, нужен ли совет или хочется просто выговориться."],
    ["Открытый урок", "На этой неделе тебе может попасться приглашение на интересное занятие.", "Посмотри программу и выбери одну вещь, которой хочешь научиться."],
    ["Новая задача", "До конца недели тебе могут предложить больше ответственности.", "Уточни, какие текущие дела можно будет передать другим."],
    ["Старые знакомые", "На этой неделе кто-то из прежней компании может позвать тебя в общее дело.", "Предложи для начала одну совместную встречу."],
    ["Последняя мелочь", "На неделе может появиться шанс закончить дело, которое давно тянется.", "Узнай, достаточно ли одного письма, чтобы закрыть вопрос."]
  ],
  month: [
    ["Первый показ", "В ближайший месяц у тебя может появиться своя аудитория.", "Покажи небольшую часть работы и спроси, что людям хочется увидеть ещё."],
    ["Лишняя подписка", "В ближайший месяц ты можешь заметить, что два сервиса берут плату за одно и то же.", "Сравни, чем ты пользуешься в каждом из них."],
    ["Полезное знакомство", "В ближайший месяц ты можешь встретить человека со схожими интересами совсем рядом.", "Загляни на встречу или лекцию в своём районе."],
    ["Место для себя", "В ближайшие недели тебе может захотеться своего тихого уголка дома.", "Примерь новое место для чтения или работы на пару вечеров."],
    ["Идея для двоих", "В ближайший месяц общее увлечение может сблизить тебя с новым знакомым.", "Предложи вместе сходить на выставку или мастер-класс."],
    ["Удобное расписание", "В течение месяца у тебя могут сдвинуться привычные часы работы.", "Проверь, в какое время тебе легче даются сложные задачи."],
    ["Дело на двоих", "В ближайший месяц знакомство может перерасти в сотрудничество.", "Начните с небольшого заказа и заранее поделите обязанности."],
    ["Большая покупка", "В ближайшие недели дома могут заговорить о крупной покупке.", "Обсудите, сколько каждый готов потратить и к какой дате."],
    ["Повод для поездки", "В ближайший месяц может появиться повод съездить в город, который давно хочется увидеть.", "Узнай, сколько времени займёт дорога в обе стороны."],
    ["Важный разговор", "В этом месяце у тебя может появиться шанс обсудить условия работы.", "Подбери два примера того, как твой вклад помог команде."],
    ["Своя компания", "За ближайший месяц из разовой встречи может вырасти добрая традиция.", "Предложи друзьям выбрать постоянный день для встреч."],
    ["Разгрузка календаря", "В ближайший месяц ты можешь заметить, что одно занятие перестало радовать.", "Возьми паузу на неделю и посмотри, чего тебе будет не хватать."]
  ],
  year: [
    ["Собственное дело", "В течение года у тебя может появиться проект, где все решения за тобой.", "Выбери небольшую цель, которую можно проверить за месяц."],
    ["Доход от увлечения", "В ближайший год любимое занятие может принести первые заказы.", "Посчитай, сколько времени и материалов уходит на одну работу."],
    ["Тебя услышат", "В течение года тебя могут пригласить поделиться своим опытом.", "Сохраняй примеры вопросов, с которыми к тебе обращаются чаще всего."],
    ["Семейная история", "В ближайший год случайная находка может открыть новую главу в истории семьи.", "Попроси родных подписать старые фотографии вместе с тобой."],
    ["Из хобби в проект", "За год несколько твоих творческих работ могут сложиться в целую серию.", "Собери их в одном альбоме и отмечай даты."],
    ["Другое расписание", "В этом году может появиться возможность изменить свой рабочий график.", "Отметь, какие часы тебе особенно хочется освободить."],
    ["Общие планы", "В течение года у вас с близким человеком может появиться большая общая цель.", "Обсудите, какой первый шаг каждый готов взять на себя."],
    ["Семейный бюджет", "В ближайший год вы можете по-новому разделить общие расходы.", "Составьте вместе список регулярных платежей и договоритесь, кто за них отвечает."],
    ["Новая специальность", "В течение года короткий курс может пробудить интерес к новой профессии.", "Поговори с тем, кто уже занимается этим каждый день."],
    ["Поворот в карьере", "В ближайший год тебе могут предложить перейти в другую команду.", "Расспроси будущих коллег, как проходит их обычный рабочий день."],
    ["Люди рядом", "В течение года знакомые по общему делу могут стать близкими друзьями.", "Предложи встретиться за пределами привычного круга дел."],
    ["Конец долгой главы", "В этом году может завершиться проект, которому ты отдаёшь много сил.", "Запланируй время на отдых до начала следующего дела."]
  ]
};

const tips = {
  love: [
    "Если скучаешь по человеку, скажи об этом прямо.",
    "Расскажи, в каких мелочах ты особенно замечаешь заботу.",
    "Спроси, какой момент дня запомнился больше всего.",
    "Устрой дома вечер с любимой музыкой и без телефонов.",
    "Предложи свидание в месте, где вы оба ещё не бывали.",
    "Возьми на себя одно дело, которое утомляет близкого человека.",
    "Дай другому человеку выбрать, как провести следующий вечер.",
    "Спроси разрешения, прежде чем поднимать личную тему.",
    "Выберите вместе незнакомое блюдо и попробуйте его приготовить.",
    "Поделись с близким человеком планом, который тебя вдохновляет.",
    "Напомни о смешном случае, который вы помните до сих пор.",
    "Если нужна пауза, скажи, когда сможешь вернуться к разговору."
  ],
  work: [
    "Назови одну задачу, за которую хочешь отвечать лично.",
    "Учти время на подготовку и правки при оценке работы.",
    "После встречи запиши, кто что делает и к какому сроку.",
    "Убери со стола всё, что мешает тебе сосредоточиться.",
    "Покажи черновик человеку, для которого делаешь работу.",
    "Сохрани шаблон письма, которое часто приходится писать заново.",
    "Сверь с коллегой, каким вы оба видите готовый результат.",
    "Уточни, от кого зависит следующий шаг по общему делу.",
    "Попробуй один новый приём на небольшой знакомой задаче.",
    "Сохрани отзыв о своей работе для следующего собеседования.",
    "Спроси у коллеги, как в его команде решают похожую задачу.",
    "Перенеси завершённые проекты в архив, чтобы быстрее находить нужное."
  ],
  money: [
    "Перед покупкой вспомни, для чего именно тебе нужна эта вещь.",
    "Проверь, за какие услуги у тебя до сих пор списывают деньги.",
    "Сравни итоговые цены с учётом доставки и сборов.",
    "Загляни в счета за дом и отметь, что изменилось за месяц.",
    "Заранее реши, сколько тебе комфортно потратить на развлечения.",
    "Поставь напоминание о ближайшем регулярном платеже.",
    "Договорись о доле каждого до бронирования общей поездки.",
    "Запиши, какие расходы вы делите, а какие оплачиваете отдельно.",
    "Уточни, что входит в стоимость курса помимо самих занятий.",
    "Проверь, сколько уже удалось отложить на большую цель.",
    "Узнай полную стоимость предложения, которое советуют друзья.",
    "Отложи необязательную покупку до утра и ещё раз сравни варианты."
  ],
  balance: [
    "Выдели четверть часа на занятие, которое выбираешь только ты.",
    "Оставь небольшой перерыв между двумя самыми трудными делами.",
    "Выпиши на бумагу вопросы, которые крутятся в голове.",
    "Выбери дома место, где можно спокойно посидеть в тишине.",
    "Попробуй порисовать под любимую музыку ради удовольствия.",
    "Поставь в календарь перерыв на обед, пока там есть место.",
    "Попроси о конкретной помощи с одной задачей.",
    "Откажись от лишней просьбы, если на неё уже нет сил.",
    "Смени привычный маршрут прогулки хотя бы на одну улицу.",
    "В конце дня вспомни, что у тебя особенно хорошо получилось.",
    "Позвони тому, с кем тебе легко даже после долгого перерыва.",
    "Отключи лишние уведомления на час перед сном."
  ]
};

const dates = ["birthDate","compatBirthA","compatBirthB"];
function today() { return periodStamp("day",new Date()); }
function validBirth(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "0001-01-01" && date <= today() &&
    periodStamp("day",new Date(date+"T12:00:00"))===date;
}
function updateSign() {
  const birth = $("birthDate").value;
  $("autoSign").textContent = validBirth(birth) ? signsByKey[zodiacFromDate(birth)].name : "";
}
function render(period) {
  if (!profile) return;
  active = period;
  const date = periodDate(period);
  const seed = hash([profile.name.toLowerCase(),profile.birthDate,period,periodStamp("day",new Date())].join("|"));
  const variation = variations[period];
  const sky = getSky(date);
  const aspects = aspectsToNatalSun(sky);
  const focus = aspects.find(a=>focusByPeriod[period].includes(a.body))?.body || pick(focusByPeriod[period],seed);
  const house = body => solarHouse(profile.zodiac, sky[body].signIndex)-1;
  // Keep the first reading tied to the sky. Each alternate visits another theme.
  const index = (house(focus) + variation*5)%12;
  const [title, prediction, action] = readings[period][index];
  $("forecastPeriodLabel").textContent = labels[period];
  $("forecastTitle").textContent = title;
  $("forecastText").textContent = prediction+" "+action;
  $("energyValue").textContent = pick(["Спокойная","Переменчивая","Мягкая","Высокая"],seed);
  $("luckyNumber").textContent = String(seed%99+1);
  $("luckyColor").textContent = pick(colors,seed>>>3);
  const workBody = ({month:"Jupiter",year:"Saturn"})[period]||"Mercury";
  const domains = [
    ["loveValue","Venus","love"],["workValue",workBody,"work"],
    ["moneyValue","Jupiter","money"],["wellbeingValue","Moon","balance"]
  ];
  for (const [id,body,field] of domains) {
    $(id).textContent = tips[field][(house(body) + variation*5 + (hash(period+"|"+field+"|"+seed)%12))%12];
  }
  $("transitSummary").textContent = (sky.calculated?"Астрономический расчёт выполнен локально. ":"Положение планет указано приблизительно. ") +
    "Дата расчёта — "+formatDate(date)+". Фаза Луны — "+sky.Moon.phaseName+"." +
    (aspects.length?" Ближайший аспект к Солнцу в день рождения — "+aspects[0].name+" ("+planetNames[aspects[0].body]+").":"");
  const chipBodies = ["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn"];
  $("planetChips").replaceChildren(...chipBodies.map((body) => {
    const item = sky[body];
    const chip = document.createElement("span");
    chip.className = "planet-chip";
    chip.textContent = symbols[body]+" "+planetNames[body]+" · "+item.signName+(item.retrograde?" ℞":"");
    return chip;
  }));
  document.querySelectorAll(".forecast-tab").forEach((button) => {
    const isActive = button.dataset.period === period;
    button.classList.toggle("active",isActive);
    button.setAttribute("aria-pressed",String(isActive));
  });
}

function submit(event) {
  event.preventDefault();
  const name = $("userName").value.trim();
  const birthDate = $("birthDate").value;
  if (!name) return toast("Введи своё имя.");
  if (!validBirth(birthDate)) return toast("Проверь дату рождения.");
  const old = profile;
  profile = {name,birthDate,zodiac:zodiacFromDate(birthDate)};
  if (old && $("compatNameA").value===old.name && $("compatBirthA").value===old.birthDate) {
    $("compatNameA").value=name;
    $("compatBirthA").value=birthDate;
    resetCompatibilityResult();
  }
  saveProfile();
  const sign = signsByKey[profile.zodiac];
  $("resultName").textContent = name;
  $("resultBirthInfo").textContent = sign.name+" · "+displayBirthDate(birthDate);
  for (const key of Object.keys(variations)) variations[key]=0;
  render("day");
  $("entryScreen").hidden=true;
  $("resultScreen").hidden=false;
  $("resultScreen").scrollIntoView?.({block:"nearest"});
}
function edit() {
  $("entryScreen").hidden=false;
  $("resultScreen").hidden=true;
  $("userName").focus();
}

const nameTranslit = {
  "а":"a","б":"b","в":"v","г":"g","д":"d","е":"e","ё":"e","ж":"zh","з":"z","и":"i","й":"y",
  "к":"k","л":"l","м":"m","н":"n","о":"o","п":"p","р":"r","с":"s","т":"t","у":"u","ф":"f",
  "х":"h","ц":"ts","ч":"ch","ш":"sh","щ":"shch","ъ":"","ы":"y","ь":"","э":"e","ю":"yu","я":"ya"
};
const nameNumberMeaning = {
  1:"инициатива",2:"тактичность",3:"юмор",4:"надёжность",5:"любознательность",
  6:"забота",7:"наблюдательность",8:"решительность",9:"отзывчивость"
};

const modalities = {
  aries:"кардинальный",cancer:"кардинальный",libra:"кардинальный",capricorn:"кардинальный",
  taurus:"фиксированный",leo:"фиксированный",scorpio:"фиксированный",aquarius:"фиксированный",
  gemini:"мутабельный",virgo:"мутабельный",sagittarius:"мутабельный",pisces:"мутабельный"
};
function clamp(value,min,max) { return Math.max(min,Math.min(max,value)); }
function nameNumber(name) {
  let total = 0;
  let count = 0;
  for (const char of String(name || "").toLocaleLowerCase("ru-RU")) {
    let latin = nameTranslit[char];
    if (latin === undefined && /^[a-z]$/i.test(char)) latin = char;
    if (!latin) continue;
    for (const letter of latin) {
      if (!/^[a-z]$/i.test(letter)) continue;
      total += ((letter.toLowerCase().charCodeAt(0)-97)%9)+1;
      count++;
    }
  }
  if (!count) return 1;
  while (total > 9) total = String(total).split("").reduce((sum,digit)=>sum+Number(digit),0);
  return total;
}
function nameCompatibilityScore(numberA,numberB) {
  const gap = Math.abs(numberA-numberB);
  const circleGap = Math.min(gap,9-gap);
  return clamp(88-circleGap*5+(numberA===numberB?2:0),50,90);
}
function zodiacCompatibilityScore(signA,signB) {
  const gap = Math.abs(signIndex(signA.key)-signIndex(signB.key));
  const distance = Math.min(gap,12-gap);
  const traditionalScores = {0:76,1:67,2:80,3:59,4:88,5:70,6:74};
  let score = traditionalScores[distance] || 67;
  if (signA.element === signB.element) score = Math.max(score,84);
  const complementary = (signA.element==="Огонь"&&signB.element==="Воздух") ||
    (signA.element==="Воздух"&&signB.element==="Огонь") ||
    (signA.element==="Земля"&&signB.element==="Вода") ||
    (signA.element==="Вода"&&signB.element==="Земля");
  if (complementary) score = Math.max(score,81);
  if (modalities[signA.key] === modalities[signB.key] && distance !== 0 && distance !== 4) score -= 3;
  return clamp(score,55,90);
}
function elementsPair(elementA,elementB,one,two) {
  return (elementA===one&&elementB===two)||(elementA===two&&elementB===one);
}
function elementalStyle(elementA,elementB) {
  if (elementA===elementB) return "same";
  if (elementsPair(elementA,elementB,"Огонь","Воздух") || elementsPair(elementA,elementB,"Земля","Вода")) return "complementary";
  if (elementsPair(elementA,elementB,"Огонь","Вода") || elementsPair(elementA,elementB,"Земля","Воздух")) return "friction";
  return "mixed";
}
function domainBaseScores(elementA,elementB) {
  const style = elementalStyle(elementA,elementB);
  const sameFire = elementA===elementB&&elementA==="Огонь";
  const sameEarth = elementA===elementB&&elementA==="Земля";
  const sameAir = elementA===elementB&&elementA==="Воздух";
  const sameWater = elementA===elementB&&elementA==="Вода";
  const earthWater = elementsPair(elementA,elementB,"Земля","Вода");
  const fireAir = elementsPair(elementA,elementB,"Огонь","Воздух");
  const earthAir = elementsPair(elementA,elementB,"Земля","Воздух");
  const fireWater = elementsPair(elementA,elementB,"Огонь","Вода");
  const fireEarth = elementsPair(elementA,elementB,"Огонь","Земля");
  const airWater = elementsPair(elementA,elementB,"Воздух","Вода");
  return {
    love: sameEarth||sameWater?82:sameFire?77:sameAir?75:fireAir?86:earthWater?83:fireWater?65:earthAir?67:fireEarth?72:airWater?69:74,
    family: sameEarth?88:earthWater?88:sameWater?82:sameFire?72:sameAir?70:fireAir?73:fireWater?67:earthAir?68:fireEarth?77:airWater?70:style==="same"?78:75,
    work: sameEarth?83:sameAir?81:sameFire?77:sameWater?72:fireAir?86:earthWater?73:earthAir?80:fireEarth?78:fireWater?70:airWater?74:75,
    home: sameEarth?89:earthWater?87:sameWater?81:sameFire?70:sameAir?66:fireAir?68:earthAir?67:fireWater?65:fireEarth?78:airWater?72:75
  };
}

function renderCompatibility(event) {
  if (event) event.preventDefault();
  const nameA = $("compatNameA").value.trim();
  const nameB = $("compatNameB").value.trim();
  const birthA = $("compatBirthA").value;
  const birthB = $("compatBirthB").value;
  if (!nameA || !nameB) { toast("Укажи оба имени."); return; }
  if (!validBirth(birthA)||!validBirth(birthB)) return toast("Проверь обе даты рождения.");

  const signA = signsByKey[zodiacFromDate(birthA)];
  const signB = signsByKey[zodiacFromDate(birthB)];
  const numberA = nameNumber(nameA);
  const numberB = nameNumber(nameB);
  const nameScore = nameCompatibilityScore(numberA,numberB);
  const zodiacScore = zodiacCompatibilityScore(signA,signB);
  let overall = Math.round(zodiacScore*.58+nameScore*.42);
  const bases = domainBaseScores(signA.element,signB.element);
  let love = clamp(Math.round(bases.love*.62+zodiacScore*.23+nameScore*.15),52,95);
  let family = clamp(Math.round(bases.family*.62+zodiacScore*.25+nameScore*.13),52,95);
  let work = clamp(Math.round(bases.work*.62+zodiacScore*.25+nameScore*.13),52,95);
  let home = clamp(Math.round(bases.home*.62+zodiacScore*.25+nameScore*.13),52,95);
  const style = elementalStyle(signA.element,signB.element);


  const participant = (name,sign,field) => {
    const gender = {female:"женщина",male:"мужчина"}[$(field).value];
    return name+(gender?" ("+gender+")":"")+" · "+sign.name;
  };
  $("compatSignPair").textContent = participant(nameA,signA,"compatGenderA")+" + "+participant(nameB,signB,"compatGenderB");
  $("compatOverallScore").textContent = overall+"/100";
  $("compatTitle").textContent = overall>=83?"У вас много общего":overall>=72?"Вы дополняете друг друга":"У каждого свой темп";
  $("compatOverview").textContent = {
    same:"Вы часто хотите одного и того же. По очереди выбирайте, как провести выходные.",
    complementary:"Пока один придумывает, другой помогает воплотить идею. Иногда полезно меняться ролями.",
    friction:"Один готов действовать сразу, другому нужно время. Договоритесь, когда вернётесь к разговору.",
    mixed:"Разные привычки могут удивлять вас обоих. Расскажите друг другу, какой день каждый считает идеальным."
  }[style];
  const describe = (key,score,high,mid,low) => {
    $("compat"+key+"Score").textContent=score+"/100";
    $("compat"+key+"Text").textContent=score>=81?high:score>=72?mid:low;
  };
  describe("Love",love,"Вам легко проявлять нежность. Устройте вечер только для двоих.",
    "Чаще говорите, какие знаки внимания вам приятны.","Вы по-разному выражаете чувства. Спросите, как партнёр замечает заботу.");
  describe("Family",family,"Вам близки похожие семейные традиции. Придумайте одну свою.",
    "Общие планы сближают. Выберите вместе место для отпуска.","Заранее решите, сколько времени вы хотите проводить с родными.");
  describe("Work",work,"Общие идеи легко превращаются в дело. Попробуйте небольшой проект.",
    "Определите, кто начнёт дело, а кто проверит результат.","Чтобы меньше спорить, каждому стоит отвечать за свою часть работы.");
  describe("Home",home,"Ваши привычки хорошо сочетаются. Делите дела по интересам.",
    "Выберите удобный для обоих день для домашних дел.","У вас могут различаться представления о порядке. Уточните, что важно каждому.");
  $("compatNamesScore").textContent = nameScore+"/100";
  $("compatNamesText").textContent = nameA+" — "+numberA+" ("+nameNumberMeaning[numberA]+"). "+nameB+" — "+numberB+" ("+nameNumberMeaning[numberB]+").";
  $("compatZodiacScore").textContent = zodiacScore+"/100";
  $("compatZodiacText").textContent = signA.name+" — "+signA.element.toLowerCase()+". "+signB.name+" — "+signB.element.toLowerCase()+".";
  $("compatibilityResult").hidden = false;
  $("compatibilityResult").focus({preventScroll:true});
  $("compatibilityResult").scrollIntoView?.({block:"start"});
}
function resetCompatibilityResult() { $("compatibilityResult").hidden=true; }

const sections = [
  ["openForecast","forecast","forecast"],["openCompatibility","compatibilitySection","couple"],
  ["openPalm","palm","palm"],["openTarot","tarot","tarot"]
];
const mounted = new Set();
function switchSection(route) {
  if (!sections.some(item=>item[2]===route)) route="forecast";
  for (const [tab,panel,id] of sections) {
    const on = id===route;
    $(tab).setAttribute("aria-selected",String(on));
    $(tab).tabIndex=on?0:-1;
    $(panel).hidden=!on;
  }
  if (route==="couple") {
    if (!$("compatNameA").value) $("compatNameA").value=$("userName").value.trim();
    if (!$("compatBirthA").value) $("compatBirthA").value=$("birthDate").value;
  }
  if ((route==="tarot"||route==="palm")&&!mounted.has(route)) {
    const container=$(route+"App");
    const mount=route==="tarot"?window.mountTarot:window.mountPalm;
    if (!mount) {container.textContent="Не удалось загрузить раздел. Обнови страницу.";return;}
    mount(container);
    mounted.add(route);
  }
}
function setupYear() {
  const form=$("profileForm");
  if (!form.insertAdjacentHTML) return;
  const css=document.createElement("style");
  css.textContent=`
    .annual{border:1px solid #dcb87a99;border-radius:16px;background:linear-gradient(112deg,#53385755,#96683522);color:#ffe0a6;font-weight:600;min-height:48px;width:100%;margin:12px auto;padding:10px;font-size:16px}
    .annual:hover,.annual:focus-visible{background:#564165}
    #yearBox{box-sizing:border-box;width:min(94vw,480px);padding:16px 18px 22px;margin:auto;color:#f8f2ff;border-radius:24px;overflow:auto;overscroll-behavior:contain}
    #yearBox h2{font:normal 25px/1.2 Georgia,serif;overflow-wrap:anywhere;padding:4px 38px 14px 0}
    #yearCanvas{display:block;width:100%;height:auto;border-radius:15px}
    #yearBox p{margin:11px 0;font-size:15px;line-height:1.45}
    #yearBox b{color:#f6d69d}
    #yearBox small{display:block;color:#cebfdf;text-align:center;margin:10px auto;font-size:13px}
    #yearBox .primary-button{margin:12px auto 4px;text-decoration:none}
    #yearBox .tools{display:flex;justify-content:space-evenly;flex-wrap:wrap;gap:6px}
    #yearBox .tools>*{font-size:14px;color:#dfcafa;text-decoration:underline;padding:10px 4px}
    #yearBox textarea{width:100%;font-size:16px}
  `;
  document.head.append(css);
  form.querySelector(".primary-button").insertAdjacentHTML("afterend",'<button type="submit" class="annual" id="yearStart">✦ Мой прогноз на 2027 год</button>');
  $("resultScreen").querySelector(".periods").insertAdjacentHTML("beforebegin",'<button type="button" class="annual" id="yearAgain">✦ Мой прогноз на 2027 год</button>');
  document.body.insertAdjacentHTML("beforeend",`<dialog id="yearBox" aria-labelledby="yearHeader">
    <form method="dialog"><button aria-label="Закрыть прогноз">×</button></form>
    <h2 id="yearHeader"></h2>
    <canvas id="yearCanvas" width="1080" height="1200" role="img"></canvas>
    <small>Друзья увидят карточку и ссылку. Имя и дата рождения останутся у тебя.</small>
    <a class="primary-button" id="yearShare" href="index.html?share=2027">Поделиться с друзьями</a>
    <div class="tools"><button id="yearCopy" type="button">Скопировать текст</button><a id="yearSave" download="Cosmic-Oracle-2027.png">Скачать карточку</a></div>
    <textarea id="yearFallback" aria-label="Прогноз для копирования" hidden readonly rows="5"></textarea>
    <small role="status" id="yearStatus"></small>
    <p><b>Любовь · </b><span id="yLove"></span></p>
    <p><b>Работа · </b><span id="yWork"></span></p>
    <p><b>Деньги · </b><span id="yMoney"></span></p>
    <small>Прогноз для развлечения. Выбор за тобой.</small>
  </dialog>`);
  const box=$("yearBox"), canvas=$("yearCanvas"),native=location.hostname==="appassets.androidplatform.net";
  const link="https://maplediz.github.io/cosmic-oracle/#2027";
  const themes=[
    ["Первый шаг","Идея, которую ты долго откладываешь, найдёт первых сторонников."],
    ["Свой ритм","Когда в расписании появится свободный вечер, найдётся и дело по душе."],
    ["Новые лица","Случайный разговор может стать началом крепкой дружбы."],
    ["Тёплый дом","В твоём доме появится традиция, ради которой захочется собираться чаще."],
    ["Время сиять","Покажи то, что умеешь. Кто-то давно ищет именно такой талант."],
    ["Ясный план","Одна небольшая привычка освободит время для большой мечты."],
    ["Вместе легче","Общее увлечение сблизит тебя с человеком, которого ты давно знаешь."],
    ["Новый сюжет","У старого увлечения появится неожиданное продолжение."],
    ["За горизонтом","Короткая поездка подарит идею, которую захочется привезти домой."],
    ["Признание","То, чему ты терпеливо учишься, наконец пригодится в важном деле."],
    ["Смелый поворот","Необычное приглашение поможет открыть в себе новую способность."],
    ["Свой голос","Стоит рассказать о своей мечте, и найдётся тот, кто захочет помочь."]
  ];
  const love=["Зимой предложи прогулку вдвоём. В дороге легче сказать то, что давно на сердце.","Весной друзья могут познакомить тебя с интересным человеком. Соглашайся на встречи в небольшой компании.","Летом вернись в любимое место с близким человеком. У вас появится общее воспоминание.","Осенью долгий разговор прояснит, чего вы оба ждёте от отношений.","Весной попробуй новое хобби в компании. Симпатия может начаться с общего дела.","В декабре порадуй близкого человека письмом от руки. Его могут сохранить на годы."];
  const work=["В феврале покажи черновик своей идеи. Ранний отзыв поможет избежать переделок.","В апреле напомни о себе давнему знакомому. У него может найтись интересный проект.","Летом попробуй взять задачу, которую раньше поручали другим. Попроси коллегу подсказать первый шаг.","В сентябре появится повод обсудить новую роль. Собери примеры своих лучших работ.","В мае освой один полезный инструмент. Уже к лету он может сэкономить тебе несколько часов в неделю.","В ноябре поделись опытом с новичком. Его вопросы помогут по-новому увидеть привычное дело."];
  const money=["В январе проверь подписки. Из небольших ежемесячных трат может набраться сумма на подарок.","Перед летними поездками выдели отдельную сумму на спонтанные покупки.","Осенью может вернуться старый заказчик. Сразу договорись об объёме работы и оплате.","Весной сравни цены на давнюю мечту. Так легче понять, какая скидка реальная.","Крупную покупку лучше обсудить заранее. У близких может найтись более простой вариант.","В конце лета пересмотри регулярные расходы. Одну услугу, возможно, уже пора отключить."];
  let text="";
  function draw(sign,title,phrase,seed) {
    const c=canvas.getContext("2d"), g=c.createLinearGradient(0,0,350,1200);
    g.addColorStop(0,"#0b112e");g.addColorStop(.64,"#382661");g.addColorStop(1,"#141330");
    c.fillStyle=g;c.fillRect(0,0,1080,1200);
    const glow=c.createRadialGradient(540,372,20,540,372,510);
    glow.addColorStop(0,"#ad83ed99");glow.addColorStop(1,"#61449800");
    c.fillStyle=glow;c.fillRect(0,0,1080,1000);
    const gold="#ffdfa1";
    function star(x,y,r){c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2?r*.23:r;c.lineTo(x+Math.sin(a)*d,y+Math.cos(a)*d)}c.closePath();c.fill()}
    for(let i=0;i<235;i++){const n=hash(seed+"-"+i);c.fillStyle=i%3?"#fff7e6a1":"#fad691";star(45+n%990,48+(n>>>12)%560,i%19?2+n%4:9+n%10)}
    c.strokeStyle="#dfbd8577"; c.lineWidth=2;c.strokeRect(29,29,1022,1142);
    c.beginPath();c.arc(540,412,258,Math.PI,2*Math.PI);c.stroke();
    c.fillStyle=gold;star(540,154,26);star(279,412,16);star(801,412,16);
    c.textAlign="center";
    function line(s,y,size,color=gold,font="Georgia,serif"){c.fillStyle=color;c.font=size+"px "+font;c.fillText(s,540,y,918)}
    line("C O S M I C    O R A C L E",104,32,gold,"sans-serif");
    line("2027",405,187,"#fff3cf");line(sign.toUpperCase(),505,43,gold,"sans-serif");
    line(title,671,85,"#fff8ed");
    c.font="48px sans-serif";const lines=[];let s="";
    for(const word of phrase.split(" ")){if(c.measureText(s+" "+word).width>870){lines.push(s);s=""}s+=(s?" ":"")+word}
    lines.push(s);lines.forEach((v,i)=>line(v,811+(i-(lines.length-1)/2)*62,48,"#faf5ff","sans-serif"));
    c.fillStyle=gold;star(540,981,23);
    line("Узнай свой прогноз",1069,38);line("maplediz.github.io/cosmic-oracle",1125,32,"#e1d4fa","sans-serif");
    canvas.setAttribute("aria-label",sign+". 2027. "+title+". "+phrase);
  }
  function show() {
    if(!profile)return;
    const sign=signsByKey[profile.zodiac],key="2027|"+profile.name.toLowerCase()+"|"+profile.birthDate;
    const choose=(a,k)=>a[hash(k+key+"|"+k)%a.length];
    const [title,phrase]=themes[(zodiac.indexOf(sign)+hash(key+"theme")%4*3)%12];
    $("yearHeader").textContent=profile.name+", твой 2027 год";
    $("yLove").textContent=choose(love,"heart");
    $("yWork").textContent=choose(work,"project");
    $("yMoney").textContent=choose(money,"wallet");
    draw(sign.name,title,phrase,hash(key));
    text=sign.name+" · 2027 ✦ "+title+"\n"+phrase+"\n\nУзнай свой прогноз в Cosmic Oracle\n"+link;
    $("yearFallback").hidden=true;$("yearStatus").textContent="";
    if(native)$("yearSave")?.remove();else $("yearSave").href=canvas.toDataURL();
    box.showModal();box.scrollTop=0;
  }
  async function copy(){
    try{await navigator.clipboard.writeText(text);$("yearStatus").textContent="Прогноз и ссылка скопированы."}
    catch{const a=$("yearFallback");a.value=text;a.hidden=false;a.focus();a.select();$("yearStatus").textContent="Скопируй выделенный текст."}
  }
  $("yearCopy").onclick=copy;
  if(!native) $("yearShare").onclick=async e=>{
    e.preventDefault();
    if(!navigator.share)return copy();
    try{
      const payload={text};
      const file=new File([await (await fetch($("yearSave").href)).blob()],"Cosmic-Oracle-2027.png",{type:"image/png"});
      if(navigator.canShare?.({files:[file]}))payload.files=[file];
      await navigator.share(payload);
    }catch(err){if(err.name!=="AbortError")copy()}
  };
  $("yearAgain").onclick=show;
  form.addEventListener("submit",e=>{if(e.submitter===$("yearStart")&& !$("resultScreen").hidden)show()});
  box.addEventListener("close",()=>{$("yearFallback").value="";text="";});
  if(location.hash==="#2027"){
    form.querySelector("h2").textContent="Твой 2027 год";

    const regular=form.querySelector(".primary-button");
    regular.before($("yearStart"));regular.textContent="Обычный прогноз";
  }
}
function init() {
  const followHash = () => switchSection(location.hash.slice(1));
  sections.forEach(([id,,route],index)=>{
    $(id).addEventListener("click",()=>{
      if (location.hash!=="#"+route) history.pushState(null,"","#"+route);
      switchSection(route);
    });
    $(id).addEventListener("keydown",event=>{
      const next = {ArrowLeft:(index+3)%4,ArrowRight:(index+1)%4,Home:0,End:3}[event.key];
      if (next===undefined) return;
      event.preventDefault();
      const button=$(sections[next][0]);
      button.focus();
      button.click();
    });
  });
  window.addEventListener("hashchange",followHash);
  for (const id of dates) $(id).max=today();
  $("birthDate").addEventListener("input",updateSign);
  $("birthDate").addEventListener("change",updateSign);
  $("profileForm").addEventListener("submit",submit);
  document.querySelectorAll(".forecast-tab").forEach(button=>button.addEventListener("click",()=>render(button.dataset.period)));
  $("editProfile").addEventListener("click",edit);
  $("newForecast").addEventListener("click",()=>{
    variations[active]=(variations[active]+1)%12;
    render(active);
    $("resultScreen").scrollIntoView?.({block:"nearest"});
  });
  $("compatibilityForm").addEventListener("submit",renderCompatibility);
  $("compatibilityForm").addEventListener("input",resetCompatibilityResult);
  $("compareAnother").addEventListener("click",()=>{
    resetCompatibilityResult();
    $("compatNameB").value=$("compatBirthB").value="";
    $("compatGenderB").value="unspecified";
    $("compatNameB").focus();
  });
  $("info").addEventListener("click",()=>{
    $("forget").hidden=!profile;
    $("about").showModal();
  });
  $("forget").addEventListener("click",()=>{
    try { localStorage.removeItem("cosmicOracleProfile"); }
    catch { $("about").close(); toast("Браузер не разрешил удалить профиль."); return; }
    profile=null;
    $("profileForm").reset();
    $("compatibilityForm").reset();
    resetCompatibilityResult();
    updateSign();
    $("about").close();
    edit();
    toast("Профиль удалён.");
  });
  try {
    const saved = JSON.parse(localStorage.getItem("cosmicOracleProfile")||"null");
    if (typeof saved?.name==="string"&&saved.name.trim()&&validBirth(saved.birthDate)) {
      profile={name:saved.name.slice(0,40),birthDate:saved.birthDate,zodiac:zodiacFromDate(saved.birthDate)};
      $("userName").value=profile.name;
      $("birthDate").value=profile.birthDate;
      updateSign();
    }
  } catch { /* Optional local profile. */ }
  setupYear();
  followHash();
  if (matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)").matches) {
    window.addEventListener("pointermove",e=>{
      $("cosmicArt").style.transform="translate("+((e.clientX/innerWidth-.5)*12)+"px,"+((e.clientY/innerHeight-.5)*10)+"px)";
    },{passive:true});
  }
}
document.addEventListener("DOMContentLoaded",init);
})();
