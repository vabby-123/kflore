/**
 * General notes on each flower, shown on the product page. A product picks up the entries whose
 * keyword appears in its "Flower type", so arrangements added in the admin get them automatically.
 */
export interface FlowerNote {
  name: string;
  meaning: string;
  care: string;
}

const GUIDE: { match: RegExp; note: FlowerNote }[] = [
  {
    match: /\broses?\b/i,
    note: {
      name: "Roses",
      meaning: "Love and appreciation. Red speaks of romance, blush and pink of gratitude and admiration, ivory of new beginnings.",
      care: "Remove leaves below the water line and trim the stems every two days. A drooping rose often recovers after a fresh cut.",
    },
  },
  {
    match: /peon(y|ies)/i,
    note: {
      name: "Peonies",
      meaning: "Good fortune, prosperity and a happy marriage, with big ruffled blooms that open slowly.",
      care: "Give them plenty of water. Tight buds open faster at room temperature; keep them cool to make them last.",
    },
  },
  {
    match: /sunflowers?/i,
    note: {
      name: "Sunflowers",
      meaning: "Happiness, loyalty and optimism. A favourite for graduations and encouragement.",
      care: "Sunflowers drink a lot, so check the water daily and keep it clean.",
    },
  },
  {
    match: /tulips?/i,
    note: {
      name: "Tulips",
      meaning: "Perfect love and fresh starts.",
      care: "Use shallow, cool water. Tulips keep growing and bend towards light, so turn the vase now and then.",
    },
  },
  {
    match: /calla/i,
    note: {
      name: "Calla lilies",
      meaning: "Elegance, purity and devotion, popular at weddings and in sympathy flowers.",
      care: "Use only a few inches of water and handle the stems gently. Keep away from pets and children, as calla lilies are harmful if eaten.",
    },
  },
  {
    match: /(?<!calla )\blil(y|ies)\b/i,
    note: {
      name: "Lilies",
      meaning: "Peace, sympathy and renewal.",
      care: "Pinch off the orange pollen as buds open to avoid stains. Lilies are highly toxic to cats, so please do not send them to a home with a cat.",
    },
  },
  {
    match: /orchids?/i,
    note: {
      name: "Orchids",
      meaning: "Refinement, admiration and lasting strength.",
      care: "Keep away from air-conditioning draughts and mist lightly if the room is very dry.",
    },
  },
  {
    match: /ranunculus/i,
    note: {
      name: "Ranunculus",
      meaning: "Charm and attraction, with many fine layers of petals.",
      care: "Their stems are soft, so use shallow water and change it often.",
    },
  },
  {
    match: /lisianthus/i,
    note: {
      name: "Lisianthus",
      meaning: "Gratitude and appreciation, with soft ruffled petals similar to a garden rose.",
      care: "Remove faded blooms so the remaining buds can open.",
    },
  },
  {
    match: /hydrangeas?/i,
    note: {
      name: "Hydrangeas",
      meaning: "Heartfelt thanks and abundance.",
      care: "Hydrangeas need lots of water. If one wilts, recut the stem and soak the flower head in water for a short while.",
    },
  },
];

export function flowerNotes(flowerType?: string | null): FlowerNote[] {
  return flowerType ? GUIDE.filter((g) => g.match.test(flowerType)).map((g) => g.note) : [];
}
