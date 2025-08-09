'use client';

import { useState, useMemo, useEffect, useReducer } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragOverlay,
  closestCenter,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import { usePrivy, useWallets } from '@privy-io/react-auth';
import { useWriteContract } from 'wagmi';
import Confetti from 'react-confetti';
import { PuzzleSlot } from './PuzzleSlot';
import { JigsawPiece, EdgeType, PuzzleState, PuzzleAction } from '../types';
import { ensureBaseSepolia } from '@/lib/ensureBaseSepolia';

const GRID_SIZE = 3;
const PIECE_COUNT = GRID_SIZE * GRID_SIZE;
const PIECE_SIZE = 80;

const preLoadImages = () => {
  const images = [];
  for (let i = 1; i <= PIECE_COUNT; i++) {
    const img = new Image();
    img.src = `/puzzle/piece-${i}.png`;
    images.push(img);
  }
  return images;
}

const createShuffledPieces = (): JigsawPiece[] => {
  const pieces = Array.from({ length: PIECE_COUNT }, (_, i) => {
    const logicalId = i + 1;
    const row = Math.floor(i / GRID_SIZE);
    const col = i % GRID_SIZE;
    const transposedSrcId = col * GRID_SIZE + row + 1;
    
    return {
      id: logicalId,
      src: `/puzzle/piece-${transposedSrcId}.png`,
      top: (row === 0 ? 'flat' : (i % 2 === 0 ? 'tab' : 'blank')) as EdgeType,
      right: (col === GRID_SIZE - 1 ? 'flat' : ((i + 1) % 3 === 0 ? 'tab' : 'blank')) as EdgeType,
      bottom: (row === GRID_SIZE - 1 ? 'flat' : (i % 2 === 0 ? 'blank' : 'tab')) as EdgeType,
      left: (col === 0 ? 'flat' : (i % 3 === 0 ? 'tab' : 'blank')) as EdgeType,
    };
  });

  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  return pieces;
};

const initialState: PuzzleState = {
  boardSlots: Array(PIECE_COUNT).fill(null),
  unplacedPieces: [],
};

function puzzleReducer(state: PuzzleState, action: PuzzleAction): PuzzleState {
  switch (action.type) {
    case 'DROP_PIECE': {
      const { targetSlotId, sourceSlotId } = action.payload;
      const newBoard = [...state.boardSlots];
      
      const sourceIndex = newBoard.findIndex(p => p?.id === sourceSlotId);
      const targetIndex = targetSlotId - 1;

      if (sourceIndex === -1 || targetIndex < 0 || targetIndex >= newBoard.length) {
        return state;
      }

      const sourcePiece = newBoard[sourceIndex];
      const targetPiece = newBoard[targetIndex];

      newBoard[targetIndex] = sourcePiece;
      newBoard[sourceIndex] = targetPiece;

      return { ...state, boardSlots: newBoard };
    }
    case 'RESET_PUZZLE': {
      return {
        boardSlots: createShuffledPieces(),
        unplacedPieces: [],
      };
    }
    default:
      throw new Error('Unhandled action type');
  }
}

export default function PuzzleGame() {
  const [screen, setScreen] = useState('preview');
  const [isComplete, setIsComplete] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [activePiece, setActivePiece] = useState<JigsawPiece | null>(null);

  const [puzzleState, dispatch] = useReducer(puzzleReducer, initialState);

  const { login, sendTransaction } = usePrivy();
  const { wallets } = useWallets();
  const { isSuccess } = useWriteContract();
  const { boardSlots } = puzzleState;

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  useEffect(() => {
    if (screen === 'puzzle') {
      preLoadImages();
      dispatch({ type: 'RESET_PUZZLE' });
      setIsComplete(false);
    }
  }, [screen]);

  const puzzleBoard = useMemo(() => Array.from({ length: PIECE_COUNT }, (_, i) => i + 1), []);

  const handleDragStart = (event: DragStartEvent) => {
    const piece = boardSlots.find(p => p?.id === event.active.id);
    if (piece) {
      setActivePiece(piece);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActivePiece(null);
    const { active, over } = event;

    if (!over) {
      return;
    }
    
    const sourcePieceId = active.id as number;
    const targetSlotId = over.id as number;

    const sourceSlotIndex = boardSlots.findIndex(p => p?.id === sourcePieceId);
    if (sourceSlotIndex === -1) {
        return;
    }
  
    const sourceSlotId = sourceSlotIndex + 1;
    if (sourceSlotId === targetSlotId) {
      return;
    }

    dispatch({
      type: 'DROP_PIECE',
      payload: { sourceSlotId: sourcePieceId, targetSlotId },
    });
  };
  
  const handleDragCancel = () => {
      setActivePiece(null);
  }

  const checkCompletion = () => {
    console.log('Checking board state. Piece IDs are:', boardSlots.map(p => p ? p.id : null));
    const isSolved = boardSlots.every((piece, index) => piece?.id === index + 1);

    if (isSolved) {
      setIsComplete(true);
      setTimeout(() => setScreen('congrats'), 500);
    } else {
      alert('Not quite right, keep trying!');
    }
  };

  const handleMintReward = async () => {
    console.log("Preparing mint transaction for Farcaster wallet...");
    setIsClaiming(true);
    try {
      const activeWallet = wallets.find((wallet) => wallet.walletClientType !== 'privy') || wallets[0];
      if (!activeWallet) {
        login();
        setIsClaiming(false);
        return;
      }

      const provider = await activeWallet.getEthereumProvider();
      const isOnBaseSepolia = await ensureBaseSepolia(provider);
      if (!isOnBaseSepolia) {
        setIsClaiming(false);
        return;
      }

      const userAddress = activeWallet.address;
      console.log(`Preparing mint transaction for address: ${userAddress}`);

      const res = await fetch("/api/mint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ untrustedData: { address: userAddress } }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`API Error: ${errorText}`);
      }

      const txData = await res.json();
      console.log("Transaction data received:", txData);

      const { hash } = await sendTransaction(txData.params[0], { address: activeWallet.address });

      console.log('Transaction successful!', { hash });
      alert(`NFT Minted Successfully! Tx: ${hash}`);

    } catch (err: unknown) {
      console.error("Minting failed:", err);
      if (err instanceof Error) {
        alert(`An error occurred during minting: ${err.message}`);
      } else {
        alert('An unknown error occurred during minting.');
      }
    } finally {
      setIsClaiming(false);
    }
  };

  const handlePlayAgain = () => {
    setScreen('puzzle');
  };

  if (screen === 'preview') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4 text-center">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-3">Jigsaw Puzzle Challenge</h1>
          <p className="text-gray-600 mb-6">Complete the puzzle to win an exclusive NFT!</p>
          <img 
            src="/puzzle/preview.png" 
            alt="Puzzle Preview" 
            className="w-full h-auto mb-6 rounded-lg border-2 border-gray-200"
          />
          <button 
            onClick={() => setScreen('puzzle')} 
            className="w-full py-3 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium transition-colors"
          >
            Start Puzzle
          </button>
        </div>
      </div>
    );
  }

  if (screen === 'puzzle') {
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div className="flex flex-col min-h-screen bg-gray-100 p-4">
          <div className="flex flex-col items-center w-full max-w-md mx-auto">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Place the pieces here</h2>
            <div
              className="grid bg-white rounded-xl shadow-md mb-6 overflow-hidden"
              style={{
                gridTemplateColumns: `repeat(${GRID_SIZE}, ${PIECE_SIZE}px)`,
                gridTemplateRows: `repeat(${GRID_SIZE}, ${PIECE_SIZE}px)`,
                gap: '0px'
              }}
            >
              {puzzleBoard.map((slotId, index) => (
                <PuzzleSlot
                  key={slotId}
                  slotId={slotId}
                  placedPiece={boardSlots[index]}
                  pieceSize={PIECE_SIZE}
                />
              ))}
            </div>
            <button 
              onClick={checkCompletion} 
              className="mt-6 w-full py-3 bg-green-500 hover:bg-green-600 rounded-lg text-white font-semibold transition-colors"
            >
              Check My Puzzle
            </button>
          </div>
        </div>
        <DragOverlay>
            {activePiece ? (
                <div style={{ width: PIECE_SIZE, height: PIECE_SIZE}}>
                    <img
                        src={activePiece.src}
                        alt={`Piece ${activePiece.id}`}
                        className="w-full h-full"
                        style={{ imageRendering: 'pixelated' }}
                    />
                </div>
            ) : null}
        </DragOverlay>
      </DndContext>
    );
  }

  if (screen === 'congrats') {
    const buttonText = isSuccess ? 'NFT Minted!' : 'Claim Your NFT Reward';
    return (
      <div className="relative flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-500 to-purple-600 text-white p-6 text-center overflow-hidden">
        {isComplete && <Confetti />}
        <div className="max-w-md w-full bg-white/10 backdrop-blur-sm rounded-2xl p-6 z-10">
          <h1 className="text-3xl font-bold mb-3">🎉 Congratulations! 🎉</h1>
          <p className="text-lg mb-6">You solved the puzzle!</p>
          <img 
            src="/puzzle/complete.png" 
            alt="Puzzle Solved" 
            className="w-full h-auto mb-6 rounded-lg border-2 border-white/20"
          />
          <div className="flex flex-col gap-3">
            <button
              onClick={handleMintReward}
              disabled={isClaiming || isSuccess}
              className="w-full py-3 bg-yellow-400 hover:bg-yellow-500 text-gray-900 rounded-lg font-bold disabled:bg-gray-400 disabled:text-gray-600 transition-colors flex justify-center items-center"
            >
              {isClaiming ? (
                <svg className="animate-spin h-5 w-5 text-gray-800" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                buttonText
              )}
            </button>
            <button
              onClick={handlePlayAgain}
              className="w-full py-3 bg-white/20 hover:bg-white/30 rounded-lg font-medium transition-colors"
            >
              Play Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}