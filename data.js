const PAINTINGS_META = {
  // Зал I
  "p-06": { author: "Новоскольцев", title: "Последние минуты митрополита Филиппа", year: "1889" },
  "p-29": { author: "Вениг", title: "Иван Грозный и его мамка", year: "1875" },
  "p-36": { author: "Шварц", title: "Василий Шибанов перед Иваном Грозным", year: "1864" },
  "p-48": { author: "Маковский", title: "Смерть Ивана Грозного", year: "1888" },
  "p-01": { author: "Репин", title: "Иван Грозный и сын его Иван", year: "1885" },
  "p-02": { author: "Шварц", title: "Иван Грозный у тела убитого сына", year: "1861" },
  "p-04": { author: "Шустов", title: "Иван Грозный у тела убитого им сына", year: "1860" },
  "p-43": { author: "Неврев", title: "Василиса Мелентьевна", year: "1880" },

  // Зал II
  "p-14": { author: "Неврев", title: "Смерть князя Гвоздева", year: "1880" },
  "p-35": { author: "Маковский", title: "Князь Репнин на пиру", year: "1880" },
  "p-20": { author: "Геллер", title: "Иоанн Грозный и юродивый Никола Салос", year: "1890" },
  "p-21": { author: "Мясоедов", title: "Иван Грозный в келье старца Николы", year: "1880" },
  "p-23": { author: "Пелевин", title: "Иоанн Грозный в келье Николы", year: "1880" },
  "p-18": { author: "Плешанов", title: "Иоанн Грозный и иерей Сильвестр", year: "1880" },
  "p-19": { author: "Лебедев", title: "Иоанн IV открывает Земский собор", year: "1880" },
  "p-46": { author: "Маймон", title: "Митрополит посвящает в схиму", year: "1880" },

  // Зал III
  "p-11": { author: "Лебедев", title: "Иван Грозный", year: "1880" },
  "p-12": { author: "Васнецов", title: "Царь Иван Васильевич Грозный", year: "1897" },
  "p-22": { author: "Рябушкин", title: "Иоанн Грозный с приближёнными", year: "1880" },
  "p-49": { author: "Расс", title: "Копия с картины Маковского", year: "1880" },
  "p-03": { author: "Вениг", title: "Последние минуты царевича", year: "1880" },
  "p-08": { author: "Турлыгин", title: "Царь и опричники", year: "1880" },
  "p-10": { author: "Седов", title: "Опричник", year: "1880" },
  "p-13": { author: "Неврев", title: "Опричники", year: "1880" },
  "p-15": { author: "Маковский", title: "Пир Ивана Грозного", year: "1880" },

  // Зал IV
  "p-28": { author: "Шварц", title: "Иван Грозный в монастыре", year: "1880" },
  "p-30": { author: "Вениг", title: "Царь в келье", year: "1880" },
  "p-31": { author: "Лебедев", title: "Молитва царя", year: "1880" },
  "p-32": { author: "Седов", title: "Послушание", year: "1880" },
  "p-33": { author: "Неврев", title: "Царь и схимник", year: "1880" },
  "p-34": { author: "Маковский", title: "Раскаяние Ивана Грозного", year: "1880" },
  "p-37": { author: "Шварц", title: "Встреча в монастыре", year: "1880" },
  "p-38": { author: "Шустов", title: "Постриг", year: "1880" },
  "p-39": { author: "Репин", title: "Смерть царя", year: "1880" },

  // Зал V
  "p-44": { author: "Художник", title: "Иван Грозный", year: "1900" },
  "p-45": { author: "Художник", title: "Боярская дума", year: "1900" },
  "p-47": { author: "Художник", title: "Народная сцена", year: "1900" },
  "p-26": { author: "Мясоедов", title: "Юродивый", year: "1900" }
};

const ARCHIVE_DOCS = [
  { file: "public/docs/Libreto.html", label: "Борис Годунов — либретто" },
  { file: "public/docs/BorisGodunov.pdf", label: "Борис Годунов — текст (Пушкин)" },
  { file: "public/docs/Libretto.pdf", label: "Купец Калашников — либретто" },
  { file: "public/docs/chaikovski.pdf", label: "Опричник — либретто" }
];

const ACHIEVEMENTS = [
  { id: "hall-1-done", title: "Первый шаг", desc: "Пройти первый зал", icon: "🚪" },
  { id: "no-hints", title: "Без подсказок", desc: "Пройти зал без единой подсказки", icon: "🧠" },
  { id: "speedrun", title: "Скоростной", desc: "Пройти зал быстрее 3 минут", icon: "⚡" },
  { id: "art-critic", title: "Искусствовед", desc: "Открыть 10 картин в просмотре", icon: "🖼️" },
  { id: "wordle-win", title: "Эрудит", desc: "Угадать слово дня", icon: "📝" },
  { id: "perfect", title: "Безошибочный зал", desc: "Пройти зал без штрафов", icon: "🎯" },
  { id: "rich", title: "Меценат", desc: "Накопить 1000 баллов", icon: "💎" },
  { id: "all-done", title: "Хранитель архива", desc: "Пройти все залы", icon: "👑" }
];

const GAME_DATA = {
  halls: [
    {
      id: "hall-1", title: "Зал I. Знакомство", preview: "public/images/paintings/p-06.jpg",
      paintings: ["p-06", "p-29", "p-36", "p-48", "p-01", "p-02", "p-04", "p-43"],
      tasks: [
        { id: "memo-1", title: "Memo: Разминка", type: "memo", points: 50, hints: ["Найдите пары картин.", "Начните с левого верхнего угла.", "Запомните, где лежат парные карты."] },
        { id: "match-1", title: "Сопоставить картины", type: "match", points: 100, hints: ["Выбирайте картину, затем текст.", "Обратите внимание на лица."] },
        { id: "find-1", title: "Найди деталь", type: "find-detail", points: 150, hintText: "Найдите посох в руке царя", coords: {x: 75, y: 60}, radius: 10, image: "p-48", hints: ["Смотрите на руки.", "Посох справа."] }
      ]
    },
    {
      id: "hall-2", title: "Зал II. Царь и семья", preview: "public/images/paintings/p-14.jpg",
      paintings: ["p-14", "p-35", "p-20", "p-21", "p-23", "p-18", "p-19", "p-46"],
      tasks: [
        { id: "read-1", title: "Чтение: Либретто", type: "read-quiz", docPath: "public/docs/Libreto.html", question: "Впишите имя главного героя:", answer: "борис", points: 100, hints: ["Имя в начале текста.", "Борис."] },
        { id: "author-1", title: "Кто автор?", type: "author-quiz", points: 150, image: "p-01", options: ["Репин", "Васнецов", "Маковский", "Шварц"], correct: 0, hints: ["Самая известная картина о Грозном.", "Автор - передвижник."] },
        { id: "quote-1", title: "Чья цитата?", type: "quote-quiz", points: 150, text: "«Не я ли, сын мой, тебя любил...»", options: ["Иван Грозный", "Борис Годунов", "Курбский"], correct: 0, hints: ["Слова отца.", "Обращается к сыну."] }
      ]
    },
    {
      id: "hall-3", title: "Зал III. Митрополит и опричники", preview: "public/images/paintings/p-11.jpg",
      paintings: ["p-11", "p-12", "p-22", "p-49", "p-03", "p-08", "p-10", "p-13", "p-15"],
      tasks: [
        { id: "cross-1", title: "Кроссворд: Тайны эпохи", type: "crossword", points: 200, hints: ["7 слов, связанных с царем."] },
        { 
          id: "timeline-1", 
          title: "Хронология", 
          type: "timeline", 
          points: 250, 
          events: [
            "Венчание на царство", 
            "Взятие Казани", 
            "Ливонская война", 
            "Опричнина", 
            "Убийство царевича", 
            "Смерть царя"
          ], 
          hints: ["Начните с венчания.", "Опричнина была в середине правления."] 
        },
        { id: "puzzle-1", title: "Пазл", type: "puzzle", points: 200, image: "p-12", grid: 3, hints: ["Соберите лицо царя.", "Начните с углов."] }
      ]
    },
    {
      id: "hall-4", title: "Зал IV. Монастырь", preview: "public/images/paintings/p-28.jpg",
      paintings: ["p-28", "p-30", "p-31", "p-32", "p-33", "p-34", "p-37", "p-38", "p-39"],
      tasks: [
        { id: "lock-1", title: "Кодовый замок", type: "code-lock", points: 250, hints: ["Найдите картины с юродивым."] },
        { id: "wordle-1", title: "Слово дня", type: "wordle", points: 300, word: "САЛОС", hints: ["Псковский юродивый.", "5 букв."] },
        { id: "audio-1", title: "Узнай оперу", type: "audio-quiz", points: 200, audioPath: "public/audio/BorisGodunov.mp3", options: ["Борис Годунов", "Опричник", "Купец Калашников"], correct: 0, hints: ["Слушайте хор.", "Это Мусоргский."] }
      ]
    },
    {
      id: "hall-5", title: "Зал V. Экспозиция", preview: "public/images/paintings/p-44.jpg",
      paintings: ["p-44", "p-45", "p-47", "p-26"],
      tasks: [
        { 
          id: "final-1", 
          title: "Сортировка", 
          type: "sorting", 
          points: 300, 
          hints: ["Разделите на 3 категории.", "Образ - это картины.", "Источник - это тексты.", "Контекст - это история."],
          items: [
            { id: "1", text: "Картина Репина", cat: "art" },
            { id: "2", text: "Текст Карамзина", cat: "text" },
            { id: "3", text: "Эпоха Ивана IV", cat: "history" },
            { id: "4", text: "Портрет Васнецова", cat: "art" },
            { id: "5", text: "Либретто оперы", cat: "text" },
            { id: "6", text: "Опричнина", cat: "history" }
          ]
        },
        { id: "quiz-1", title: "Итоговый квиз", type: "multi-quiz", points: 350, questions: [
          { q: "В каком году Иван IV стал царем?", opts: ["1547", "1552", "1584"], a: 0, expl: "В 1547 году он первым принял титул царя." },
          { q: "Кто автор картины «Иван Грозный и сын его Иван»?", opts: ["Васнецов", "Репин", "Маковский"], a: 1, expl: "Илья Репин написал её в 1885 году." }
        ], hints: ["Вспомните даты."] }
      ]
    }
  ]
};

const CROSSWORD = {
  rows: 12, cols: 13,
  words: [
    { n: 1, r: 0, c: 5,  word: "ВАСНЕЦОВ", dir: "v", clue: "Художник, автор картины «Царь Иван Васильевич Грозный» (8)" },
    { n: 2, r: 1, c: 0,  word: "МАЛЮТА",   dir: "h", clue: "Прозвище Скуратова, главного опричника (6)" },
    { n: 3, r: 2, c: 5,  word: "СОБОР",    dir: "h", clue: "Земский … (5)" },
    { n: 4, r: 3, c: 11, word: "РЕПИН",    dir: "v", clue: "Автор картины «Иван Грозный и сын его Иван» (5)" },
    { n: 5, r: 5, c: 7,  word: "ГРОЗНЫЙ",  dir: "v", clue: "Прозвище Ивана IV (7)" },
    { n: 6, r: 6, c: 5,  word: "ОПРИЧНИК", dir: "h", clue: "Член личной гвардии царя (8)" },
    { n: 7, r: 9, c: 4,  word: "ИВАН",     dir: "h", clue: "Имя царя, которого называли Грозным (4)" }
  ]
};