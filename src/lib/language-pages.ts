import { REVIEWED_PAGE_LANGUAGES } from "./scheduler/config";

/**
 * The firm's summary page in Russian and in Ukrainian.
 *
 * STATUS: both are DRAFTS, written for review. A fluent reader at the firm has
 * not yet approved either. While a language is a draft its page is kept out
 * of the menus, out of the sitemap and closed to search engines, and it says
 * at the top that it is a draft.
 *
 * To publish a language: have an attorney who reads it approve the page as it
 * appears on the site, then add its code to REVIEWED_PAGE_LANGUAGES in
 * scheduler/config.ts. That one change links the page from the header and the
 * homepage, lists it in the sitemap, opens it to search engines and removes
 * the draft notice. Nothing else needs editing.
 *
 * What the pages say is kept to what the English site already says: the three
 * areas of work, four published fees read from the fee register, how the free
 * call works, and how to reach the office. Legal terms that have no settled
 * translation keep the English term beside them in brackets.
 */

export type PageLanguage = "ru" | "uk";

export interface LandingCopy {
  lang: PageLanguage;
  /** The language's own name, and its name in English for the draft notice. */
  name: string;
  english: string;
  meta: { title: string; description: string };
  draft: { title: string; body: string };
  eyebrow: readonly [string, string];
  /** Two lines; the second is set in gold italic. */
  headline: readonly [string, string];
  lede: string;
  book: string;
  feesButton: string;
  language: { title: string; body: string };
  services: { title: string; inEnglish: string; items: readonly { title: string; body: string; href: string }[] };
  fees: {
    title: string;
    intro: string;
    /** Ids in the fee register, with the name and one line in this language. */
    rows: readonly { id: string; name: string; line: string }[];
    /** What is added to a figure that carries a recording charge. */
    recording: string;
    all: string;
  };
  steps: { title: string; items: readonly { title: string; body: string }[] };
  deadline: string;
  contact: { title: string; broward: string; miamiDade: string; hours: string; directions: string };
  englishNote: string;
  disclaimer: string;
}

const ru: LandingCopy = {
  lang: "ru",
  name: "Русский",
  english: "Russian",
  meta: {
    title: "Завещания, трасты и недвижимость во Флориде",
    description:
      "Muroff, Milestone & Milestone: завещания, трасты и право недвижимости в Южной Флориде с 1980 года. Фиксированные цены и бесплатный 20-минутный звонок с адвокатом.",
  },
  draft: {
    title: "Черновик перевода",
    body: "Эту страницу ещё не проверил адвокат фирмы, и она не опубликована. На неё нет ссылок с сайта, и она закрыта от поисковых систем.",
  },
  eyebrow: ["Халландейл-Бич", "Южная Флорида · с 1980 года"],
  headline: ["Защитите семью.", "Спланируйте будущее дома."],
  lede: "Поговорите с адвокатом о завещании, трасте или документах на недвижимость во Флориде. Начните с бесплатного 20-минутного звонка.",
  book: "Выбрать время",
  feesButton: "Стоимость услуг",
  language: {
    title: "В фирме говорят по-английски, по-русски и по-украински.",
    body: "При записи выберите удобный язык разговора. Мы заранее подтвердим, кто сможет говорить с вами на этом языке.",
  },
  services: {
    title: "Чем занимается фирма",
    inEnglish: "страница на английском",
    items: [
      {
        title: "Завещания и планирование наследства",
        body: "Завещание, доверенность, представитель по медицинским вопросам (healthcare surrogate), прижизненное медицинское распоряжение (living will) и разрешение HIPAA.",
        href: "/wills/",
      },
      {
        title: "Трасты",
        body: "Что делает отзывный прижизненный траст (revocable living trust), чего он не делает и как в него передаётся имущество.",
        href: "/trusts/",
      },
      {
        title: "Недвижимость",
        body: "Договоры, закрытие сделок и документы о праве собственности (deeds) в округах Бровард и Майами-Дейд.",
        href: "/real-estate-law/",
      },
    ],
  },
  fees: {
    title: "Фиксированные цены",
    intro: "Фирма публикует фиксированные цены. Во время звонка адвокат подтвердит, какая из них подходит в вашем случае.",
    rows: [
      { id: "will-package", name: "Пакет «Завещание»", line: "Для одного человека" },
      { id: "estate-plan", name: "Полный план наследования", line: "Для одного человека" },
      { id: "trust-package", name: "Пакет «Траст»", line: "Для одного человека" },
      { id: "deed", name: "Документ о праве собственности (deed)", line: "Quitclaim, warranty или gift deed" },
    ],
    recording: "сбор за регистрацию",
    all: "Все цены",
  },
  steps: {
    title: "Как проходит первый звонок",
    items: [
      { title: "Выберите время", body: "Звонок бесплатный и длится 20 минут. Удобное время вы выбираете онлайн." },
      { title: "Адвокат позвонит вам", body: "По номеру, который вы указали. Держите под рукой свои главные вопросы." },
      { title: "Без обязательств", body: "Запись на звонок не создаёт отношений между адвокатом и клиентом." },
    ],
  },
  deadline: "Если срок близок, звоните в офис. Онлайн-запись не защищает срок.",
  contact: {
    title: "Связаться с офисом",
    broward: "Бровард",
    miamiDade: "Майами-Дейд",
    hours: "Понедельник — пятница, с 9:00 до 17:00 по восточному времени",
    directions: "Адрес и схема проезда",
  },
  englishNote: "Остальные страницы сайта и юридические документы составляются на английском языке.",
  disclaimer:
    "Реклама юридических услуг. Это общая информация, а не юридическая консультация. Обращение через сайт не создаёт отношений между адвокатом и клиентом.",
};

const uk: LandingCopy = {
  lang: "uk",
  name: "Українська",
  english: "Ukrainian",
  meta: {
    title: "Заповіти, трасти та нерухомість у Флориді",
    description:
      "Muroff, Milestone & Milestone: заповіти, трасти та право нерухомості в Південній Флориді з 1980 року. Фіксовані ціни та безкоштовний 20-хвилинний дзвінок з адвокатом.",
  },
  draft: {
    title: "Чернетка перекладу",
    body: "Цю сторінку ще не перевірив адвокат фірми, і її не опубліковано. На неї немає посилань із сайту, і вона закрита від пошукових систем.",
  },
  eyebrow: ["Галландейл-Біч", "Південна Флорида · з 1980 року"],
  headline: ["Захистіть родину.", "Сплануйте майбутнє дому."],
  lede: "Поговоріть з адвокатом про заповіт, траст або документи на нерухомість у Флориді. Почніть із безкоштовного 20-хвилинного дзвінка.",
  book: "Обрати час",
  feesButton: "Вартість послуг",
  language: {
    title: "У фірмі розмовляють англійською, російською та українською.",
    body: "Під час запису оберіть зручну мову розмови. Ми заздалегідь підтвердимо, хто зможе говорити з вами цією мовою.",
  },
  services: {
    title: "Чим займається фірма",
    inEnglish: "сторінка англійською",
    items: [
      {
        title: "Заповіти та планування спадщини",
        body: "Заповіт, довіреність, представник з медичних питань (healthcare surrogate), прижиттєве медичне розпорядження (living will) та дозвіл HIPAA.",
        href: "/wills/",
      },
      {
        title: "Трасти",
        body: "Що робить відкличний прижиттєвий траст (revocable living trust), чого він не робить і як до нього передається майно.",
        href: "/trusts/",
      },
      {
        title: "Нерухомість",
        body: "Договори, закриття угод і документи про право власності (deeds) в округах Бровард і Маямі-Дейд.",
        href: "/real-estate-law/",
      },
    ],
  },
  fees: {
    title: "Фіксовані ціни",
    intro: "Фірма публікує фіксовані ціни. Під час дзвінка адвокат підтвердить, яка з них підходить у вашому випадку.",
    rows: [
      { id: "will-package", name: "Пакет «Заповіт»", line: "Для однієї особи" },
      { id: "estate-plan", name: "Повний план спадкування", line: "Для однієї особи" },
      { id: "trust-package", name: "Пакет «Траст»", line: "Для однієї особи" },
      { id: "deed", name: "Документ про право власності (deed)", line: "Quitclaim, warranty або gift deed" },
    ],
    recording: "збір за реєстрацію",
    all: "Усі ціни",
  },
  steps: {
    title: "Як проходить перший дзвінок",
    items: [
      { title: "Оберіть час", body: "Дзвінок безкоштовний і триває 20 хвилин. Зручний час ви обираєте онлайн." },
      { title: "Адвокат зателефонує вам", body: "На номер, який ви вказали. Тримайте під рукою свої головні запитання." },
      { title: "Без зобов'язань", body: "Запис на дзвінок не створює відносин між адвокатом і клієнтом." },
    ],
  },
  deadline: "Якщо строк близько, телефонуйте до офісу. Онлайн-запис не захищає строк.",
  contact: {
    title: "Зв'язатися з офісом",
    broward: "Бровард",
    miamiDade: "Маямі-Дейд",
    hours: "Понеділок — п'ятниця, з 9:00 до 17:00 за східним часом",
    directions: "Адреса та схема проїзду",
  },
  englishNote: "Інші сторінки сайту та юридичні документи складаються англійською мовою.",
  disclaimer:
    "Реклама юридичних послуг. Це загальна інформація, а не юридична консультація. Звернення через сайт не створює відносин між адвокатом і клієнтом.",
};

export const LANDING: Record<PageLanguage, LandingCopy> = { ru, uk };
export const PAGE_LANGUAGES: readonly PageLanguage[] = ["ru", "uk"];

/** Whether the firm has approved a language's page. Until then it is a draft. */
export const isReviewed = (lang: string, reviewed: readonly string[] = REVIEWED_PAGE_LANGUAGES): boolean => reviewed.includes(lang);

/**
 * Where a language's name in the header leads: its own page once the firm has
 * approved the translation, and until then the booking page with that
 * language already chosen, as before.
 */
export function languageHref(lang: string, reviewed: readonly string[] = REVIEWED_PAGE_LANGUAGES): string {
  return (PAGE_LANGUAGES as readonly string[]).includes(lang) && isReviewed(lang, reviewed) ? `/${lang}/` : `/schedule/?lang=${lang}`;
}

/** The page's address. */
export const landingPath = (lang: PageLanguage): string => `/${lang}/`;
