import type {
  BookVolume,
  LibraryBook,
  ReadingBook,
  RecentBook,
  ShelfCollection,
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
  id: index + 1,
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

export const shelves: ShelfCollection[] = [
  {id: 's1', title: 'Cyberpunk Essentials', cover: 'https://picsum.photos/seed/cyber/400/600', count: 12},
  {id: 's2', title: 'Hard Sci-Fi', cover: 'https://picsum.photos/seed/hardsci/400/600', count: 8},
  {id: 's3', title: 'Space Opera', cover: 'https://picsum.photos/seed/space/400/600', count: 24},
  {id: 's4', title: 'Dystopian Futures', cover: 'https://picsum.photos/seed/dystopia/400/600', count: 15},
  {id: 's5', title: 'First Contact', cover: 'https://picsum.photos/seed/contact/400/600', count: 9},
  {id: 's6', title: 'Time Travel', cover: 'https://picsum.photos/seed/time/400/600', count: 18},
];

export const shelfBooks: LibraryBook[] = [
  {
    id: 'b1',
    title: 'Neuromancer',
    author: 'William Gibson',
    likes: '8.5k',
    views: '102k',
    cover: 'https://picsum.photos/seed/neuromancer/400/600',
    avatar: 'https://picsum.photos/seed/william/100/100',
    badge: 'PRO',
    description: 'The original cyberspace fever dream.',
  },
  {
    id: 'b2',
    title: 'Snow Crash',
    author: 'Neal Stephenson',
    likes: '4.3k',
    views: '55k',
    cover: 'https://picsum.photos/seed/snowcrash/400/600',
    avatar: 'https://picsum.photos/seed/neal/100/100',
    description: 'A fast, loud collision of satire, swords, and the Metaverse.',
  },
  {
    id: 'b3',
    title: 'Altered Carbon',
    author: 'Richard K. Morgan',
    likes: '4.9k',
    views: '58k',
    cover: 'https://picsum.photos/seed/carbon/400/600',
    avatar: 'https://picsum.photos/seed/richard/100/100',
    description: 'Bodies are replaceable; power is not.',
  },
  {
    id: 'b4',
    title: 'Do Androids Dream?',
    author: 'Philip K. Dick',
    likes: '5.8k',
    views: '66k',
    cover: 'https://picsum.photos/seed/androids/400/600',
    avatar: 'https://picsum.photos/seed/philip/100/100',
    badge: 'TEAM',
    description: 'A noir hunt through empathy, illusion, and synthetic life.',
  },
  {
    id: 'b5',
    title: 'The Matrix Drafts',
    author: 'Wachowskis',
    likes: '12k',
    views: '210k',
    cover: 'https://picsum.photos/seed/matrix/400/600',
    avatar: 'https://picsum.photos/seed/wach/100/100',
    badge: 'PRO',
    description: 'Concepts, scripts, and visual seeds behind a cyberpunk landmark.',
  },
  {
    id: 'b6',
    title: 'Ghost in the Shell',
    author: 'Shirow Masamune',
    likes: '9.1k',
    views: '88k',
    cover: 'https://picsum.photos/seed/ghost/400/600',
    avatar: 'https://picsum.photos/seed/shirow/100/100',
    description: 'Identity dissolves at the boundary between body and network.',
  },
];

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
