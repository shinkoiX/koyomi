import type {
  BookVolume,
  ReadingBook,
  RecentBook,
  TocChapter,
} from '../models/types';

const chapterNames = [
  'The Oubliette',
  'The Flamboyant',
  'The Ray',
  'The Thief',
  'The Detective',
  'The Prison',
  'The Escape',
  'The City',
  'The Mind',
  'The Quantum',
  'The End',
];

export const mockToc: TocChapter[] = Array.from({length: 24}, (_, index) => ({
  id: String(index + 1),
  title: `Chapter ${index + 1}: ${chapterNames[index % chapterNames.length]}`,
  isActive: index === 0,
}));

export const currentlyReading: ReadingBook = {
  id: '1',
  title: 'The Quantum Thief',
  author: 'Hannu Rajaniemi',
  progress: 68,
  chapter: 'Chapter 12: The Oubliette',
  lastRead: '2 hours ago',
  cover: 'https://picsum.photos/seed/quantum/400/600',
  description:
    'A post-human heist novel set in a future solar system full of memory theft, identity games, and impossible cities.',
};

export const recentlyAdded: RecentBook[] = [
  {
    id: '6',
    title: 'Hyperion',
    author: 'Dan Simmons',
    added: 'Yesterday',
    cover: 'https://picsum.photos/seed/hyperion/100/150',
    description: 'Pilgrims travel toward a monster and a mystery.',
  },
  {
    id: '7',
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    added: '3 days ago',
    cover: 'https://picsum.photos/seed/ursula/100/150',
    description: 'A political and emotional classic about gender and exile.',
  },
  {
    id: '8',
    title: 'Do Androids Dream of Electric Sheep?',
    author: 'Philip K. Dick',
    added: '1 week ago',
    cover: 'https://picsum.photos/seed/androids/100/150',
    description: 'A fragile future haunted by extinction and imitation.',
  },
];

export const mockChapter = [
  'The sky above the port was the color of television, tuned to a dead channel.',
  '"It is not like I am using," Case heard someone say through the crowd.',
  'Ratz was tending bar, his prosthetic arm jerking as he filled a tray of glasses.',
  'Case shrugged. The girl to his right giggled and nudged him.',
  'In an age of affordable beauty, there was something heraldic about Ratz’s lack of it.',
  '"You are too much the artiste, Herr Case," Ratz grunted.',
  'Case took a sip of his beer. "Somebody has to be," he said.',
];

export const bookVolumes: BookVolume[] = [
  {id: 'v1', title: 'Volume 1: The Awakening', cover: 'https://picsum.photos/seed/v1/400/600', chapters: 24, progress: 100},
  {id: 'v2', title: 'Volume 2: The Rebellion', cover: 'https://picsum.photos/seed/v2/400/600', chapters: 28, progress: 45},
  {id: 'v3', title: 'Volume 3: The Empire', cover: 'https://picsum.photos/seed/v3/400/600', chapters: 32, progress: 0},
  {id: 'v4', title: 'Volume 4: The Fall', cover: 'https://picsum.photos/seed/v4/400/600', chapters: 20, progress: 0},
  {id: 'v5', title: 'Volume 5: Rebirth', cover: 'https://picsum.photos/seed/v5/400/600', chapters: 25, progress: 0},
];
