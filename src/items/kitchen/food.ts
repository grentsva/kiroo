export const FOODS = [
  { id: "strawberry", satiety: 5 },
  { id: "carrot", satiety: 8 },
  { id: "apple", satiety: 10 },
  { id: "banana", satiety: 12 },
  { id: "cheese", satiety: 12 },
  { id: "cupcake", satiety: 15 },
  { id: "fish", satiety: 20 },
  { id: "chicken", satiety: 20 },
] as const;
export type Food = (typeof FOODS)[number];
