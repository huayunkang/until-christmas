export interface SavedWish {
  id: string;
  text: string;
  author: string;
  createdAt: string; // Beijing YYYY.MM.DD
  angle: number; // radians around tree
  heightNorm: number; // 0.18 .. 0.84
  hueShift: number; // subtle warm gold/champagne/rose tint
}

const STORAGE_KEY = 'until-christmas-wishes-v1';

export class WishStore {
  private wishes: SavedWish[] = [];

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this.wishes = [];
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.wishes = parsed.filter(
          (w): w is SavedWish =>
            typeof w === 'object' &&
            w !== null &&
            typeof w.id === 'string' &&
            typeof w.text === 'string' &&
            typeof w.angle === 'number' &&
            typeof w.heightNorm === 'number'
        );
      }
    } catch {
      this.wishes = [];
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.wishes));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  public getAll(): SavedWish[] {
    return [...this.wishes];
  }

  public add(text: string, author: string, createdAt: string): SavedWish {
    // Golden-angle spacing so user wishes distribute gracefully around the tree
    const idx = this.wishes.length;
    const goldenAngle = 2.399963229728653;
    const angle = (idx * goldenAngle + 0.65) % (Math.PI * 2);
    const heightNorm = 0.24 + ((idx * 0.23) % 0.56);
    const wish: SavedWish = {
      id: `wish_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text: text.trim().slice(0, 120),
      author: author.trim().slice(0, 24),
      createdAt,
      angle,
      heightNorm,
      hueShift: (idx % 3) * 0.08
    };
    this.wishes.push(wish);
    this.save();
    return wish;
  }

  public remove(id: string): boolean {
    const before = this.wishes.length;
    this.wishes = this.wishes.filter((w) => w.id !== id);
    if (this.wishes.length !== before) {
      this.save();
      return true;
    }
    return false;
  }
}
