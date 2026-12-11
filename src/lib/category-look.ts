/**
 * Ангиллын хуудасны харагдах байдал — эможи ба зөөлөн өнгө.
 * Санд `emoji` хоосон тул энд slug-аар өгнө (сан дахь утга давуу).
 */
const LOOK: Record<string, { emoji: string; tint: string; deco: string[] }> = {
  nuhash: { emoji: "🍅", tint: "#fde8e4", deco: ["🍅", "🥕", "🫑"] },
  darshil: { emoji: "🥒", tint: "#e8f3d9", deco: ["🥒", "🌶️", "🧄"] },
  chanamal: { emoji: "🍓", tint: "#fde4ea", deco: ["🍓", "🫐", "🍒"] },
  compote: { emoji: "🍑", tint: "#fdeedd", deco: ["🍑", "🍐", "🍒"] },
  amtlagch: { emoji: "🌶️", tint: "#fde6d8", deco: ["🌶️", "🧄", "🧅"] },
  honey: { emoji: "🍯", tint: "#fdf2cf", deco: ["🍯", "🐝", "🌼"] },
  shuus: { emoji: "🧃", tint: "#fde9d6", deco: ["🧃", "🥕", "🍎"] },
  "shinekhen-jims": { emoji: "🍎", tint: "#fdeae9", deco: ["🍎", "🍏", "🧺"] },
};
const DEFAULT = { emoji: "🫙", tint: "#f5efe3", deco: ["🫙", "🥕", "🍎"] };

export function categoryLook(slug: string, dbEmoji?: string | null) {
  const l = LOOK[slug] ?? DEFAULT;
  return { ...l, emoji: dbEmoji?.trim() || l.emoji };
}
