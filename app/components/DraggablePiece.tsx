import { useDraggable } from "@dnd-kit/core";
import { JigsawPiece } from "../types";

export function DraggablePiece({ piece }: { piece: JigsawPiece }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: piece.id,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    zIndex: 100,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        opacity: isDragging ? 0.5 : 1,
        touchAction: 'none',
      }}
      {...listeners}
      {...attributes}
      className="w-full h-full cursor-grab active:cursor-grabbing"
    >
      <img
        src={piece.src}
        alt={`Piece ${piece.id}`}
        className="w-full h-full pointer-events-none"
        style={{ imageRendering: 'pixelated' }}
        draggable={false}
      />
    </div>
  );
}