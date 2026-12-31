export const RARITY_LABELS = {
    common: 'Обычный',
    rare: 'Редкий',
    epic: 'Эпический',
    legendary: 'Легендарный'
};

export const CATS = [
    { id: 'ginger', name: 'Рыжик', rarity: 'common', cost: 0, fur: '#FFA94D', ear: '#FFD8A8', eye: '#2F241F', pattern: 'stripes', stripe: '#D96B16', acc: 'none', desc: 'Весёлый рыжий друг, всегда готов учиться!' },
    { id: 'snow', name: 'Снежок', rarity: 'common', cost: 40, fur: '#FFFFFF', ear: '#FFCAD4', eye: '#2563EB', pattern: 'none', stripe: '', acc: 'scarf', desc: 'Пушистый белый котик в тёплом шарфике.' },
    { id: 'coal', name: 'Уголёк', rarity: 'common', cost: 70, fur: '#374151', ear: '#6B7280', eye: '#FACC15', pattern: 'tuxedo', stripe: '', acc: 'bowtie', desc: 'Элегантный чёрный котик в красной бабочке.' },
    { id: 'spotty', name: 'Пятнышко', rarity: 'common', cost: 100, fur: '#FFF7ED', ear: '#FDBA74', eye: '#15803D', pattern: 'calico', stripe: '', acc: 'none', desc: 'Трёхцветный котик, приносящий удачу.' },
    { id: 'smart', name: 'Профессор', rarity: 'common', cost: 140, fur: '#D6B89C', ear: '#F3D5B5', eye: '#1F2937', pattern: 'stripes', stripe: '#9C7858', acc: 'glasses', desc: 'Знает всю таблицу умножения назубок!' },

    { id: 'dj', name: 'Диджей Мур', rarity: 'rare', cost: 190, fur: '#93C5FD', ear: '#BFDBFE', eye: '#1E3A8A', pattern: 'none', stripe: '', acc: 'headphones', desc: 'Слушает ритмы и быстро решает примеры.' },
    { id: 'pirate', name: 'Капитан Лапа', rarity: 'rare', cost: 240, fur: '#F59E0B', ear: '#FDE68A', eye: '#1F2937', pattern: 'stripes', stripe: '#B45309', acc: 'pirate', desc: 'Ищет сокровища из золотых рыбок!' },
    { id: 'flower', name: 'Ромашка', rarity: 'rare', cost: 290, fur: '#FBCFE8', ear: '#F9A8D4', eye: '#6D28D9', pattern: 'none', stripe: '', acc: 'flowers', desc: 'Нежный весенний котик в цветочном венке.' },
    { id: 'tiger', name: 'Тигрёнок', rarity: 'rare', cost: 340, fur: '#FB923C', ear: '#FED7AA', eye: '#14532D', pattern: 'tiger', stripe: '#7C2D12', acc: 'none', desc: 'Смелый полосатый охотник за знаниями.' },
    { id: 'ninja', name: 'Кото-Ниндзя', rarity: 'rare', cost: 400, fur: '#1F2937', ear: '#4B5563', eye: '#EF4444', pattern: 'none', stripe: '', acc: 'ninja', desc: 'Молниеносно находит правильный ответ!' },

    { id: 'wizard', name: 'Волшебник', rarity: 'epic', cost: 480, fur: '#A78BFA', ear: '#DDD6FE', eye: '#FDE047', pattern: 'stars', stripe: '', acc: 'wizard', desc: 'Превращает сложные задачи в лёгкие.' },
    { id: 'astro', name: 'Космонавт', rarity: 'epic', cost: 560, fur: '#E0F2FE', ear: '#BAE6FD', eye: '#0284C7', pattern: 'none', stripe: '', acc: 'astro', desc: 'Покоряет галактику английских слов!' },
    { id: 'cyber', name: 'Кибер-Кот', rarity: 'epic', cost: 640, fur: '#94A3B8', ear: '#CBD5E1', eye: '#06B6D4', pattern: 'glow', stripe: '', acc: 'cyber', desc: 'Оснащён супер-визором будущего.' },
    { id: 'hero', name: 'Супер-Кот', rarity: 'epic', cost: 720, fur: '#FBBF24', ear: '#FDE68A', eye: '#1D4ED8', pattern: 'none', stripe: '', acc: 'hero', desc: 'Спасает от ошибок в любую секунду!' },
    { id: 'rainbow', name: 'Радужный Кот', rarity: 'epic', cost: 800, fur: '#FDF2F8', ear: '#FBCFE8', eye: '#7C3AED', pattern: 'rainbow', stripe: '', acc: 'unicorn', desc: 'Дарит яркое настроение каждый день.' },

    { id: 'king', name: 'Король Мяу', rarity: 'legendary', cost: 900, fur: '#FDE047', ear: '#FEF08A', eye: '#991B1B', pattern: 'none', stripe: '', acc: 'king', desc: 'Правитель всей Кото-Академии!' },
    { id: 'dragon', name: 'Кото-Дракон', rarity: 'legendary', cost: 980, fur: '#34D399', ear: '#A7F3D0', eye: '#FACC15', pattern: 'scales', stripe: '', acc: 'dragon', desc: 'Легендарный хранитель мудрости.' },
    { id: 'angel', name: 'Ангелок', rarity: 'legendary', cost: 1050, fur: '#FFFBEB', ear: '#FDE68A', eye: '#38BDF8', pattern: 'glow', stripe: '', acc: 'halo', desc: 'Светлый котик с золотым нимбом.' },
    { id: 'diamond', name: 'Алмазный Кот', rarity: 'legendary', cost: 1120, fur: '#67E8F9', ear: '#CFFAFE', eye: '#1E3A8A', pattern: 'glow', stripe: '', acc: 'king', desc: 'Сияет ярче всех звёзд на небе!' },
    { id: 'galaxy', name: 'Галактический Золотой', rarity: 'legendary', cost: 1200, fur: '#F59E0B', ear: '#FEF08A', eye: '#4C1D95', pattern: 'galaxy', stripe: '', acc: 'galaxy', desc: 'Самый редкий котик во Вселенной!' }
];

let svgUid = 0;

export function renderCatSVG(catOrId, emotion) {
    const cat = typeof catOrId === 'string'
        ? (CATS.find(c => c.id === catOrId) || CATS[0])
        : (catOrId || CATS[0]);
    const emo = emotion || 'normal';
    const st = '#4A3B32';
    const uid = 'g' + (++svgUid);

    // Фон / крылья / плащ
    let back = '';
    if (cat.acc === 'hero') {
        back = `<path d="M18 72 L7 96 L93 96 L82 72 Z" fill="#EF4444" stroke="${st}" stroke-width="2.5" stroke-linejoin="round"/>`;
    } else if (cat.acc === 'king') {
        back = `<path d="M16 74 L9 96 L91 96 L84 74 Z" fill="#DC2626" stroke="${st}" stroke-width="2.5"/><path d="M22 76 Q50 86 78 76" fill="none" stroke="#FEF3C7" stroke-width="5" stroke-linecap="round"/>`;
    } else if (cat.acc === 'dragon') {
        back = `<path d="M18 60 L4 40 L10 72 Z M82 60 L96 40 L90 72 Z" fill="#059669" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>`;
    } else if (cat.pattern === 'galaxy' || cat.pattern === 'glow') {
        const c1 = cat.pattern === 'galaxy' ? '#FDE047' : '#67E8F9';
        const c2 = cat.pattern === 'galaxy' ? '#F59E0B' : '#06B6D4';
        back = `<defs><radialGradient id="${uid}"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="54" r="46" fill="url(#${uid})" opacity="0.55"/>`;
    }

    // Узоры на мордочке
    let pat = '';
    if (cat.pattern === 'stripes' || cat.pattern === 'tiger') {
        pat += `<path d="M44 26 V35 M50 25 V37 M56 26 V35" stroke="${cat.stripe}" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/>`;
        if (cat.pattern === 'tiger') {
            pat += `<path d="M19 50 L29 52 M19 58 L28 58 M81 50 L71 52 M81 58 L72 58" stroke="${cat.stripe}" stroke-width="3" stroke-linecap="round"/>`;
        }
    } else if (cat.pattern === 'tuxedo') {
        pat = `<path d="M35 76 Q50 66 65 76 Q50 85 35 76 Z" fill="#FFF" opacity="0.92"/>`;
    } else if (cat.pattern === 'calico') {
        pat = `<circle cx="31" cy="40" r="10" fill="#F97316" opacity="0.75"/><circle cx="69" cy="64" r="9" fill="#374151" opacity="0.7"/>`;
    } else if (cat.pattern === 'rainbow') {
        pat = `<path d="M34 29 Q50 20 66 29" fill="none" stroke="#F43F5E" stroke-width="3" stroke-linecap="round"/><path d="M37 33 Q50 25 63 33" fill="none" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/><path d="M40 37 Q50 31 60 37" fill="none" stroke="#38BDF8" stroke-width="2.5" stroke-linecap="round"/>`;
    } else if (cat.pattern === 'stars') {
        pat = `<circle cx="30" cy="40" r="2" fill="#FDE047"/><circle cx="70" cy="40" r="2.2" fill="#FDE047"/>`;
    } else if (cat.pattern === 'scales') {
        pat = `<path d="M42 30 Q46 35 50 30 Q54 35 58 30" fill="none" stroke="#047857" stroke-width="2.4" stroke-linecap="round"/>`;
    }

    // Глаза и рот по эмоции
    let eyes = '';
    let mouth = '';
    if (emo === 'happy') {
        eyes = `<path d="M32 52 Q38 44 44 52 M56 52 Q62 44 68 52" fill="none" stroke="${st}" stroke-width="3.2" stroke-linecap="round"/>`;
        mouth = `<path d="M41 61 Q50 70 59 61" fill="none" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/>`;
    } else if (emo === 'surprised') {
        eyes = `<circle cx="38" cy="51" r="6" fill="#FFF" stroke="${st}" stroke-width="2"/><circle cx="38" cy="51" r="3" fill="${cat.eye}"/><circle cx="62" cy="51" r="6" fill="#FFF" stroke="${st}" stroke-width="2"/><circle cx="62" cy="51" r="3" fill="${cat.eye}"/>`;
        mouth = `<circle cx="50" cy="65" r="3.8" fill="#F472B6" stroke="${st}" stroke-width="2"/>`;
    } else {
        eyes = `<circle cx="38" cy="51" r="4.8" fill="${cat.eye}"/><circle cx="39.6" cy="49.2" r="1.7" fill="#FFF"/><circle cx="62" cy="51" r="4.8" fill="${cat.eye}"/><circle cx="63.6" cy="49.2" r="1.7" fill="#FFF"/>`;
        mouth = `<path d="M42 61 Q46 66 50 61 Q54 66 58 61" fill="none" stroke="${st}" stroke-width="2.5" stroke-linecap="round"/>`;
    }

    // Аксессуары
    let acc = '';
    const A = cat.acc;
    if (A === 'scarf') {
        acc = `<path d="M27 77 Q50 87 73 77 L75 85 Q50 94 25 85 Z" fill="#EF4444" stroke="${st}" stroke-width="2"/><rect x="59" y="81" width="9" height="13" rx="3" fill="#EF4444" stroke="${st}" stroke-width="2"/>`;
    } else if (A === 'glasses') {
        acc = `<circle cx="38" cy="51" r="9.5" fill="rgba(255,255,255,0.28)" stroke="${st}" stroke-width="2.4"/><circle cx="62" cy="51" r="9.5" fill="rgba(255,255,255,0.28)" stroke="${st}" stroke-width="2.4"/><line x1="47.5" y1="51" x2="52.5" y2="51" stroke="${st}" stroke-width="2.4"/>`;
    } else if (A === 'bowtie') {
        acc = `<g transform="translate(50,84)"><path d="M0 0 L-11 -6 V6 Z M0 0 L11 -6 V6 Z" fill="#E11D48" stroke="${st}" stroke-width="1.8"/><circle r="3" fill="#FDA4AF" stroke="${st}" stroke-width="1.5"/></g>`;
    } else if (A === 'headphones') {
        acc = `<path d="M16 54 A34 34 0 0 1 84 54" fill="none" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round"/><rect x="10" y="45" width="10" height="19" rx="5" fill="#EC4899" stroke="${st}" stroke-width="2"/><rect x="80" y="45" width="10" height="19" rx="5" fill="#EC4899" stroke="${st}" stroke-width="2"/>`;
    } else if (A === 'pirate') {
        acc = `<line x1="24" y1="43" x2="72" y2="54" stroke="#1F2937" stroke-width="2.6"/><circle cx="38" cy="51" r="8" fill="#1F2937" stroke="${st}" stroke-width="2"/><path d="M22 32 Q50 12 78 32 L72 20 Q50 8 28 20 Z" fill="#1F2937" stroke="${st}" stroke-width="2.4"/><circle cx="50" cy="22" r="3" fill="#FDE047"/>`;
    } else if (A === 'flowers') {
        acc = `<circle cx="35" cy="28" r="6" fill="#F472B6" stroke="${st}" stroke-width="1.6"/><circle cx="50" cy="24" r="6.5" fill="#FB7185" stroke="${st}" stroke-width="1.6"/><circle cx="65" cy="28" r="6" fill="#F472B6" stroke="${st}" stroke-width="1.6"/><circle cx="35" cy="28" r="2" fill="#FEF08A"/><circle cx="50" cy="24" r="2.2" fill="#FEF08A"/><circle cx="65" cy="28" r="2" fill="#FEF08A"/>`;
    } else if (A === 'ninja') {
        acc = `<path d="M20 38 Q50 32 80 38 V45 Q50 39 20 45 Z" fill="#DC2626" stroke="${st}" stroke-width="2"/><rect x="43" y="34" width="14" height="8" rx="2" fill="#CBD5E1" stroke="${st}" stroke-width="1.6"/>`;
    } else if (A === 'wizard') {
        acc = `<path d="M22 33 Q50 26 78 33 Q50 39 22 33 Z" fill="#4C1D95" stroke="${st}" stroke-width="2.2"/><path d="M32 30 L52 4 L68 30 Z" fill="#5B21B6" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="51" cy="18" r="2.6" fill="#FDE047"/>`;
    } else if (A === 'astro') {
        acc = `<circle cx="50" cy="53" r="41" fill="rgba(186,230,253,0.22)" stroke="#38BDF8" stroke-width="3.5"/><path d="M24 34 Q32 24 44 22" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" opacity="0.85"/>`;
    } else if (A === 'cyber') {
        acc = `<rect x="24" y="45" width="52" height="12" rx="6" fill="rgba(34,211,238,0.45)" stroke="#06B6D4" stroke-width="2.6"/><line x1="30" y1="51" x2="70" y2="51" stroke="#A5F3FC" stroke-width="2" stroke-dasharray="6 4"/>`;
    } else if (A === 'hero') {
        acc = `<path d="M24 46 Q38 42 50 48 Q62 42 76 46 L74 56 Q62 59 50 53 Q38 59 26 56 Z" fill="#EF4444" stroke="${st}" stroke-width="2" opacity="0.9"/><circle cx="38" cy="51" r="3.6" fill="#FFF"/><circle cx="62" cy="51" r="3.6" fill="#FFF"/>`;
    } else if (A === 'king') {
        acc = `<path d="M34 28 L38 11 L50 20 L62 11 L66 28 Z" fill="#FACC15" stroke="${st}" stroke-width="2.3" stroke-linejoin="round"/><circle cx="50" cy="22" r="2.4" fill="#EF4444"/>`;
    } else if (A === 'dragon') {
        acc = `<path d="M34 29 L28 11 L42 25 Z M66 29 L72 11 L58 25 Z" fill="#FACC15" stroke="${st}" stroke-width="2.2" stroke-linejoin="round"/>`;
    } else if (A === 'halo') {
        acc = `<ellipse cx="50" cy="14" rx="18" ry="5" fill="none" stroke="#FACC15" stroke-width="3.5"/>`;
    } else if (A === 'unicorn') {
        acc = `<path d="M45 27 L50 5 L55 27 Z" fill="#FDE047" stroke="${st}" stroke-width="2" stroke-linejoin="round"/>`;
    } else if (A === 'galaxy') {
        acc = `<polygon points="50,9 52,15 58,15 53,19 55,25 50,21 45,25 47,19 42,15 48,15" fill="#FEF08A" stroke="${st}" stroke-width="1.5"/><circle cx="19" cy="24" r="3" fill="#FDE047"/><circle cx="82" cy="26" r="2.5" fill="#38BDF8"/>`;
    }

    return `<svg aria-hidden="true" viewBox="0 0 100 100" width="100%" height="100%">
        ${back}
        <path d="M22 45 L18 16 L42 30 Z" fill="${cat.fur}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M24 38 L22 22 L36 31 Z" fill="${cat.ear}"/>
        <path d="M78 45 L82 16 L58 30 Z" fill="${cat.fur}" stroke="${st}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M76 38 L78 22 L64 31 Z" fill="${cat.ear}"/>
        <ellipse cx="50" cy="55" rx="34" ry="30" fill="${cat.fur}" stroke="${st}" stroke-width="3"/>
        ${pat}
        <ellipse cx="29" cy="59" rx="5" ry="3" fill="#FDA4AF" opacity="0.65"/>
        <ellipse cx="71" cy="59" rx="5" ry="3" fill="#FDA4AF" opacity="0.65"/>
        <path d="M12 54 L25 56 M11 61 H25 M88 54 L75 56 M89 61 H75" stroke="${st}" stroke-width="2" stroke-linecap="round"/>
        <polygon points="46,56 54,56 50,60" fill="#F472B6" stroke="${st}" stroke-width="1.5" stroke-linejoin="round"/>
        ${eyes}${mouth}${acc}
    </svg>`;
}
