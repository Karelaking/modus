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

const RECENT_EMOJIS_KEY = "modus:recent-emojis:v1";
const MAX_RECENT_EMOJIS = 24;

function splitGraphemes(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(seg.segment(trimmed), (part) => part.segment).filter(
      (g) => g.trim().length > 0,
    );
  }
  return trimmed.split(/\s+/).filter(Boolean);
}

function buildCategoryEntries(
  rawSpaceSeparated: string,
  named: readonly EmojiEntry[] = [],
): readonly EmojiEntry[] {
  const nameMap = new Map<string, EmojiEntry>();
  for (const entry of named) {
    nameMap.set(entry.char, entry);
  }
  const seen = new Set<string>();
  const out: EmojiEntry[] = [];

  for (const entry of named) {
    if (seen.has(entry.char)) continue;
    seen.add(entry.char);
    out.push(entry);
  }

  for (const token of rawSpaceSeparated.split(/\s+/)) {
    const char = token.trim();
    if (!char || seen.has(char)) continue;
    seen.add(char);
    out.push(nameMap.get(char) ?? { char, name: char });
  }

  return out;
}

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  {
    id: "smileys",
    label: "Smileys & People",
    icon: "😀",
    entries: buildCategoryEntries(
      "😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 🫠 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😏 😒 🙄 😬 😮‍💨 🤥 🫨 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 👋 🤚 🖐️ ✋ 🖖 🫱 🫲 🫳 🫴 🫷 🫸 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝️ 🫵 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🤝 🙏 ✍️ 💅 🤳 💪 🦵 🦶 👂 🦻 👃 🧠 🫀 🫁 🦷 🦴 👀 👁️ 👅 👄 🫦 👶 🧒 👦 👧 🧑 👱 👨 🧔 👩 🧓 👴 👵 🙍 🙎 🙅 🙆 💁 🙋 🧏 🙇 🤦 🤷 👮 🕵️ 💂 🥷 👷 🫅 🤴 👸 👳 👲 🧕 🤵 👰 🤰 🫃 🫄 🤱 👼 🎅 🤶 🦸 🦹 🧙 🧚 🧛 🧜 🧝 🧞 🧟 🧌 💆 💇 🚶 🧍 🧎 🏃 💃 🕺 🧖 🧗 🧘 🛀 🛌 🧑‍💻 👩‍💻 👨‍💻 👨‍🎨 👩‍🎨 🧑‍🎨 👩‍🚀 🧑‍🚀 👨‍🚀 👨‍🔬 👩‍🔬 🧑‍🏫 👨‍🎓 👩‍🎓 👨‍👩‍👧‍👦",
      [
        { char: "😀", name: "grinning face", keywords: "happy smile" },
        { char: "😃", name: "grinning face with big eyes", keywords: "happy joy" },
        { char: "😄", name: "grinning face with smiling eyes", keywords: "laugh happy" },
        { char: "😊", name: "smiling face with smiling eyes", keywords: "blush warm" },
        { char: "😍", name: "smiling face with heart-eyes", keywords: "love" },
        { char: "🥰", name: "smiling face with hearts", keywords: "love affection" },
        { char: "🤔", name: "thinking face", keywords: "hmm ponder idea" },
        { char: "🤓", name: "nerd face", keywords: "study geek" },
        { char: "😎", name: "smiling face with sunglasses", keywords: "cool" },
        { char: "🥳", name: "partying face", keywords: "celebrate birthday" },
        { char: "😴", name: "sleeping face", keywords: "tired zzz" },
        { char: "😌", name: "relieved face", keywords: "calm peaceful" },
        { char: "😅", name: "grinning face with sweat", keywords: "nervous laugh" },
        { char: "😂", name: "face with tears of joy", keywords: "lol laugh funny" },
        { char: "🤣", name: "rolling on the floor laughing", keywords: "rofl laugh" },
        { char: "🙃", name: "upside-down face", keywords: "silly sarcasm" },
        { char: "🫠", name: "melting face", keywords: "melt embarrassed" },
        { char: "🫡", name: "saluting face", keywords: "yes respect" },
        { char: "🫣", name: "face with peeking eye", keywords: "shy peek" },
        { char: "🤯", name: "exploding head", keywords: "mind blown shock" },
        { char: "🥹", name: "face holding back tears", keywords: "touched emotional" },
        { char: "🧠", name: "brain", keywords: "mind think idea" },
        { char: "👋", name: "waving hand", keywords: "hello hi bye" },
        { char: "👍", name: "thumbs up", keywords: "yes approve good" },
        { char: "🙌", name: "raising hands", keywords: "celebrate yay" },
        { char: "👏", name: "clapping hands", keywords: "applause bravo" },
        { char: "🤝", name: "handshake", keywords: "deal agreement" },
        { char: "🙏", name: "folded hands", keywords: "thanks please" },
        { char: "💪", name: "flexed biceps", keywords: "strong power gym" },
        { char: "🫶", name: "heart hands", keywords: "love appreciate" },
        { char: "🧑‍💻", name: "technologist", keywords: "developer coder tech" },
        { char: "👩‍🎨", name: "woman artist", keywords: "design art" },
        { char: "👨‍👩‍👧‍👦", name: "family", keywords: "people parents children" },
        { char: "👻", name: "ghost", keywords: "spooky halloween" },
        { char: "🤖", name: "robot", keywords: "ai bot tech" },
      ],
    ),
  },
  {
    id: "nature",
    label: "Animals & Nature",
    icon: "🌿",
    entries: buildCategoryEntries(
      "🐵 🐒 🦍 🦧 🐶 🐕 🦮 🐕‍🦺 🐩 🐺 🦊 🦝 🐱 🐈 🐈‍⬛ 🦁 🐯 🐅 🐆 🐴 🫎 🫏 🐎 🦄 🦓 🦌 🦬 🐮 🐂 🐃 🐄 🐷 🐖 🐗 🐽 🐏 🐑 🐐 🐪 🐫 🦙 🦒 🐘 🦣 🦏 🦛 🐭 🐁 🐀 🐹 🐰 🐇 🐿️ 🦫 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🦨 🦘 🦡 🐾 🦃 🐔 🐓 🐣 🐤 🐥 🐦 🐧 🕊️ 🦅 🦆 🦢 🦉 🦤 🪶 🦩 🦚 🦜 🪽 🐦‍⬛ 🪿 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦕 🦖 🐳 🐋 🐬 🦭 🐟 🐠 🐡 🦈 🐙 🐚 🪸 🪼 🐌 🦋 🐛 🐜 🐝 🪲 🐞 🦗 🪳 🕷️ 🕸️ 🦂 🦟 🪰 🪱 🦠 💐 🌸 💮 🪷 🏵️ 🌹 🥀 🌺 🌻 🌼 🌷 🪻 🌱 🪴 🌲 🌳 🌴 🌵 🌾 🌿 ☘️ 🍀 🍁 🍂 🍃 🪹 🪺 🍄 🌗 🌘 🌑 🌒 🌓 🌔 🌕 🌖 🌙 🌚 🌛 🌜 🌡️ ☀️ 🌝 🌞 🪐 ⭐ 🌟 🌠 🌌 ☁️ ⛅ ⛈️ 🌤️ 🌥️ 🌦️ 🌧️ 🌨️ 🌩️ 🌪️ 🌫️ 🌬️ 🌀 🌈 ☂️ ☔ ⚡ ❄️ ☃️ ⛄ ☄️ 🔥 💧 🌊",
      [
        { char: "🌿", name: "herb", keywords: "leaf plant nature" },
        { char: "🌱", name: "seedling", keywords: "growth sprout new" },
        { char: "🪴", name: "potted plant", keywords: "houseplant home" },
        { char: "🌳", name: "deciduous tree", keywords: "forest wood" },
        { char: "🌲", name: "evergreen tree", keywords: "pine forest" },
        { char: "🌸", name: "cherry blossom", keywords: "flower spring" },
        { char: "🌻", name: "sunflower", keywords: "flower yellow" },
        { char: "🍀", name: "four leaf clover", keywords: "luck green" },
        { char: "🍂", name: "fallen leaf", keywords: "autumn fall" },
        { char: "🌙", name: "crescent moon", keywords: "night sleep" },
        { char: "☀️", name: "sun", keywords: "day sunny weather" },
        { char: "🌈", name: "rainbow", keywords: "color sky" },
        { char: "🔥", name: "fire", keywords: "hot lit flame" },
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
        { char: "🦄", name: "unicorn", keywords: "magic horse" },
      ],
    ),
  },
  {
    id: "food",
    label: "Food & Drink",
    icon: "☕",
    entries: buildCategoryEntries(
      "🍇 🍈 🍉 🍊 🍋 🍌 🍍 🥭 🍎 🍏 🍐 🍑 🍒 🍓 🫐 🥝 🍅 🫒 🥥 🥑 🍆 🥔 🥕 🌽 🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🥜 🫘 🌰 🫚 🫛 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 🍙 🍚 🍛 🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🦀 🦞 🦐 🦑 🦪 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭 🍮 🍯 🍼 🥛 ☕ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 🫗 🥤 🧋 🧃 🧉 🧊 🥢 🍽️ 🍴 🥄",
      [
        { char: "☕", name: "hot beverage", keywords: "coffee tea morning" },
        { char: "🍵", name: "teacup without handle", keywords: "tea matcha" },
        { char: "🍎", name: "red apple", keywords: "fruit healthy" },
        { char: "🍋", name: "lemon", keywords: "fruit sour" },
        { char: "🍓", name: "strawberry", keywords: "fruit berry" },
        { char: "🥑", name: "avocado", keywords: "food healthy" },
        { char: "🍕", name: "pizza", keywords: "food slice" },
        { char: "🍔", name: "hamburger", keywords: "burger food" },
        { char: "🍜", name: "steaming bowl", keywords: "noodles soup ramen" },
        { char: "🍣", name: "sushi", keywords: "japanese food" },
        { char: "🥐", name: "croissant", keywords: "bakery breakfast" },
        { char: "🍰", name: "shortcake", keywords: "dessert cake" },
        { char: "🍩", name: "doughnut", keywords: "dessert sweet" },
        { char: "🍪", name: "cookie", keywords: "snack sweet" },
        { char: "🧁", name: "cupcake", keywords: "dessert" },
        { char: "🥂", name: "clinking glasses", keywords: "cheers celebrate" },
      ],
    ),
  },
  {
    id: "activities",
    label: "Activities",
    icon: "🎯",
    entries: buildCategoryEntries(
      "🎃 🎄 🎆 🎇 🧨 ✨ 🎈 🎉 🎊 🎋 🎍 🎎 🎏 🎐 🎑 🧧 🎀 🎁 🎗️ 🎟️ 🎫 🎖️ 🏆 🏅 🥇 🥈 🥉 ⚽ ⚾ 🥎 🏀 🏐 🏈 🏉 🎾 🥏 🎳 🏏 🏑 🏒 🥍 🏓 🏸 🥊 🥋 🥅 ⛳ ⛸️ 🎣 🤿 🎽 🎿 🛷 🥌 🎯 🪀 🪁 🔫 🎱 🔮 🪄 🎮 🕹️ 🎰 🎲 🧩 🧸 🪅 🪩 🪆 ♠️ ♥️ ♦️ ♣️ ♟️ 🃏 🀄 🎴 🎭 🖼️ 🎨 🧵 🪡 🧶  knots 🎵 🎶 🎙️ 🎚️ 🎛️ 🎤 🎧 📻 🎷 🪗 🎸 🎹 🎺 🎻 🪕 🥁 🪘 🪇 🪈",
      [
        { char: "✨", name: "sparkles", keywords: "magic shine star new" },
        { char: "🎯", name: "bullseye", keywords: "target goal focus" },
        { char: "🏆", name: "trophy", keywords: "win award" },
        { char: "🥇", name: "first place medal", keywords: "gold win" },
        { char: "🎉", name: "party popper", keywords: "celebrate confetti" },
        { char: "🎨", name: "artist palette", keywords: "design art creative" },
        { char: "🧩", name: "puzzle piece", keywords: "problem solve" },
        { char: "🎮", name: "video game", keywords: "gaming controller play" },
        { char: "🎲", name: "game die", keywords: "random board game" },
        { char: "♟️", name: "chess pawn", keywords: "strategy game" },
        { char: "🔮", name: "crystal ball", keywords: "future magic" },
        { char: "🎵", name: "musical note", keywords: "music song" },
        { char: "🎧", name: "headphone", keywords: "music audio listen" },
        { char: "🎤", name: "microphone", keywords: "podcast voice talk" },
        { char: "⚽", name: "soccer ball", keywords: "football sport" },
        { char: "🏀", name: "basketball", keywords: "sport game" },
      ],
    ).filter((e) => e.char !== "knots"),
  },
  {
    id: "travel",
    label: "Travel & Places",
    icon: "🚀",
    entries: buildCategoryEntries(
      "🌍 🌎 🌏 🌐 🗺️ 🗾 🧭 🏔️ ⛰️ 🌋 🗻 🏕️ 🏖️ 🏜️ 🏝️ 🏞️ 🏟️ 🏛️ 🏗️ 🧱 🪨 🪵 🛖 🏘️ 🏚️ 🏠 🏡 🏢 🏣 🏤 🏥 🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏯 🏰 💒 🗼 🗽 ⛪ 🕌 🛕 🕍 ⛩️ 🕋 ⛲ ⛺ 🌁 🌃 🏙️ 🌄 🌅 🌆 🌇 🌉 ♨️ 🎠 🛝 🎡 🎢 💈 🎪 🚂 🚃 🚄 🚅 🚆 🚇 🚈 🚉 🚊 🚝 🚞 🚋 🚌 🚍 🚎 🚐 🚑 🚒 🚓 🚔 🚕 🚖 🚗 🚘 🚙 🛻 🚚 🚛 🚜 🏎️ 🏍️ 🛵 🦽 🦼 🛺 🚲 🛴 🛹 🛼 🚏 🛣️ 🛤️ 🛢️ ⛽ 🛞 🚨 🚥 🚦 🛑 🚧 ⚓ 🛟 ⛵ 🛶 🚤 🛳️ ⛴️ 🛥️ 🚢 ✈️ 🛩️ 🛫 🛬 🪂 💺 🚁 🚟 🚠 🚡 🛰️ 🚀 🛸",
      [
        { char: "🚀", name: "rocket", keywords: "launch ship start fast" },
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
        { char: "🛸", name: "flying saucer", keywords: "ufo space alien" },
      ],
    ),
  },
  {
    id: "objects",
    label: "Objects",
    icon: "💡",
    entries: buildCategoryEntries(
      "⌚ 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🖲️ 🕹️ 🗜️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ ⏰ ⏱️ ⏲️ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 💸 💵 💴 💶 💷 🪙 💰 💳 💎 ⚖️ 🪜 🧰 🪛 🔧 🔨 ⚒️ 🛠️ ⛏️  carpentry 🪚 🔩 ⚙️ 🪤 🧱 ⛓️ 🧲 🔫 💣 🧨 🪓 🔪 🗡️ ⚔️ 🛡️ 🚬 ⚰️ 🪦 ⚱️ 🏺 🔮 📿 🧿 🪬 💈 ⚗️ 🔭 🔬 🕳️ 🩹 🩺 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🪠 🧺 🧻 🚽 🚰 🚿 🛁 🛀 🧼 🪥 RAZOR 🧽 🪣 🧴 🛎️ 🔑 🗝️ 🚪 🪑 🛋️ 🛏️ 🛌 🧸 🪆 🖼️ 🪞 🪟 🛍️ 🛒 🎁 🎈 🎀 🪄 🪅 🎊 🎉 ✉️ 📩 📨 📧 💌 📥 📤 📦 🏷️ 🪧 📪 📫 📬 📭 📮 📯 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 🗓️ 📆 📅 🗑️ 📇 🗃️ 🗳️ 🗄️ 📋 📁 📂 🗂️ 🗞️ 📰 📓 📔 📒 📕 📗 📘 📙 📚 📖 🔖 🧷 🔗 📎 🖇️ 📐 📏 🧮 📌 📍 ✂️ 🖊️ 🖋️ ✒️ 🖌️ 🖍️ 📝 ✏️ 🔍 🔎 🔏 🔐 🔒 🔓",
      [
        { char: "💡", name: "light bulb", keywords: "idea bright tip" },
        { char: "📝", name: "memo", keywords: "note writing document" },
        { char: "📌", name: "pushpin", keywords: "pin important" },
        { char: "📚", name: "books", keywords: "library reading study" },
        { char: "📖", name: "open book", keywords: "read study" },
        { char: "📓", name: "notebook", keywords: "journal notes" },
        { char: "🗂️", name: "card index dividers", keywords: "organize files folders" },
        { char: "📁", name: "file folder", keywords: "folder documents" },
        { char: "📂", name: "open file folder", keywords: "folder open" },
        { char: "📄", name: "page facing up", keywords: "document file" },
        { char: "✏️", name: "pencil", keywords: "write edit draw" },
        { char: "🖊️", name: "pen", keywords: "write sign" },
        { char: "🗓️", name: "spiral calendar", keywords: "date schedule plan" },
        { char: "⏰", name: "alarm clock", keywords: "time reminder" },
        { char: "🔑", name: "key", keywords: "access unlock" },
        { char: "🔒", name: "locked", keywords: "private secure" },
        { char: "🔍", name: "magnifying glass", keywords: "search find" },
        { char: "💻", name: "laptop", keywords: "computer code dev" },
        { char: "⌨️", name: "keyboard", keywords: "type code" },
        { char: "📷", name: "camera", keywords: "photo picture" },
        { char: "🎬", name: "clapper board", keywords: "video film movie" },
        { char: "🗃️", name: "card file box", keywords: "archive database" },
        { char: "📊", name: "bar chart", keywords: "stats analytics graph" },
        { char: "📈", name: "chart increasing", keywords: "growth metrics" },
        { char: "💎", name: "gem stone", keywords: "diamond valuable" },
        { char: "🛠️", name: "hammer and wrench", keywords: "tools build fix" },
        { char: "⚙️", name: "gear", keywords: "settings system" },
        { char: "🧪", name: "test tube", keywords: "science experiment" },
        { char: "🔬", name: "microscope", keywords: "research science" },
        { char: "🔗", name: "link", keywords: "connection chain url" },
        { char: "🔔", name: "bell", keywords: "notification alert" },
        { char: "📍", name: "round pushpin", keywords: "location place" },
      ],
    ).filter((e) => e.char !== "carpentry" && e.char !== "RAZOR"),
  },
  {
    id: "symbols",
    label: "Symbols",
    icon: "❤️",
    entries: buildCategoryEntries(
      "❤️ 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 🩷 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ 🪯 ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ 祝 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 WC ♿ 🅿️ 🛗 🈳 🈂️ 🛂 🛃 🛄 🛅 🚹 🚺 BABY ⚧️ 🚻 🚮 🎦 📶 🛜 ℹ️ 🔤 🔡 🔠 🆖 🆗 🆙 🆒 🆕 🆓 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢 #️⃣ *️⃣ ⏏️ ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ◀️ 🔼 🔽 ➡️ ⬅️ ⬆️ ⬇️ ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ ↪️ ↩️ ⤴️ ⤵️ 🔀 🔁 🔂 🔄 🔃 🎵 🎶 ➕ ➖ ➗ ✖️ 🟰 ♾️ 💲 💱 ™️ ©️ ®️ 〰️ CURLY ➰ ➿ 🔚 BACK 🔛 TOP 🔜 ✔️ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🟫 💬 💭 🗯️ ♠️ ♣️ ♥️ ♦️ 🃏 🎴 🀄",
      [
        { char: "❤️", name: "red heart", keywords: "love" },
        { char: "🧡", name: "orange heart", keywords: "love" },
        { char: "💛", name: "yellow heart", keywords: "love" },
        { char: "💚", name: "green heart", keywords: "love" },
        { char: "💙", name: "blue heart", keywords: "love" },
        { char: "🩵", name: "light blue heart", keywords: "love" },
        { char: "💜", name: "purple heart", keywords: "love" },
        { char: "🩷", name: "pink heart", keywords: "love" },
        { char: "✅", name: "check mark", keywords: "done complete yes" },
        { char: "⭐", name: "star", keywords: "favorite rating" },
        { char: "⚡", name: "high voltage", keywords: "fast energy power" },
        { char: "💫", name: "dizzy", keywords: "spark swirl" },
        { char: "💯", name: "hundred points", keywords: "100 score perfect" },
        { char: "⚠️", name: "warning", keywords: "caution alert" },
        { char: "♻️", name: "recycling symbol", keywords: "reuse eco" },
        { char: "♾️", name: "infinity", keywords: "forever loop" },
        { char: "💬", name: "speech balloon", keywords: "chat comment talk" },
        { char: "💭", name: "thought balloon", keywords: "think idea" },
        { char: "🆕", name: "new", keywords: "fresh" },
        { char: "🔴", name: "red circle", keywords: "dot status" },
        { char: "🟢", name: "green circle", keywords: "dot online done" },
        { char: "🔵", name: "blue circle", keywords: "dot info" },
        { char: "🟣", name: "purple circle", keywords: "dot" },
        { char: "🟡", name: "yellow circle", keywords: "dot pending" },
      ],
    ).filter((e) => !["WC", "BABY", "CURLY", "BACK", "TOP", "祝"].includes(e.char)),
  },
  {
    id: "flags",
    label: "Flags",
    icon: "🚩",
    entries: buildCategoryEntries(
      "🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️ 🇺🇸 🇬🇧 🇨🇦 🇦🇺 🇳🇿 🇮🇪 🇮🇳 🇵🇰 🇧🇩 🇱🇰 🇳🇵 🇯🇵 🇰🇷 🇨🇳 🇹🇼 🇭🇰 🇸🇬 🇲🇾 🇹🇭 🇻🇳 🇮🇩 🇵🇭 🇫🇷 🇩🇪 🇮🇹 🇪🇸 🇵🇹 🇳🇱 🇧🇪 🇨🇭 🇦🇹 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇮🇸 🇵🇱 🇨🇿 🇭🇺 🇬🇷 🇹🇷 🇷🇺 🇺🇦 🇧🇷 🇲🇽 🇦🇷 🇨🇱 🇨🇴 🇵🇪 🇿🇦 🇪🇬 🇳🇬 🇰🇪 🇲🇦 🇦🇪 🇸🇦 🇮🇱 🇶🇦",
      [
        { char: "🇮🇳", name: "India", keywords: "flag in" },
        { char: "🇺🇸", name: "United States", keywords: "flag us usa" },
        { char: "🇬🇧", name: "United Kingdom", keywords: "flag uk gb" },
        { char: "🇨🇦", name: "Canada", keywords: "flag ca" },
        { char: "🇦🇺", name: "Australia", keywords: "flag au" },
        { char: "🇯🇵", name: "Japan", keywords: "flag jp" },
        { char: "🇰🇷", name: "South Korea", keywords: "flag kr" },
        { char: "🇩🇪", name: "Germany", keywords: "flag de" },
        { char: "🇫🇷", name: "France", keywords: "flag fr" },
        { char: "🇪🇸", name: "Spain", keywords: "flag es" },
        { char: "🇧🇷", name: "Brazil", keywords: "flag br" },
        { char: "🏳️‍🌈", name: "rainbow flag", keywords: "pride" },
        { char: "🚩", name: "triangular flag", keywords: "milestone mark" },
        { char: "🏁", name: "chequered flag", keywords: "finish done race" },
      ],
    ),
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

const EMOJI_LIKE_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}/u;

/**
 * Returns true when a user entered or pasted one or more native system emojis
 * (with no plain ASCII letters/digits mixed in), so the picker can apply it immediately.
 */
export function isPureEmojiInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/[A-Za-z0-9]/.test(trimmed)) return false;
  return EMOJI_LIKE_RE.test(trimmed);
}

/**
 * Returns the first grapheme cluster from a native emoji string (preserving ZWJ, flags, and skin tones).
 */
export function extractFirstEmojiGrapheme(raw: string): string | null {
  const graphemes = splitGraphemes(raw);
  return graphemes[0] ?? null;
}

export function readRecentEmojis(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .slice(0, MAX_RECENT_EMOJIS);
  } catch {
    return [];
  }
}

export function recordRecentEmoji(emoji: string): string[] {
  const clean = emoji.trim();
  if (!clean) return readRecentEmojis();
  const next = [clean, ...readRecentEmojis().filter((item) => item !== clean)].slice(
    0,
    MAX_RECENT_EMOJIS,
  );
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }
  return next;
}
