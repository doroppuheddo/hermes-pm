import { ItemDefinition } from '../types';

export const ITEMS: Record<string, ItemDefinition> = {
  ember_orb: {
    id: 'ember_orb',
    name: 'CAPTURE ORB',
    category: 'BALL',
    price: 200,
    catchMultiplier: 1.0,
    description: 'Standard orb for catching wild monsters.',
  },
  great_orb: {
    id: 'great_orb',
    name: 'ULTRA ORB',
    category: 'BALL',
    price: 500,
    catchMultiplier: 1.65,
    description: 'High-grade orb with higher catch rate.',
  },
  potion: {
    id: 'potion',
    name: 'POTION',
    category: 'HEAL',
    price: 250,
    healAmount: 25,
    description: 'Restores 25 HP to one monster.',
  },
  super_potion: {
    id: 'super_potion',
    name: 'SUPER POTION',
    category: 'HEAL',
    price: 600,
    healAmount: 60,
    description: 'Restores 60 HP to one monster.',
  },
  cure_herb: {
    id: 'cure_herb',
    name: 'FULL HERB',
    category: 'STATUS',
    price: 300,
    curesStatus: 'ALL',
    description: 'Cures Burn, Poison, or Paralysis.',
  },
};
