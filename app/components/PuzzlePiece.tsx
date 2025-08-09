'use client';

import { useRef } from 'react';
import { useDrag } from 'react-dnd';
import { ItemTypes, JigsawPiece } from '../types';

interface PuzzlePieceProps {
  piece: JigsawPiece;
  origin: 'unplaced' | number;
}

export default function PuzzlePiece({ piece, origin }: PuzzlePieceProps) {
  const ref = useRef<HTMLDivElement>(null);

  const [{ isDragging }, drag] = useDrag(() => ({
    type: ItemTypes.PIECE,
    item: () => ({ id: piece.id, origin }),
    collect: (monitor) => ({
      isDragging: !!monitor.isDragging(),
    }),
    options: {
      dropEffect: 'move',
    },
  }), [piece.id, origin]);

  drag(ref);

  return (
    <div
      ref={ref}
      style={{
        opacity: isDragging ? 0.5 : 1,
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className="w-full h-full cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow"
      onTouchStart={(e) => {
        e.preventDefault();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
    >
      <img
        src={piece.src}
        alt={`Piece ${piece.id}`}
        className="w-full h-full pointer-events-none"
        style={{ 
          imageRendering: 'pixelated',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
        draggable={false}
      />
    </div>
  );
}