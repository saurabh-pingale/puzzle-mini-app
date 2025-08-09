export type EdgeType = 'flat' | 'tab' | 'blank';

export interface Piece {
  id: number;
  src: string;
}

export interface JigsawPiece extends Piece {
  top: EdgeType;
  right: EdgeType;
  bottom: EdgeType;
  left: EdgeType;
}

export interface DroppedItem {
  id: number;
  origin: 'unplaced' | number;
}

export enum ItemTypes {
  PIECE = 'piece',
}

export interface PuzzleState {
  boardSlots: (JigsawPiece | null)[];
  unplacedPieces: JigsawPiece[];
}

export type PuzzleAction =
  | { type: 'DROP_PIECE'; payload: { targetSlotId: number; sourceSlotId: number } }
  | { type: 'RESET_PUZZLE' };