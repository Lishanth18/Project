/**
 * ============================================================================
 *  BIRTHDAY SURPRISE — CENTRAL CONFIGURATION (src/config.js)
 * ============================================================================
 *  Everything displayed in the app lives right here.
 *  Edit character names, all dialogue lines, line ordering, hotspot coordinates,
 *  candle blow threshold, extra feature content, and asset paths freely!
 */

// Exact loop duration (ms) extracted from bonk.webp (12 frames × 80ms = 960ms)
export const BONK_LOOP_MS = 960;
// Maximum bonk scene duration (ms), default 9000 (clamped <= 30000 in code)
export const BONK_DURATION_MS = 9000;

// Scene 2 display mode: "pan" | "blur" | "landscape" (override anytime with ?videoMode=blur)
export const videoMode = 'pan';

// Horizontal focus keyframes for Scene 2 "pan" mode (x: 0 = left, 1 = right)
export const videoFocus = [
  { t: 0, x: 0.46 },
  { t: 2.0, x: 0.49 },
  { t: 4.5, x: 0.42 },
  { t: 5.5, x: 0.41 },
  { t: 7.0, x: 0.48 },
  { t: 9.0, x: 0.49 },
  { t: 11.5, x: 0.45 },
  { t: 14.5, x: 0.46 },
];

export const CONFIG = {
  // --------------------------------------------------------------------------
  // 1. ABOUT HER & CELEBRATION DETAILS
  // --------------------------------------------------------------------------
  recipient: {
    fullName: 'Subisksha',
    nickname: 'Subi',
    japaneseNickname: 'スビちゃん',
    birthdayISO: '2005-01-17',
    celebrationDate: '17 January 2027',
    turningAge: 22,
    headerTag: 'お誕生日おめでとう • 17.01.2027',
  },

  // --------------------------------------------------------------------------
  // 2. THEME COLORS & TYPOGRAPHY ACCENTS
  // --------------------------------------------------------------------------
  theme: {
    oceanMidnight: '#071327',
    oceanDeep: '#0d2240',
    oceanGlow: '#1b4978',
    sakuraSoft: '#f8b4c8',
    sakuraBlush: '#ffd6e4',
    sakuraDeep: '#e06c93',
    goldWarm: '#f6d379',
    goldDeep: '#d4a342',
    creamText: '#fdf6f0',
    mutedText: '#cbd5e1',
  },

  // --------------------------------------------------------------------------
  // 3. ASSET PATHS (placed inside /public/assets/)
  // --------------------------------------------------------------------------
  assets: {
    lisanthBear: '/assets/lisanth-bear.png',
    subiBear: '/assets/subi-bear.png',
    bonkWebp: '/assets/bonk.webp',
    bonkApng: '/assets/bonk-apng.png',
    bonkStill: '/assets/bonk-still.png',
    princessDay: '/assets/princess-day.jpeg',
    rafayelVideo: '/assets/rafayel-video.mp4',
    rafayelPoster: '/assets/rafayel.png',
    music: '/assets/music.mp3',
    // Optional personal photos for Scene 4 & Scene 5 golden balloon
    goldenBalloonPhoto: '/assets/photos/memory-1.jpg',
    photos: [
      // '/assets/photos/memory-1.jpg',
      // '/assets/photos/memory-2.jpg',
    ],
  },

  // --------------------------------------------------------------------------
  // 4. AUDIO & GLOBAL UI LABELS
  // --------------------------------------------------------------------------
  audio: {
    musicVolume: 0.32,
    letterDipVolume: 0.14,
    sfxEnabledByDefault: true,
    muteLabel: 'Sound Off',
    unmuteLabel: 'Sound On',
    musicTooltipOn: 'Tap to mute music & effects',
    musicTooltipOff: 'Tap to enable music & effects',
  },

  ui: {
    sceneNames: {
      1: 'Two Bears',
      2: 'Rafayel',
      3: 'Magic Words',
      4: 'The Letter',
      5: 'Make a Wish',
    },
    devBadgeLabel: 'Dev Skip',
    footerWhisper: 'Handmade with stardust & sakura, just for Subi ♡',
  },

  // --------------------------------------------------------------------------
  // 5. CHARACTER NAMES, TAGS & SHARED POKE LINES (Order = Array Order!)
  // --------------------------------------------------------------------------
  bears: {
    lisanth: {
      id: 'lisanth',
      name: 'Lisanth',
      role: 'Brown Bear',
      tagBg: '#fde7d3',
      tagBorder: '#d99b66',
      tagText: '#5e3418',
      avatar: '/assets/lisanth-bear.png',
    },
    subi: {
      id: 'subi',
      name: 'Subi',
      role: 'White Panda',
      tagBg: '#ffe6f0',
      tagBorder: '#f48fb1',
      tagText: '#6f2242',
      avatar: '/assets/subi-bear.png',
    },
    // Reorder, add, or remove lines here — they play in exact array order!
    pokeLinesOrder: [
      'Hehe, that tickles! ♡',
      'Lisanth: "Hey! Don’t squish my fur tuft!"',
      'Subi: "Ganbatte on your Japanese, future Tokyo star! ✨"',
      'Poke us one more time and we’ll eat the birthday cookie 🍪',
      'Wait—are you poking us instead of pressing Yes?! 👀',
      'Lisanth: "Subi is literally the cutest person ever." (Fact.)',
      'Sugoi! You found the secret bear boop!',
    ],
  },

  // --------------------------------------------------------------------------
  // 6. SCENE 1 — OPENING STAGE & FULL-SCREEN "NO" SCOLDING SCENE
  // --------------------------------------------------------------------------
  scene1: {
    bonkLoopMs: BONK_LOOP_MS,
    bonkDurationMs: BONK_DURATION_MS, // Capped at <= 30000ms in code
    eyebrow: 'A little midnight secret ✨',
    question: 'I did something for you... do you wanna see it?',
    japaneseSub: 'ちょっとだけ、見てみない？',
    yesButton: 'Yes!',
    noButton: 'No',
    tapBearHint: 'Psst... you can tap Lisanth & Subi too ♡',
    yesReaction: {
      celebrationLine: 'Yatta!! (Yay!!) Close your eyes—no wait, keep them open! ✨',
    },

    // Full-screen "No" scolding sequence dialogue & order
    scoldScene: {
      badgeTemplate: "Lisanth's bumps: {count}",
      bonkPopWord: 'BONK!',
      // Edit or reorder these lines freely — they cycle during the bonk loop!
      captionsOrder: [
        'Hmph! Why did you press NO?! 😤',
        'Look what happened to Lisanth because of you 🥺',
        'I worked SO hard on this surprise!',
        'Press YES or he gets bonked again! 😤',
      ],
      stillCaption: 'Okay, okay... now say yes properly, please? 🥺✨',
      tryAgainButton: 'Try again 😤',
      finalPromptLine: 'So... will you press YES now?',
      reducedMotionCaption: "Hmph! Press YES next time, okay? 🥹✨",
    },

    // Post-scold runaway "No" button reactions (order = array order!)
    dodgeBadgeText: 'hehe~',
    dodgeLinesOrder: [
      'Just press Yes!',
      'Hehe, too slow~ ✨',
      'Lisanth: "Not getting bonked again—run, button, run!! 💨"',
      'Subi giggles: "Look at it go!!"',
      'Subi whispers: "Just tap the shiny pink Yes button~ ♡"',
      'No button privileges: officially revoked 🐾',
      'Both bears: "Press Yes already, pwease~ 🥺"',
    ],
  },

  // --------------------------------------------------------------------------
  // 7. SCENE 2 — RAFAYEL'S BIRTHDAY WISHES
  // --------------------------------------------------------------------------
  scene2: {
    videoMode,
    videoFocus,
    eyebrow: 'From across the ocean tides 🌊',
    title: 'A Special Message for Subi',
    japaneseAccent: 'あなたへの特別なメッセージ',
    loadingText: 'Opening the ocean portal...',
    playFallbackButton: 'Tap to Play with Sound',
    landscapeHint: 'Turn your phone sideways',
    fullscreenButton: 'Fullscreen',
    exitFullscreenButton: 'Exit Fullscreen',
    videoMissingTitle: 'Someone from Lemuria is waiting...',
    videoMissingMessage:
      'Video file (/assets/rafayel-video.mp4) could not be played, so enjoy this portrait while imagining his voice wishing you the happiest 22nd birthday!',
    replayButton: 'Replay',
    continueButton: 'Continue ✨',
    continueDelaySeconds: 10,
    soundHintOn: 'Listening to Rafayel',
    soundHintMuted: 'Video muted — tap speaker icon on frame to unmute',
    subtitles: [
      { start: 0.0, end: 2.3, japanese: 'おっ？ あ、本当に？', text: 'Oh? Ah, really?' },
      { start: 2.3, end: 4.5, text: "That's a good choice, Subi." },
      {
        start: 4.5,
        end: 7.2,
        japanese: '少し心配してたんだ…',
        text: 'I was getting a little worried... Do you know how long I’ve been waiting here for you?',
      },
      { start: 7.2, end: 10.4, japanese: '今日は…', text: 'Today, I wanted to tell you...' },
      {
        start: 10.4,
        end: 15.0,
        japanese: 'お誕生日おめでとう、スビ。',
        text: 'Since today is your birthday, I wanted to be the first one to tell you: Happy birthday, Subi.',
      },
    ],
  },

  // --------------------------------------------------------------------------
  // 8. SCENE 3 — "MAGIC WORDS" (Say the 3 Japanese Spells Aloud!)
  // --------------------------------------------------------------------------
  scene3: {
    eyebrow: 'A quiet midnight room 🌙',
    title: 'Magic Words',
    subtitle: 'Say each Japanese spell aloud to wake Lisanth ✨',
    sleepBubble: 'Zzz...',
    listenButton: 'Listen',
    micPromptLabel: 'Tap to Speak',
    listeningLabel: 'Listening...',
    heardLabel: 'Heard:',
    missMessage: 'Almost! Try again 🌸',
    noSpeechMessage: "Didn't catch that — try speaking a little closer 🌸",
    micDeniedMessage: 'Mic permission denied — tap below to cast the spell ✨',
    networkErrorMessage: 'Speech service hiccup — try again or tap below ✨',
    unsupportedMessage: 'Voice recognition is unavailable here — tap below to cast the spell ✨',
    inAppBrowserNotice: 'Open this link in Chrome or Safari for the mic to work',
    httpsNotice: 'Mic requires HTTPS — tap below to cast the spell ✨',
    nomicDevNotice: 'Dev mode (?dev=nomic): using tap fallback',
    tapFallbackButton: 'Tap to cast the spell',
    privacyNote:
      "Your browser's speech service listens to your voice. Nothing is recorded by this site.",
    spellStepTemplate: 'Spell {current} of {total}',
    finalCelebration: {
      captionMeaning: 'Happy Birthday, Subi',
      envelopePrompt: 'Lisanth has a glowing letter just for you ✨',
      envelopeButton: 'Open Your Letter 💌',
    },
    spells: [
      {
        id: 'ohayou',
        phrase: 'おはよう',
        hiragana: 'おはよう',
        romaji: 'ohayou',
        english: 'Good morning',
        lisanthLine: 'Subi?! You came!',
        accepted: [
          'おはよう',
          'おはようございます',
          'お早う',
          'お早うございます',
          'おはよ',
          'ohayou',
          'ohayo',
        ],
      },
      {
        id: 'arigatou',
        phrase: 'ありがとう',
        hiragana: 'ありがとう',
        romaji: 'arigatou',
        english: 'Thank you',
        lisanthLine:
          'Thank you for bringing so much warmth into every single day, Subi. Look outside for you~ 🌸',
        accepted: [
          'ありがとう',
          'ありがとうございます',
          '有難う',
          '有難うございます',
          'ありがと',
          'arigatou',
          'arigato',
        ],
      },
      {
        id: 'otanjoubi',
        phrase: 'お誕生日おめでとう',
        hiragana: 'おたんじょうびおめでとう',
        romaji: 'otanjoubi omedetou',
        english: 'Happy birthday',
        lisanthLine:
          'Happy Birthday, Subi!! Every firework in the midnight sky is lighting up for you! 🎆',
        accepted: [
          'お誕生日おめでとう',
          'たんじょうびおめでとう',
          'おたんじょうびおめでとう',
          'お誕生日おめでとうございます',
          'たんじょうび',
          'おめでとう',
          'otanjoubi omedetou',
          'happy birthday',
        ],
      },
    ],
  },

  // --------------------------------------------------------------------------
  // 9. SCENE 4 — THE PERSONAL LETTER
  // --------------------------------------------------------------------------
  scene4: {
    envelopePrompt: 'Tap to break the sakura seal 💌',
    envelopeTo: 'For Subisksha (Subi)',
    envelopeFrom: 'From Lisanth ♡',
    title: 'Happy 22nd Birthday, Subi',
    paragraphs: [
      { text: 'Dear Subi,', heartbeat: false },
      {
        text: '[OPENING — Replace with your warm opening about turning 22 on 17 Jan 2027 and how grateful you are to celebrate another year with her.]',
        heartbeat: false,
      },
      {
        text: '[MEMORY #1 — Replace with a real memory you love: where you were, what made you both laugh, or why it stuck with you.]',
        heartbeat: true,
      },
      {
        text: '[MEMORY #2 — Replace with how proud you are of her Japanese journey, her certificates, and her dream of working in Japan — and why you know she will achieve every bit of it.]',
        heartbeat: true,
      },
      {
        text: '[CLOSING — Replace with your real heartfelt wishes for her 22nd year ahead.]',
        heartbeat: false,
      },
    ],
    japaneseClosing: {
      jp: 'お誕生日おめでとう。これからもずっと応援してるよ。',
      romaji: 'Otanjōbi omedetō. Kore kara mo zutto ōen shiteru yo.',
      english: 'Happy Birthday. From now on too, I will always be cheering you on.',
    },
    signature: 'With all my heart, Lisanth',
    nextButton: 'One last thing... ✨',
  },

  // --------------------------------------------------------------------------
  // 10. SCENE 5 — INTERACTIVE PRINCESS DAY FINALE & CANDLE BLOW-OUT
  // --------------------------------------------------------------------------
  scene5: {
    bannerText: 'Happy Birthday, Subi!',
    japaneseBannerSub: '素敵な22歳になりますように 🌸',
    bearBowLine: "Told you she'd say yes.",
    tapHint: 'Tap the balloons, cake & bears to discover surprises ✨',
    replayAllButton: 'Replay From Start ↺',

    candle: {
      promptText: 'Make a wish... then blow the candle 🎂',
      blowButtonText: 'Blow the candle 🌬️',
      listeningLabel: 'Listening... blow softly at your mic!',
      tapFallbackButtonText: 'Tap to blow ✨',
      relightBubble: 'hehe 🕯️✨',
      // Tunable loudness threshold (0 - 255 average low-frequency energy)
      blowThreshold: 76,
      blowSustainMs: 300,
      fallbackDelayMs: 8000,
      // Typed softly right when the candle goes out:
      wishMessage:
        'May your 22nd year sparkle with endless joy, sakura skies, and every dream you carry in your heart ✨',
      finalLineFromMe:
        '[FINAL LINE — Replace with one unforgettable short closing sentence from you!]',
    },

    // Percentage coordinates (x, y, w, h) relative to princess-day.jpeg (720×1280)
    hotspots: {
      banner: { x: 14, y: 11, w: 76, h: 18 },
      candle: {
        x: 33,
        y: 59,
        w: 14,
        h: 13,
        flameX: 39.8, // Exact wick X%
        flameY: 65.5, // Exact wick Y%
      },
      cakeSlices: [
        {
          id: 'cake-left',
          label: 'Strawberry Slice',
          x: 24,
          y: 72,
          w: 15,
          h: 10,
          message: 'Strawberry shortcake slice for the birthday princess! 🍓🍰',
        },
        {
          id: 'cake-right',
          label: 'Cream Slice',
          x: 41,
          y: 72,
          w: 15,
          h: 10,
          message: 'Extra whipped cream & zero calories on your birthday~ ✨🎂',
        },
      ],
      balloons: [
        {
          id: 'balloon-pink-top-left',
          label: 'Pink Balloon',
          x: 0,
          y: 13,
          w: 15,
          h: 15,
          color: '#f4a2b8',
          message: 'Pop! Wishing you 365 days of giggles and soft mornings 🌸',
          revealsPhoto: false,
        },
        {
          id: 'balloon-gold-left',
          label: 'Golden Balloon',
          x: 3,
          y: 25,
          w: 21,
          h: 16,
          color: '#f6d379',
          message: 'Pop! You found the Golden Memory Balloon ✨',
          revealsPhoto: true,
          photoTitle: 'Our Favourite Snapshot ♡',
          photoCaption:
            '[PHOTO CAPTION — Replace /public/assets/photos/memory-1.jpg with your favourite photo together!]',
        },
        {
          id: 'balloon-pink-edge-left',
          label: 'Blush Balloon',
          x: 0,
          y: 30,
          w: 7,
          h: 10,
          color: '#f8c3d3',
          message: 'Pop! Tiny blush balloon says: Subi is adorable!! 🎈',
          revealsPhoto: false,
        },
        {
          id: 'balloon-pink-top-right',
          label: 'Sakura Balloon',
          x: 84,
          y: 6,
          w: 16,
          h: 15,
          color: '#f4a2b8',
          message: 'Pop! Next stop: cherry blossoms in Tokyo with you 🇯🇵🌸',
          revealsPhoto: false,
        },
        {
          id: 'balloon-gold-right',
          label: 'Honey Gold Balloon',
          x: 89,
          y: 19,
          w: 11,
          h: 14,
          color: '#f6d379',
          message: 'Pop! Sending you a million warm bear hugs today 🍯💛',
          revealsPhoto: false,
        },
      ],
      bears: {
        lisanth: {
          x: 0,
          y: 40,
          w: 42,
          h: 28,
          // Played in order on repeated taps:
          tapLinesOrder: [
            'Lisanth: "Made this cake just for you, princess~ 🎂"',
            'Lisanth: "No bonks allowed today, okay? 🥺"',
            'Lisanth: "Look how cute your tiara is!! 👑"',
            'Lisanth: "Keep tapping me... there might be a secret~ 👀"',
          ],
          easterEggTapCount: 10,
          easterEgg10Taps:
            '🎉 SECRET UNLOCKED (10 taps!): Lisanth whispers — "You are my favourite person in every universe, Subi. Happy 22nd! ♡"',
        },
        subi: {
          x: 49,
          y: 37,
          w: 41,
          h: 37,
          tapLinesOrder: [
            'Subi: "YAY!! Best birthday ever!! 🐼👑"',
            'Subi: "Did you pop all the balloons yet?!"',
            'Subi: "10/10 crown, 10/10 cake, 10/10 birthday girl ✨"',
          ],
        },
      },
    },
  },

  // --------------------------------------------------------------------------
  // 11. EXTRA INTERACTIVE FEATURES (All content editable here!)
  // --------------------------------------------------------------------------
  extras: {
    sectionTitle: 'Bonus Birthday Surprises ✨',
    scratchCard: {
      tabLabel: 'Scratch Card',
      title: 'Secret Scratch Card ✨',
      subtitle: 'Rub the golden foil with your finger or mouse to reveal!',
      foilLabel: 'SCRATCH ME ♡',
      badge: 'Unlocked Secret 💌',
      secretMessage:
        '[SCRATCH SECRET — Replace with a secret date coupon, gift hint, or sweet promise, e.g. "Good for 1 unlimited sushi + dessert date on me! 🍣♡"]',
    },
    openWhen: {
      tabLabel: 'Open When...',
      title: '"Open When..." Letters 💌',
      subtitle: 'Little envelopes to keep in your pocket whenever you need them.',
      letters: [
        {
          id: 'miss-me',
          label: 'Open when you miss me',
          emoji: '🌙',
          title: 'When you miss me...',
          body: '[OPEN WHEN #1 — Replace with a comforting message for when you are apart.]',
        },
        {
          id: 'japanese-hard',
          label: 'Open when Japanese feels tough',
          emoji: '📖',
          title: 'When Kanji feels impossible...',
          body: 'Take a deep breath, princess. Look how far you have already come—every certificate, every late-night study session. You are going to shine in Japan. がんばって, スビちゃん! 🌸',
        },
        {
          id: 'need-smile',
          label: 'Open when you need a smile',
          emoji: '🐼',
          title: 'Emergency Smile Delivery!',
          body: '[OPEN WHEN #3 — Replace with your funniest inside joke or goofy compliment!]',
        },
        {
          id: 'tokyo-dream',
          label: 'Open on your first day in Japan',
          emoji: '🗼',
          title: 'To future Tokyo Subi ✨',
          body: '[OPEN WHEN #4 — Replace with a proud note for the day she lands in Japan!]',
        },
      ],
    },
    wishLantern: {
      tabLabel: 'Wish Lantern',
      title: 'Send Me Your Birthday Wish 🏮',
      subtitle: 'Write a secret wish below and release your glowing sky lantern.',
      deliveryNote:
        'Note: When you send this, your wish floats up as a lantern and is delivered straight to Lisanth 💌',
      placeholder: 'Type your 22nd birthday wish here...',
      sendButton: 'Release Lantern ✨',
      sendingLabel: 'Sending lantern...',
      sentSuccessMessage: 'Your lantern is floating to the stars — and on its way to Lisanth! 🏮♡',
      sentLocalNote:
        'Lantern launched! (Tip for Lisanth: add your Formspree URL or EmailJS keys in config.js to receive wishes by email.)',
      // Choose 'formspree' or 'emailjs'
      provider: 'formspree',
      formspreeEndpoint: '', // e.g. 'https://formspree.io/f/yourFormId'
      emailjs: {
        serviceId: '',  // e.g. 'service_xxxxxxx'
        templateId: '', // e.g. 'template_xxxxxxx'
        publicKey: '',  // e.g. 'your_public_key'
      },
    },
    japaneseQuiz: {
      tabLabel: '漢字 Quiz',
      title: 'Japanese Birthday Mini-Quiz 🌸',
      subtitle: 'Watch how 誕生日 (Birthday) is written stroke-by-stroke, then try the mini-quiz!',
      kanjiWord: '誕生日',
      kanjiReading: 'たんじょうび (Tanjōbi) — Birthday',
      questions: [
        {
          id: 'q1',
          question: 'How do you read 「お誕生日おめでとう」?',
          options: [
            'Otanjōbi omedetō (Happy Birthday)',
            'Ohayō gozaimasu (Good morning)',
            'Oyasuminasai (Good night)',
          ],
          correctIndex: 0,
          reactionRight: 'Sugoi!! Pin-pon! 🎉✨',
          reactionWrong: 'Hehe close! It means Happy Birthday — お誕生日おめでとう! 🌸',
        },
        {
          id: 'q2',
          question: 'Which kanji in 「誕生日」 means "Sun / Day"?',
          options: ['誕', '生', '日'],
          correctIndex: 2,
          reactionRight: 'Correct! 日 (nichi / bi) is sun/day — just like your sunny smile ☀️',
          reactionWrong: 'Almost! 日 is "day", 生 is "birth", 誕 is "be born" 📝',
        },
        {
          id: 'q3',
          question: 'Who is the absolute cutest birthday princess turning 22?',
          options: ['Subi-chan (スビちゃん) 👑', 'A random pigeon', 'Monday morning'],
          correctIndex: 0,
          reactionRight: '1000/10 correct answer!! 🐼👑♡',
          reactionWrong: 'Hey!! Look at Subi’s crown — the answer is definitely Subi-chan! 😤♡',
        },
      ],
    },
  },
};
