export interface GoldPiece {
  id: string;
  weight: number;
  purity: number;
  note: string;
  createdAt: number;
}

export type DecimalPrecision = 2 | 3;

export type SortOrder = 'asc' | 'desc';

export interface GoldSummary {
  count: number;
  totalWeight: number;
  totalWeight750: number;
  avgPurity: number;
  totalDiff: number;
}

export type UndoSnapshot =
  | { kind: 'delete'; piece: GoldPiece; index: number }
  | { kind: 'clear'; pieces: GoldPiece[] };
