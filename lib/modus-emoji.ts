export interface EmojiEntry {
  char: string;
  name: string;
  keywords?: string;
}

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  entries: readonly EmojiEntry[];
}

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    id: "frequent",
    label: "Frequent",
    icon: "✨",
    entries: [
      { char: "✨", name: "sparkles", keywords: "magic shine star new" },
      { char: "📝", name: "memo", keywords: "note writing document" },
      { char: "🚀", name: "rocket", keywords: "launch ship start" },
      { char: "💡", name: "light bulb", keywords: "idea bright" },
      { char: "📌", name: "pushpin", keywords: "pin important" },
      { char: "🎯", name: "bullseye", keywords: "target goal focus" },
      { char: "🔥", name: "fire", keywords: "hot lit" },
      { char: "🌱", name: "seedling", keywords: "growth plant new" },
      { char: "📚", name: "books", keywords: "library reading study" },
      { char: "🗂️", name: "card index dividers", keywords: "organize files folders" },
      { char: "🧠", name: "brain", keywords: "mind think idea" },
      { char: "✅", name: "check mark", keywords: "done complete yes" },
      { char: "⭐", name: "star", keywords: "favorite rating" },
      { char: "🎨", name: "artist palette", keywords: "design art creative" },
      { char: "🧩", name: "puzzle piece", keywords: "piece problem solve" },
      { char: "💬", name: "speech balloon", keywords: "chat comment talk" },
    ],
  },
  {
    id: "smileys",
    label: "Smileys & People",
    icon: "😀",
    entries: [
      { char: "😀", name: "grinning face", keywords: "happy smile" },
      { char: "😃", name: "grinning face with big eyes", keywords: "happy joy" },
      { char: "😄", name: "grinning face with smiling eyes", keywords: "laugh happy" },
      { char: "😊", name: "smiling face with smiling eyes", keywords: "blush warm" },
      { char: "😍", name: "smiling face with heart-eyes", keywords: "love" },
      { char: "🥰", name: "smiling face with hearts", keywords: "love affection" },
      { char: "🤔", name: "thinking face", keywords: "hmm ponder" },
      { char: "🤓", name: "nerd face", keywords: "study geek" },
      { char: "😎", name: "smiling face with sunglasses", keywords: "cool" },
      { char: "🥳", name: "partying face", keywords: "celebrate birthday" },
      { char: "😴", name: "sleeping face", keywords: "tired zzz" },
      { char: "😌", name: "relieved face", keywords: "calm peaceful" },
      { char: "😅", name: "grinning face with sweat", keywords: "nervous laugh" },
      { char: "🙌", name: "raising hands", keywords: "celebrate yay" },
      { char: "👏", name: "clapping hands", keywords: "applause bravo" },
      { char: "👍", name: "thumbs up", keywords: "yes approve good" },
      { char: "👋", name: "waving hand", keywords: "hello hi bye" },
      { char: "🤝", name: "handshake", keywords: "deal agreement" },
      { char: "🙏", name: "folded hands", keywords: "thanks please" },
      { char: "💪", name: "flexed biceps", keywords: "strong power" },
      { char: "👨‍👩‍👧‍👦", name: "family", keywords: "people parents children" },
      { char: "🧑‍💻", name: "technologist", keywords: "developer coder tech" },
      { char: "👩‍🎨", name: "woman artist", keywords: "design art" },
    ],
  },
  {
    id: "nature",
    label: "Nature & Animals",
    icon: "🌿",
    entries: [
      { char: "🌿", name: "herb", keywords: "leaf plant nature" },
      { char: "🌱", name: "seedling", keywords: "growth sprout" },
      { char: "🌳", name: "deciduous tree", keywords: "forest wood" },
      { char: "🌲", name: "evergreen tree", keywords: "pine forest" },
      { char: "🌸", name: "cherry blossom", keywords: "flower spring" },
      { char: "🌻", name: "sunflower", keywords: "flower yellow" },
      { char: "🌙", name: "crescent moon", keywords: "night sleep" },
      { char: "☀️", name: "sun", keywords: "day sunny weather" },
      { char: "⛅", name: "sun behind cloud", keywords: "weather" },
      { char: "🌈", name: "rainbow", keywords: "color sky" },
      { char: "❄️", name: "snowflake", keywords: "winter cold" },
      { char: "🌊", name: "water wave", keywords: "ocean sea flow" },
      { char: "🦋", name: "butterfly", keywords: "nature insect" },
      { char: "🐝", name: "honeybee", keywords: "busy insect" },
      { char: "🐱", name: "cat face", keywords: "pet animal" },
      { char: "🐶", name: "dog face", keywords: "pet animal" },
      { char: "🦊", name: "fox", keywords: "animal clever" },
      { char: "🐢", name: "turtle", keywords: "slow animal" },
      { char: "🦉", name: "owl", keywords: "wise bird night" },
      { char: "🐉", name: "dragon", keywords: "fantasy" },
    ],
  },
  {
    id: "objects",
    label: "Work & Objects",
    icon: "💼",
    entries: [
      { char: "💼", name: "briefcase", keywords: "work job office" },
      { char: "📁", name: "file folder", keywords: "folder documents" },
      { char: "📂", name: "open file folder", keywords: "folder open" },
      { char: "📄", name: "page facing up", keywords: "document file" },
      { char: "📝", name: "memo", keywords: "note write" },
      { char: "📖", name: "open book", keywords: "read study book" },
      { char: "📓", name: "notebook", keywords: "journal notes" },
      { char: "✏️", name: "pencil", keywords: "write edit draw" },
      { char: "🖊️", name: "pen", keywords: "write sign" },
      { char: "🗓️", name: "spiral calendar", keywords: "date schedule plan" },
      { char: "⏰", name: "alarm clock", keywords: "time reminder" },
      { char: "🔑", name: "key", keywords: "access unlock" },
      { char: "🔒", name: "locked", keywords: "private secure" },
      { char: "🔍", name: "magnifying glass tilted left", keywords: "search find" },
      { char: "💻", name: "laptop", keywords: "computer code dev" },
      { char: "⌨️", name: "keyboard", keywords: "type code" },
      { char: "🎧", name: "headphone", keywords: "music audio listen" },
      { char: "📷", name: "camera", keywords: "photo picture" },
      { char: "🎬", name: "clapper board", keywords: "video film movie" },
      { char: "🗃️", name: "card file box", keywords: "archive database" },
    ],
  },
  {
    id: "food",
    label: "Food & Drink",
    icon: "☕",
    entries: [
      { char: "☕", name: "hot beverage", keywords: "coffee tea morning" },
      { char: "🍵", name: "teacup without handle", keywords: "tea matcha" },
      { char: "🍎", name: "red apple", keywords: "fruit healthy" },
      { char: "🍋", name: "lemon", keywords: "fruit sour" },
      { char: "🍓", name: "strawberry", keywords: "fruit berry" },
      { char: "🥑", name: "avocado", keywords: "food healthy" },
      { char: "🍕", name: "pizza", keywords: "food slice" },
      { char: "🍜", name: "steaming bowl", keywords: "noodles soup food" },
      { char: "🥐", name: "croissant", keywords: "bakery breakfast" },
      { char: "🍰", name: "shortcake", keywords: "dessert cake" },
      { char: "🍩", name: "doughnut", keywords: "dessert sweet" },
      { char: "🍪", name: "cookie", keywords: "snack sweet" },
      { char: "🧁", name: "cupcake", keywords: "dessert" },
      { char: "🥂", name: "clinking glasses", keywords: "cheers celebrate" },
    ],
  },
  {
    id: "travel",
    label: "Travel & Places",
    icon: "🏔️",
    entries: [
      { char: "🏔️", name: "snow-capped mountain", keywords: "mountain hike peak" },
      { char: "🏖️", name: "beach with umbrella", keywords: "vacation sand" },
      { char: "🏕️", name: "camping", keywords: "tent outdoors" },
      { char: "🌍", name: "globe showing Europe-Africa", keywords: "world travel earth" },
      { char: "🗺️", name: "world map", keywords: "map travel explore" },
      { char: "🧭", name: "compass", keywords: "direction navigate" },
      { char: "✈️", name: "airplane", keywords: "flight travel" },
      { char: "🚲", name: "bicycle", keywords: "bike ride" },
      { char: "🚂", name: "locomotive", keywords: "train travel" },
      { char: "🏠", name: "house", keywords: "home" },
      { char: "🏢", name: "office building", keywords: "work company" },
      { char: "🏛️", name: "classical building", keywords: "museum history" },
      { char: "🗼", name: "Tokyo tower", keywords: "city landmark" },
      { char: "⛵", name: "sailboat", keywords: "boat sea" },
    ],
  },
  {
    id: "symbols",
    label: "Symbols & Signs",
    icon: "🔮",
    entries: [
      { char: "🔮", name: "crystal ball", keywords: "future magic" },
      { char: "💎", name: "gem stone", keywords: "diamond valuable" },
      { char: "🏆", name: "trophy", keywords: "win award" },
      { char: "🥇", name: "first place medal", keywords: "gold win" },
      { char: "🎯", name: "bullseye", keywords: "goal target" },
      { char: "⚡", name: "high voltage", keywords: "fast energy power" },
      { char: "💫", name: "dizzy", keywords: "spark swirl" },
      { char: "❤️", name: "red heart", keywords: "love" },
      { char: "🧡", name: "orange heart", keywords: "love" },
      { char: "💜", name: "purple heart", keywords: "love" },
      { char: "💚", name: "green heart", keywords: "love" },
      { char: "🩵", name: "light blue heart", keywords: "love" },
      { char: "🔔", name: "bell", keywords: "notification alert" },
      { char: "📍", name: "round pushpin", keywords: "location place" },
      { char: "🔗", name: "link", keywords: "connection chain" },
      { char: "🛠️", name: "hammer and wrench", keywords: "tools build fix" },
      { char: "⚙️", name: "gear", keywords: "settings system" },
      { char: "🧪", name: "test tube", keywords: "science experiment" },
      { char: "🔬", name: "microscope", keywords: "research science" },
      { char: "🎵", name: "musical note", keywords: "music song" },
    ],
  },
];

export const RANDOM_EMOJI_POOL: readonly string[] = EMOJI_CATEGORIES.flatMap((c) =>
  c.entries.map((e) => e.char),
);

export function searchEmojiEntries(query: string): EmojiEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set<string>();
  const results: EmojiEntry[] = [];
  for (const category of EMOJI_CATEGORIES) {
    for (const entry of category.entries) {
      if (seen.has(entry.char)) continue;
      if (
        entry.name.toLowerCase().includes(q) ||
        entry.keywords?.toLowerCase().includes(q) ||
        entry.char.includes(q)
      ) {
        seen.add(entry.char);
        results.push(entry);
      }
    }
  }
  return results;
}
