import type { Lang } from "./types";

export interface TranslationPack {
  newChat: string;
  notes: string;
  settings: string;
  all: string;
  pinnedOnly: string;
  searchPlaceholder: string;
  welcome: string;
  inputPlaceholder: string;
  disclaimer: string;
  guest: string;
  signInSub: string;
  listen: string;
  loadingVoice: string;
  stop: string;
  copy: string;
  copied: string;
  retry: string;
  deleteConfirm: string;
  deleteBtn: string;
  cancelBtn: string;
  pin: string;
  unpin: string;
  noChats: string;
  thinkingStatus: string;
  thoughtTitle: string;
  transcribingStatus: string;
  modeFast: string;
  modeBalanced: string;
  modeDeep: string;
  webSearch: string;
  autoVoice: string;
  attachImage: string;
  voiceInput: string;
  send: string;
  imageLabel: string;
  micUnsupported: string;
  micDenied: string;
  transcribeFailed: string;
  settingsLabels: {
    accountGroup: string;
    limits: string;
    plus: string;
    prefsGroup: string;
    personalAi: string;
    voiceAndLang: string;
    themeAndLang: string;
    dataGroup: string;
    exportChats: string;
    exportedToast: string;
    location: string;
    history: string;
    back: string;
    clearHistory: string;
    historyCleared: string;
    styleLabel: string;
    styleBalanced: string;
    styleConcise: string;
    styleDetailed: string;
    styleCoder: string;
    customInstrLabel: string;
    customInstrPlaceholder: string;
    searchTitle: string;
    searchDesc: string;
    voiceQuality: string;
    voiceFast: string;
    voiceStudio: string;
    speechRate: string;
    autoSpeakLabel: string;
    autoSpeakDesc: string;
    themeLabel: string;
    themeDark: string;
    themeLight: string;
    uiLangLabel: string;
    fontSizeLabel: string;
    locationLabel: string;
    testVoice: string;
    chatsCount: string;
    messagesCount: string;
    plusFeatures: string[];
  };
  notesLabels: {
    placeholder: string;
    save: string;
    sendToChat: string;
    empty: string;
  };
  accountLabels: {
    title: string;
    editPhoto: string;
    addAccount: string;
    logout: string;
    nameLabel: string;
    emailLabel: string;
    signInBtn: string;
    backupTitle: string;
    backupDesc: string;
    backupBtn: string;
    saveBackup: string;
    enterNameOrEmail: string;
  };
}

export const I18N: Record<Lang, TranslationPack> = {
  ru: {
    newChat: "Новый чат",
    notes: "Блокноты",
    settings: "Настройки",
    all: "Все",
    pinnedOnly: "Закреплённые",
    searchPlaceholder: "Поиск чатов...",
    welcome: "С чего начнем?",
    inputPlaceholder: "Спросите Abdulaziz AI...",
    disclaimer: "Abdulaziz AI может допускать ошибки. Проверяйте важную информацию.",
    guest: "Гость",
    signInSub: "Войти в профиль",
    listen: "Слушать",
    loadingVoice: "Загрузка...",
    stop: "Стоп",
    copy: "Копировать",
    copied: "Скопировано",
    retry: "Повторить",
    deleteConfirm: "Вы действительно хотите удалить этот чат?",
    deleteBtn: "Удалить",
    cancelBtn: "Отмена",
    pin: "Закрепить",
    unpin: "Открепить",
    noChats: "Чатов пока нет",
    thinkingStatus: "Думает над ответом...",
    thoughtTitle: "Ход мыслей",
    transcribingStatus: "Распознавание речи...",
    modeFast: "Быстро",
    modeBalanced: "Умно",
    modeDeep: "Глубоко",
    webSearch: "Поиск Google",
    autoVoice: "Авто-озвучка",
    attachImage: "Добавить фото",
    voiceInput: "Голосовой ввод",
    send: "Отправить",
    imageLabel: "Фото",
    micUnsupported: "Голосовой ввод не поддерживается в этом браузере",
    micDenied: "Нет доступа к микрофону",
    transcribeFailed: "Не удалось распознать речь",
    settingsLabels: {
      accountGroup: "Профиль",
      limits: "Статистика использования",
      plus: "Возможности Abdulaziz AI",
      prefsGroup: "Настройки",
      personalAi: "Персональный ИИ и мышление",
      voiceAndLang: "Голос и языки озвучки",
      themeAndLang: "Тема, язык и шрифт",
      dataGroup: "Данные",
      exportChats: "Экспортировать чаты",
      exportedToast: "Чаты экспортированы",
      location: "Местоположение",
      history: "История",
      back: "Назад",
      clearHistory: "Очистить всю историю чатов",
      historyCleared: "История очищена",
      styleLabel: "Стиль ответов",
      styleBalanced: "Сбалансированный",
      styleConcise: "Краткий и по делу",
      styleDetailed: "Подробный с примерами",
      styleCoder: "Режим разработчика",
      customInstrLabel: "Персональные инструкции",
      customInstrPlaceholder: "Например: объясняй простыми словами, пиши структурированно...",
      searchTitle: "Поиск в Google",
      searchDesc: "Актуальные данные из интернета",
      voiceQuality: "Качество голоса",
      voiceFast: "Сверхбыстрый поток (Gemini 3.8 Lite TTS)",
      voiceStudio: "Студийный выразительный (Gemini 3.8 Flash TTS)",
      speechRate: "Скорость речи",
      autoSpeakLabel: "Автоматическая озвучка",
      autoSpeakDesc: "Озвучивать ответы сразу после завершения генерации",
      themeLabel: "Тема оформления",
      themeDark: "Тёмная",
      themeLight: "Светлая",
      uiLangLabel: "Язык интерфейса",
      fontSizeLabel: "Размер шрифта",
      locationLabel: "Ваше местоположение",
      testVoice: "Проверить",
      chatsCount: "Чатов",
      messagesCount: "Сообщений",
      plusFeatures: [
        "Быстрый, сбалансированный и глубокий режимы мышления",
        "Живая потоковая озвучка на русском, узбекском и английском",
        "Поиск в Google для актуальных данных и анализ изображений",
        "Точный голосовой ввод через Gemini 3.5 Transcribe",
      ],
    },
    notesLabels: {
      placeholder: "Новая заметка или идея...",
      save: "Сохранить в блокнот",
      sendToChat: "Отправить в чат",
      empty: "Заметок пока нет.",
    },
    accountLabels: {
      title: "Профиль пользователя",
      editPhoto: "Изменить фото",
      addAccount: "Добавить профиль",
      logout: "Выйти",
      nameLabel: "Имя и фамилия",
      emailLabel: "Электронная почта",
      signInBtn: "Сохранить и войти",
      backupTitle: "Резервный адрес",
      backupDesc: "Добавьте резервный адрес электронной почты для профиля.",
      backupBtn: "Добавить адрес",
      saveBackup: "Сохранить",
      enterNameOrEmail: "Введите имя или email",
    },
  },
  uz: {
    newChat: "Yangi chat",
    notes: "Bloknotlar",
    settings: "Sozlamalar",
    all: "Barchasi",
    pinnedOnly: "Mahkamlanganlar",
    searchPlaceholder: "Chatlarni qidirish...",
    welcome: "Nimadan boshlaymiz?",
    inputPlaceholder: "Abdulaziz AI dan so'rang...",
    disclaimer: "Abdulaziz AI xato qilishi mumkin. Muhim ma'lumotlarni tekshiring.",
    guest: "Mehmon",
    signInSub: "Profilga kirish",
    listen: "Tinglash",
    loadingVoice: "Yuklanmoqda...",
    stop: "To'xtatish",
    copy: "Nusxalash",
    copied: "Nusxalandi",
    retry: "Qayta urinish",
    deleteConfirm: "Ushbu chatni haqiqatan ham o'chirmoqchimisiz?",
    deleteBtn: "O'chirish",
    cancelBtn: "Bekor qilish",
    pin: "Mahkamlash",
    unpin: "Ajratish",
    noChats: "Hozircha chatlar yo'q",
    thinkingStatus: "O'ylamoqda...",
    thoughtTitle: "Fikrlash jarayoni",
    transcribingStatus: "Ovoz matnga aylantirilmoqda...",
    modeFast: "Tez",
    modeBalanced: "Aqlli",
    modeDeep: "Chuqur",
    webSearch: "Google Qidiruv",
    autoVoice: "Avto-ovoz",
    attachImage: "Rasm qo'shish",
    voiceInput: "Ovozli kiritish",
    send: "Yuborish",
    imageLabel: "Rasm",
    micUnsupported: "Brauzerda mikrofon qo'llab-quvvatlanmaydi",
    micDenied: "Mikrofonga ruxsat berilmadi",
    transcribeFailed: "Ovozni tanib bo'lmadi",
    settingsLabels: {
      accountGroup: "Profil",
      limits: "Foydalanish statistikasi",
      plus: "Abdulaziz AI Imkoniyatlari",
      prefsGroup: "Sozlamalar",
      personalAi: "Shaxsiy AI va fikrlash",
      voiceAndLang: "Ovoz va talaffuz tillari",
      themeAndLang: "Mavzu, til va shrift",
      dataGroup: "Ma'lumotlar",
      exportChats: "Chatlarni eksport qilish",
      exportedToast: "Chatlar eksport qilindi",
      location: "Joylashuv",
      history: "Tarixni boshqarish",
      back: "Orqaga",
      clearHistory: "Barcha chat tarixini tozalash",
      historyCleared: "Tarix tozalandi",
      styleLabel: "Javob uslubi",
      styleBalanced: "Muvozanatli va aniq",
      styleConcise: "Qisqa va lo'nda",
      styleDetailed: "Batafsil va misollar bilan",
      styleCoder: "Dasturchi rejimi",
      customInstrLabel: "Shaxsiy ko'rsatmalar",
      customInstrPlaceholder: "Masalan: sodda tilda tushuntir, misollar keltir...",
      searchTitle: "Google Qidiruv",
      searchDesc: "Internetdagi eng so'nggi ma'lumotlarni tekshirish",
      voiceQuality: "Ovoz dvigateli",
      voiceFast: "Tezkor oqimli (Gemini 3.8 Lite TTS)",
      voiceStudio: "Studiyaviy ifodali (Gemini 3.8 Flash TTS)",
      speechRate: "Nutq tezligi",
      autoSpeakLabel: "Javoblarni avtomatik o'qish",
      autoSpeakDesc: "AI javob yozib bo'lgach darhol ovozda eshittirish",
      themeLabel: "Ko'rinish mavzusi",
      themeDark: "Tungi (Qorong'i)",
      themeLight: "Kunduzgi (Yorug')",
      uiLangLabel: "Interfeys tili",
      fontSizeLabel: "Matn o'lchami",
      locationLabel: "Joylashuvingiz (kontekst uchun)",
      testVoice: "Sinab ko'rish",
      chatsCount: "Chatlar",
      messagesCount: "Xabarlar",
      plusFeatures: [
        "Tez, aqlli va chuqur fikrlash rejimlari",
        "Rus, o'zbek va ingliz tillarida jonli oqimli ovoz",
        "Yangi ma'lumotlar uchun Google Qidiruv va rasm tahlili",
        "Gemini 3.5 Transcribe orqali aniq ovozli kiritish",
      ],
    },
    notesLabels: {
      placeholder: "Yangi eslatma yoki g'oya yozing...",
      save: "Bloknotga saqlash",
      sendToChat: "Chatga yuborish",
      empty: "Hozircha eslatmalar yo'q.",
    },
    accountLabels: {
      title: "Foydalanuvchi profili",
      editPhoto: "Rasmni o'zgartirish",
      addAccount: "Yangi profil qo'shish",
      logout: "Chiqish",
      nameLabel: "Ism va familiya",
      emailLabel: "Elektron pochta",
      signInBtn: "Saqlash va kirish",
      backupTitle: "Zaxira elektron pochta",
      backupDesc: "Hisobingiz uchun qo'shimcha elektron pochta manzilini kiriting.",
      backupBtn: "Manzil qo'shish",
      saveBackup: "Saqlash",
      enterNameOrEmail: "Ism yoki email kiriting",
    },
  },
  en: {
    newChat: "New chat",
    notes: "Notebooks",
    settings: "Settings",
    all: "All",
    pinnedOnly: "Pinned",
    searchPlaceholder: "Search chats...",
    welcome: "Where should we start?",
    inputPlaceholder: "Ask Abdulaziz AI...",
    disclaimer: "Abdulaziz AI can make mistakes. Check important info.",
    guest: "Guest",
    signInSub: "Sign in to profile",
    listen: "Listen",
    loadingVoice: "Loading...",
    stop: "Stop",
    copy: "Copy",
    copied: "Copied",
    retry: "Regenerate",
    deleteConfirm: "Are you sure you want to delete this chat?",
    deleteBtn: "Delete",
    cancelBtn: "Cancel",
    pin: "Pin",
    unpin: "Unpin",
    noChats: "No chats yet",
    thinkingStatus: "Thinking...",
    thoughtTitle: "Thinking process",
    transcribingStatus: "Transcribing voice...",
    modeFast: "Fast",
    modeBalanced: "Smart",
    modeDeep: "Deep",
    webSearch: "Google Search",
    autoVoice: "Auto-speak",
    attachImage: "Attach image",
    voiceInput: "Voice input",
    send: "Send",
    imageLabel: "Image",
    micUnsupported: "Microphone is not supported in this browser",
    micDenied: "Microphone access denied",
    transcribeFailed: "Could not transcribe voice",
    settingsLabels: {
      accountGroup: "Profile",
      limits: "Usage statistics",
      plus: "Abdulaziz AI Capabilities",
      prefsGroup: "Preferences",
      personalAi: "Personal AI & thinking",
      voiceAndLang: "Voice & TTS languages",
      themeAndLang: "Theme, language & font",
      dataGroup: "Data",
      exportChats: "Export chats",
      exportedToast: "Chats exported",
      location: "Location",
      history: "History",
      back: "Back",
      clearHistory: "Clear all chat history",
      historyCleared: "History cleared",
      styleLabel: "Response style",
      styleBalanced: "Balanced",
      styleConcise: "Concise & direct",
      styleDetailed: "Detailed with examples",
      styleCoder: "Developer mode",
      customInstrLabel: "Custom instructions",
      customInstrPlaceholder: "E.g., explain simply, use bullet points...",
      searchTitle: "Google Search",
      searchDesc: "Ground answers with live web search",
      voiceQuality: "Voice engine",
      voiceFast: "Ultra-fast streaming (Gemini 3.8 Lite TTS)",
      voiceStudio: "Studio expressive (Gemini 3.8 Flash TTS)",
      speechRate: "Speech speed",
      autoSpeakLabel: "Auto-speak responses",
      autoSpeakDesc: "Automatically read answers aloud once finished",
      themeLabel: "Appearance",
      themeDark: "Dark",
      themeLight: "Light",
      uiLangLabel: "Interface language",
      fontSizeLabel: "Font size",
      locationLabel: "Your location context",
      testVoice: "Test",
      chatsCount: "Chats",
      messagesCount: "Messages",
      plusFeatures: [
        "Fast, smart, and deep thinking modes",
        "Real-time streaming voice in Russian, Uzbek, and English",
        "Live Google Search grounding and image analysis",
        "Accurate voice dictation via Gemini 3.5 Transcribe",
      ],
    },
    notesLabels: {
      placeholder: "Write a new note or idea...",
      save: "Save to notebook",
      sendToChat: "Send to chat",
      empty: "No notes saved yet.",
    },
    accountLabels: {
      title: "User Profile",
      editPhoto: "Change photo",
      addAccount: "Add profile",
      logout: "Sign out",
      nameLabel: "Full name",
      emailLabel: "Email address",
      signInBtn: "Save & sign in",
      backupTitle: "Backup email",
      backupDesc: "Add a backup email address for your local profile.",
      backupBtn: "Add backup email",
      saveBackup: "Save",
      enterNameOrEmail: "Enter a name or email",
    },
  },
};
