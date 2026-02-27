import React, { useState, useEffect, useCallback } from 'react';
import { Play, RotateCcw, Info, Settings2, Wand2, CheckCircle2, PenTool, EyeOff } from 'lucide-react';

type CellValue = number | null;
type EdgeState = 0 | 1 | -1; // 0: empty, 1: line, -1: cross

// Mode: 'solve' (user inputs numbers, app solves) or 'play' (app generates puzzle, user plays)
type AppMode = 'solve' | 'play';
type Difficulty = 'easy' | 'medium' | 'hard';

function solveSlitherlink(grid: CellValue[][], R: number, C: number, countOnly = false, maxSteps = 100000): number[] | number | null {
  const H_EDGES = (R + 1) * C;
  const V_EDGES = R * (C + 1);
  const numEdges = H_EDGES + V_EDGES;
  const numDots = (R + 1) * (C + 1);
  const numCells = R * C;
  
  const edges = new Int8Array(numEdges);
  
  const cellEdges: number[][] = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const top = r * C + c;
      const bottom = (r + 1) * C + c;
      const left = H_EDGES + r * (C + 1) + c;
      const right = H_EDGES + r * (C + 1) + c + 1;
      cellEdges.push([top, bottom, left, right]);
    }
  }
  
  const dotEdges: number[][] = [];
  for (let r = 0; r <= R; r++) {
    for (let c = 0; c <= C; c++) {
      const incident = [];
      if (c < C) incident.push(r * C + c);
      if (c > 0) incident.push(r * C + c - 1);
      if (r < R) incident.push(H_EDGES + r * (C + 1) + c);
      if (r > 0) incident.push(H_EDGES + (r - 1) * (C + 1) + c);
      dotEdges.push(incident);
    }
  }

  function propagate(): boolean {
    let changed = true;
    while (changed) {
      changed = false;
      
      for (let i = 0; i < numCells; i++) {
        const r = Math.floor(i / C);
        const c = i % C;
        const target = grid[r][c];
        if (target === null) continue;
        
        let lines = 0, crosses = 0, unknowns = [];
        for (const e of cellEdges[i]) {
          if (edges[e] === 1) lines++;
          else if (edges[e] === -1) crosses++;
          else unknowns.push(e);
        }
        
        if (lines > target) return false;
        if (4 - crosses < target) return false;
        
        if (lines === target && unknowns.length > 0) {
          for (const e of unknowns) edges[e] = -1;
          changed = true;
        } else if (4 - crosses === target && unknowns.length > 0) {
          for (const e of unknowns) edges[e] = 1;
          changed = true;
        }
      }
      
      for (let i = 0; i < numDots; i++) {
        let lines = 0, crosses = 0, unknowns = [];
        for (const e of dotEdges[i]) {
          if (edges[e] === 1) lines++;
          else if (edges[e] === -1) crosses++;
          else unknowns.push(e);
        }
        
        if (lines > 2) return false;
        if (lines === 1 && unknowns.length === 0) return false;
        
        if (lines === 2 && unknowns.length > 0) {
          for (const e of unknowns) edges[e] = -1;
          changed = true;
        } else if (lines === 1 && unknowns.length === 1) {
          edges[unknowns[0]] = 1;
          changed = true;
        } else if (lines === 0 && unknowns.length === 1) {
          edges[unknowns[0]] = -1;
          changed = true;
        }
      }
      
      const parent = new Int32Array(numDots);
      for (let i = 0; i < numDots; i++) parent[i] = i;
      function find(i: number): number {
        if (parent[i] === i) return i;
        return parent[i] = find(parent[i]);
      }
      function union(i: number, j: number) {
        const rootI = find(i);
        const rootJ = find(j);
        if (rootI !== rootJ) parent[rootI] = rootJ;
      }
      
      const degree = new Int32Array(numDots);
      for (let i = 0; i < numEdges; i++) {
        if (edges[i] === 1) {
          let u, v;
          if (i < H_EDGES) {
            const r = Math.floor(i / C);
            const c = i % C;
            u = r * (C + 1) + c;
            v = r * (C + 1) + c + 1;
          } else {
            const r = Math.floor((i - H_EDGES) / (C + 1));
            const c = (i - H_EDGES) % (C + 1);
            u = r * (C + 1) + c;
            v = (r + 1) * (C + 1) + c;
          }
          degree[u]++;
          degree[v]++;
          union(u, v);
        }
      }
      
      let cycleFound = false;
      let cycleRoot = -1;
      for (let i = 0; i < numDots; i++) {
        if (degree[i] > 0) {
          let isCycle = true;
          let compSize = 0;
          const root = find(i);
          for (let j = 0; j < numDots; j++) {
            if (find(j) === root) {
              compSize++;
              if (degree[j] !== 2) isCycle = false;
            }
          }
          if (isCycle && compSize > 0) {
            cycleFound = true;
            cycleRoot = root;
            break;
          }
        }
      }
      
      if (cycleFound) {
        for (let i = 0; i < numEdges; i++) {
          if (edges[i] === 0) {
            edges[i] = -1;
            changed = true;
          } else if (edges[i] === 1) {
            let u;
            if (i < H_EDGES) {
              const r = Math.floor(i / C);
              const c = i % C;
              u = r * (C + 1) + c;
            } else {
              const r = Math.floor((i - H_EDGES) / (C + 1));
              const c = (i - H_EDGES) % (C + 1);
              u = r * (C + 1) + c;
            }
            if (find(u) !== cycleRoot) return false;
          }
        }
      }
    }
    return true;
  }

  function isSingleLoop(): boolean {
    let hasLine = false;
    for (let i = 0; i < numDots; i++) {
      let degree = 0;
      for (const e of dotEdges[i]) {
        if (edges[e] === 1) degree++;
      }
      if (degree !== 0 && degree !== 2) return false;
      if (degree > 0) hasLine = true;
    }
    if (!hasLine) return false;
    
    const parent = new Int32Array(numDots);
    for (let i = 0; i < numDots; i++) parent[i] = i;
    function find(i: number): number {
      if (parent[i] === i) return i;
      return parent[i] = find(parent[i]);
    }
    function union(i: number, j: number) {
      const rootI = find(i);
      const rootJ = find(j);
      if (rootI !== rootJ) parent[rootI] = rootJ;
    }
    
    for (let i = 0; i < numEdges; i++) {
      if (edges[i] === 1) {
        let u, v;
        if (i < H_EDGES) {
          const r = Math.floor(i / C);
          const c = i % C;
          u = r * (C + 1) + c;
          v = r * (C + 1) + c + 1;
        } else {
          const r = Math.floor((i - H_EDGES) / (C + 1));
          const c = (i - H_EDGES) % (C + 1);
          u = r * (C + 1) + c;
          v = (r + 1) * (C + 1) + c;
        }
        union(u, v);
      }
    }
    
    let roots = new Set<number>();
    for (let i = 0; i < numDots; i++) {
      let degree = 0;
      for (const e of dotEdges[i]) {
        if (edges[e] === 1) degree++;
      }
      if (degree > 0) {
        roots.add(find(i));
      }
    }
    return roots.size === 1;
  }

  let solution: Int8Array | null = null;
  let solutionCount = 0;
  let steps = 0;

  function solveBacktrack(): boolean {
    if (steps++ > maxSteps) {
      if (countOnly) solutionCount = 2; // Force failure to prevent removing cell
      return false;
    }
    
    let bestEdge = -1;
    for (let i = 0; i < numEdges; i++) {
      if (edges[i] === 0) {
        bestEdge = i;
        break;
      }
    }
    
    if (bestEdge === -1) {
      if (isSingleLoop()) {
        solution = new Int8Array(edges);
        if (countOnly) {
          solutionCount++;
          if (solutionCount >= 2) return true;
          return false;
        }
        return true;
      }
      return false;
    }
    
    const savedEdges = new Int8Array(edges);
    
    edges[bestEdge] = 1;
    if (propagate()) {
      if (solveBacktrack()) return true;
    }
    
    edges.set(savedEdges);
    edges[bestEdge] = -1;
    if (propagate()) {
      if (solveBacktrack()) return true;
    }
    
    edges.set(savedEdges);
    return false;
  }

  if (propagate()) {
    solveBacktrack();
  }
  
  if (countOnly) return solutionCount;
  return solution ? Array.from(solution) : null;
}

// Generate a random valid puzzle
function generatePuzzle(R: number, C: number, difficulty: Difficulty): CellValue[][] {
  const H_EDGES = (R + 1) * C;
  const V_EDGES = R * (C + 1);
  const numEdges = H_EDGES + V_EDGES;
  
  // 1. Generate a random single loop
  const edges = new Int8Array(numEdges);
  
  // Start with a 1x1 loop in the middle
  const startR = Math.floor(R / 2);
  const startC = Math.floor(C / 2);
  
  edges[startR * C + startC] = 1; // Top
  edges[(startR + 1) * C + startC] = 1; // Bottom
  edges[H_EDGES + startR * (C + 1) + startC] = 1; // Left
  edges[H_EDGES + startR * (C + 1) + startC + 1] = 1; // Right
  
  function isSingleLoop(testEdges: Int8Array): boolean {
    const numDots = (R + 1) * (C + 1);
    const adj: number[][] = Array(numDots).fill(0).map(() => []);
    let edgeCount = 0;
    let startDot = -1;
    
    for (let i = 0; i < numEdges; i++) {
      if (testEdges[i] === 1) {
        edgeCount++;
        let u, v;
        if (i < H_EDGES) {
          const r = Math.floor(i / C);
          const c = i % C;
          u = r * (C + 1) + c;
          v = r * (C + 1) + c + 1;
        } else {
          const r = Math.floor((i - H_EDGES) / (C + 1));
          const c = (i - H_EDGES) % (C + 1);
          u = r * (C + 1) + c;
          v = (r + 1) * (C + 1) + c;
        }
        adj[u].push(v);
        adj[v].push(u);
        if (startDot === -1) startDot = u;
      }
    }
    
    if (edgeCount === 0) return false;
    
    for (let i = 0; i < numDots; i++) {
      if (adj[i].length !== 0 && adj[i].length !== 2) return false;
    }
    
    const visited = new Set<number>();
    const q = [startDot];
    visited.add(startDot);
    
    while (q.length > 0) {
      const curr = q.shift()!;
      for (const neighbor of adj[curr]) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          q.push(neighbor);
        }
      }
    }
    
    let activeDots = 0;
    for (let i = 0; i < numDots; i++) {
      if (adj[i].length > 0) activeDots++;
    }
    
    return visited.size === activeDots;
  }

  // Randomly mutate the loop to make it complex
  const iterations = R * C * 10;
  for (let i = 0; i < iterations; i++) {
    const r = Math.floor(Math.random() * R);
    const c = Math.floor(Math.random() * C);
    
    const top = r * C + c;
    const bottom = (r + 1) * C + c;
    const left = H_EDGES + r * (C + 1) + c;
    const right = H_EDGES + r * (C + 1) + c + 1;
    
    edges[top] ^= 1;
    edges[bottom] ^= 1;
    edges[left] ^= 1;
    edges[right] ^= 1;
    
    if (!isSingleLoop(edges)) {
      edges[top] ^= 1;
      edges[bottom] ^= 1;
      edges[left] ^= 1;
      edges[right] ^= 1;
    }
  }
  
  // 2. Calculate cell values based on the loop
  const fullGrid: number[][] = Array(R).fill(0).map(() => Array(C).fill(0));
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      let count = 0;
      if (edges[r * C + c] === 1) count++; // Top
      if (edges[(r + 1) * C + c] === 1) count++; // Bottom
      if (edges[H_EDGES + r * (C + 1) + c] === 1) count++; // Left
      if (edges[H_EDGES + r * (C + 1) + c + 1] === 1) count++; // Right
      fullGrid[r][c] = count;
    }
  }
  
  // 3. Remove numbers while ensuring unique solution
  const puzzleGrid: CellValue[][] = Array(R).fill(null).map(() => Array(C).fill(null));
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      puzzleGrid[r][c] = fullGrid[r][c];
    }
  }
  
  // Create a random order of cells to try removing
  const cells = [];
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      cells.push({r, c});
    }
  }
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  
  // Try removing each cell
  let cellsToTry = cells.length;
  if (difficulty === 'easy') cellsToTry = Math.floor(cells.length * 0.4);
  else if (difficulty === 'medium') cellsToTry = Math.floor(cells.length * 0.7);

  const startTime = Date.now();
  const MAX_GEN_TIME = 800; // Max 800ms for generation to prevent UI freeze

  for (let i = 0; i < cellsToTry; i++) {
    if (Date.now() - startTime > MAX_GEN_TIME) break;

    const {r, c} = cells[i];
    const backup = puzzleGrid[r][c];
    puzzleGrid[r][c] = null;
    
    // Check if still uniquely solvable (with strict step limit for speed)
    const count = solveSlitherlink(puzzleGrid, R, C, true, 2000) as number;
    if (count !== 1) {
      // Not uniquely solvable or took too long, put it back
      puzzleGrid[r][c] = backup;
    }
  }
  
  return puzzleGrid;
}

export default function App() {
  const [mode, setMode] = useState<AppMode>('play');
  const [size, setSize] = useState(5);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [grid, setGrid] = useState<CellValue[][]>(Array(5).fill(null).map(() => Array(5).fill(null)));
  
  // Solver state
  const [solution, setSolution] = useState<number[] | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [noSolution, setNoSolution] = useState(false);
  
  // Play state
  const [userEdges, setUserEdges] = useState<EdgeState[]>([]);
  const [isWon, setIsWon] = useState(false);
  const [isShowingSolution, setIsShowingSolution] = useState(false);
  const [savedUserEdges, setSavedUserEdges] = useState<EdgeState[] | null>(null);

  const H_EDGES = (size + 1) * size;
  const numEdges = H_EDGES + size * (size + 1);

  // Initialize user edges when size changes
  useEffect(() => {
    setUserEdges(Array(numEdges).fill(0));
  }, [size, numEdges]);

  const handleSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newSize = parseInt(e.target.value, 10);
    if (isNaN(newSize) || newSize < 3 || newSize > 12) return;
    setSize(newSize);
    setGrid(Array(newSize).fill(null).map(() => Array(newSize).fill(null)));
    setSolution(null);
    setNoSolution(false);
    setIsWon(false);
    setIsShowingSolution(false);
    setSavedUserEdges(null);
    setUserEdges(Array((newSize + 1) * newSize + newSize * (newSize + 1)).fill(0));
  };

  const handleModeChange = (newMode: AppMode) => {
    setMode(newMode);
    setSolution(null);
    setNoSolution(false);
    setIsWon(false);
    setIsShowingSolution(false);
    setSavedUserEdges(null);
    setUserEdges(Array(numEdges).fill(0));
    
    if (newMode === 'play') {
      handleGenerate();
    } else {
      setGrid(Array(size).fill(null).map(() => Array(size).fill(null)));
    }
  };

  const handleGenerate = () => {
    setIsSolving(true);
    setTimeout(() => {
      const newGrid = generatePuzzle(size, size, difficulty);
      setGrid(newGrid);
      setUserEdges(Array(numEdges).fill(0));
      setSolution(null);
      setNoSolution(false);
      setIsWon(false);
      setIsShowingSolution(false);
      setSavedUserEdges(null);
      setIsSolving(false);
    }, 10);
  };

  const handleCellClick = (r: number, c: number) => {
    if (mode !== 'solve') return;
    
    const newGrid = [...grid];
    newGrid[r] = [...newGrid[r]];
    const current = newGrid[r][c];
    if (current === null) newGrid[r][c] = 0;
    else if (current === 3) newGrid[r][c] = null;
    else newGrid[r][c] = current + 1;
    
    setGrid(newGrid);
    setSolution(null);
    setNoSolution(false);
  };

  const checkWinCondition = useCallback((currentEdges: EdgeState[]) => {
    // 1. Check if all cell constraints are met
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const target = grid[r][c];
        if (target === null) continue;
        
        const top = r * size + c;
        const bottom = (r + 1) * size + c;
        const left = H_EDGES + r * (size + 1) + c;
        const right = H_EDGES + r * (size + 1) + c + 1;
        
        let lines = 0;
        if (currentEdges[top] === 1) lines++;
        if (currentEdges[bottom] === 1) lines++;
        if (currentEdges[left] === 1) lines++;
        if (currentEdges[right] === 1) lines++;
        
        if (lines !== target) return false;
      }
    }
    
    // 2. Check if it's a single continuous loop
    // Build adjacency list for dots
    const numDots = (size + 1) * (size + 1);
    const adj: number[][] = Array(numDots).fill(0).map(() => []);
    let edgeCount = 0;
    let startDot = -1;
    
    for (let i = 0; i < numEdges; i++) {
      if (currentEdges[i] === 1) {
        edgeCount++;
        let u, v;
        if (i < H_EDGES) {
          const r = Math.floor(i / size);
          const c = i % size;
          u = r * (size + 1) + c;
          v = r * (size + 1) + c + 1;
        } else {
          const r = Math.floor((i - H_EDGES) / (size + 1));
          const c = (i - H_EDGES) % (size + 1);
          u = r * (size + 1) + c;
          v = (r + 1) * (size + 1) + c;
        }
        adj[u].push(v);
        adj[v].push(u);
        if (startDot === -1) startDot = u;
      }
    }
    
    if (edgeCount === 0) return false;
    
    // Check degree of all dots (must be 0 or 2)
    for (let i = 0; i < numDots; i++) {
      if (adj[i].length !== 0 && adj[i].length !== 2) return false;
    }
    
    // Check connectivity (single loop)
    const visited = new Set<number>();
    const q = [startDot];
    visited.add(startDot);
    
    while (q.length > 0) {
      const curr = q.shift()!;
      for (const neighbor of adj[curr]) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          q.push(neighbor);
        }
      }
    }
    
    // Count dots with degree > 0
    let activeDots = 0;
    for (let i = 0; i < numDots; i++) {
      if (adj[i].length > 0) activeDots++;
    }
    
    return visited.size === activeDots;
  }, [grid, size, H_EDGES, numEdges]);

  const handleEdgeClick = (edgeIndex: number, e: React.MouseEvent) => {
    if (mode !== 'play' || isWon) return;
    
    e.preventDefault();
    const newEdges = [...userEdges];
    
    // Left click: cycle empty -> line -> cross -> empty
    // Right click: cycle empty -> cross -> line -> empty
    if (e.type === 'contextmenu') {
      if (newEdges[edgeIndex] === 0) newEdges[edgeIndex] = -1;
      else if (newEdges[edgeIndex] === -1) newEdges[edgeIndex] = 1;
      else newEdges[edgeIndex] = 0;
    } else {
      if (newEdges[edgeIndex] === 0) newEdges[edgeIndex] = 1;
      else if (newEdges[edgeIndex] === 1) newEdges[edgeIndex] = -1;
      else newEdges[edgeIndex] = 0;
    }
    
    setUserEdges(newEdges);
    
    if (checkWinCondition(newEdges)) {
      setIsWon(true);
    }
  };

  const handleSolve = () => {
    setIsSolving(true);
    setNoSolution(false);
    
    setTimeout(() => {
      const sol = solveSlitherlink(grid, size, size) as number[] | null;
      if (sol) {
        setSolution(sol);
        if (mode === 'play') {
          // Update user edges to show solution
          setSavedUserEdges([...userEdges]);
          setUserEdges(Array.from(sol) as EdgeState[]);
          setIsShowingSolution(true);
          setIsWon(true);
        }
      } else {
        setNoSolution(true);
      }
      setIsSolving(false);
    }, 10);
  };

  const handleHideSolution = () => {
    if (savedUserEdges) {
      setUserEdges(savedUserEdges);
      setSavedUserEdges(null);
      setIsShowingSolution(false);
      setIsWon(false);
    }
  };

  const handleClear = () => {
    if (mode === 'solve') {
      setGrid(Array(size).fill(null).map(() => Array(size).fill(null)));
    }
    setSolution(null);
    setNoSolution(false);
    setIsWon(false);
    setIsShowingSolution(false);
    setSavedUserEdges(null);
    setUserEdges(Array(numEdges).fill(0));
  };

  const CELL_SIZE = Math.max(24, Math.min(60, Math.floor(320 / size)));
  const PADDING = 20;
  const R = size;
  const C = size;
  const SVG_WIDTH = PADDING * 2 + C * CELL_SIZE;
  const SVG_HEIGHT = PADDING * 2 + R * CELL_SIZE;
  const HITBOX_SIZE = CELL_SIZE * 0.4;

  // Initial generation on mount
  useEffect(() => {
    if (mode === 'play' && grid[0][0] === null) {
      handleGenerate();
    }
  }, [difficulty]);

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col items-center py-12 px-4 font-sans text-neutral-900">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold tracking-tight mb-2">数回 (Slitherlink)</h1>
          <p className="text-neutral-500">
            {mode === 'play' ? '连接圆点形成一个单一的闭合回路。数字代表其周围的线段数量。' : '输入数字，让求解器帮你找出回路。'}
          </p>
        </div>

        {/* Mode Selector */}
        <div className="flex bg-neutral-200 p-1 rounded-xl mb-6">
          <button
            onClick={() => handleModeChange('play')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg font-medium transition-all ${
              mode === 'play' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'
            }`}
          >
            <PenTool size={18} />
            游玩模式
          </button>
          <button
            onClick={() => handleModeChange('solve')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-lg font-medium transition-all ${
              mode === 'solve' ? 'bg-white shadow-sm text-neutral-900' : 'text-neutral-500 hover:text-neutral-700'
            }`}
          >
            <Wand2 size={18} />
            求解模式
          </button>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-neutral-200 mb-6">
          <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-neutral-700 font-medium">
                <Settings2 size={18} />
                <label htmlFor="grid-size">网格大小: {size}x{size}</label>
              </div>
              <input
                id="grid-size"
                type="range"
                min="3"
                max="12"
                value={size}
                onChange={handleSizeChange}
                className="w-32 accent-neutral-900"
              />
            </div>
            
            {mode === 'play' && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-700 font-medium">
                  <Settings2 size={18} className="opacity-0" />
                  <label>难度:</label>
                </div>
                <div className="flex gap-2">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => {
                        setDifficulty(d);
                      }}
                      className={`px-3 py-1 text-sm rounded-lg font-medium transition-colors ${
                        difficulty === d 
                          ? 'bg-neutral-900 text-white' 
                          : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                      }`}
                    >
                      {d === 'easy' ? '简单' : d === 'medium' ? '中等' : '困难'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-center overflow-auto pb-4">
            <svg 
              width={SVG_WIDTH} 
              height={SVG_HEIGHT} 
              className="select-none"
              onContextMenu={(e) => e.preventDefault()}
            >
              {/* Render cells */}
              {grid.map((row, r) =>
                row.map((val, c) => (
                  <g key={`cell-${r}-${c}`} transform={`translate(${PADDING + c * CELL_SIZE}, ${PADDING + r * CELL_SIZE})`}>
                    <rect
                      width={CELL_SIZE}
                      height={CELL_SIZE}
                      fill="transparent"
                      stroke="none"
                      className={mode === 'solve' ? "cursor-pointer hover:fill-neutral-100 transition-colors" : ""}
                      onClick={() => handleCellClick(r, c)}
                    />
                    {val !== null && (
                      <text
                        x={CELL_SIZE / 2}
                        y={CELL_SIZE / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className={`font-bold pointer-events-none ${
                          mode === 'play' && isWon ? 'fill-emerald-600' : 'fill-neutral-800'
                        }`}
                        style={{ fontSize: `${CELL_SIZE * 0.4}px` }}
                      >
                        {val}
                      </text>
                    )}
                  </g>
                ))
              )}

              {/* Render interactive edges for Play Mode */}
              {mode === 'play' && Array.from({ length: numEdges }).map((_, i) => {
                let x1, y1, x2, y2, cx, cy, isHorizontal;
                if (i < H_EDGES) {
                  const r = Math.floor(i / C);
                  const c = i % C;
                  x1 = PADDING + c * CELL_SIZE;
                  y1 = PADDING + r * CELL_SIZE;
                  x2 = PADDING + (c + 1) * CELL_SIZE;
                  y2 = PADDING + r * CELL_SIZE;
                  cx = (x1 + x2) / 2;
                  cy = y1;
                  isHorizontal = true;
                } else {
                  const r = Math.floor((i - H_EDGES) / (C + 1));
                  const c = (i - H_EDGES) % (C + 1);
                  x1 = PADDING + c * CELL_SIZE;
                  y1 = PADDING + r * CELL_SIZE;
                  x2 = PADDING + c * CELL_SIZE;
                  y2 = PADDING + (r + 1) * CELL_SIZE;
                  cx = x1;
                  cy = (y1 + y2) / 2;
                  isHorizontal = false;
                }

                const state = userEdges[i];

                return (
                  <g key={`play-edge-${i}`}>
                    {/* Visible line */}
                    {state === 1 && (
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isWon ? "#10b981" : "#171717"}
                        strokeWidth={Math.max(2, CELL_SIZE * 0.08)}
                        strokeLinecap="round"
                        className="pointer-events-none transition-colors"
                      />
                    )}
                    {/* Visible cross */}
                    {state === -1 && (
                      <g transform={`translate(${cx}, ${cy})`} className="pointer-events-none">
                        <line x1={-4} y1={-4} x2={4} y2={4} stroke="#ef4444" strokeWidth={2} />
                        <line x1={-4} y1={4} x2={4} y2={-4} stroke="#ef4444" strokeWidth={2} />
                      </g>
                    )}
                    {/* Invisible hitbox for clicking */}
                    <rect
                      x={isHorizontal ? x1 + CELL_SIZE * 0.1 : cx - HITBOX_SIZE / 2}
                      y={isHorizontal ? cy - HITBOX_SIZE / 2 : y1 + CELL_SIZE * 0.1}
                      width={isHorizontal ? CELL_SIZE * 0.8 : HITBOX_SIZE}
                      height={isHorizontal ? HITBOX_SIZE : CELL_SIZE * 0.8}
                      fill="transparent"
                      className="cursor-pointer hover:fill-neutral-200/50 transition-colors"
                      onClick={(e) => handleEdgeClick(i, e)}
                      onContextMenu={(e) => handleEdgeClick(i, e)}
                    />
                  </g>
                );
              })}

              {/* Render solution edges for Solve Mode */}
              {mode === 'solve' && solution && Array.from({ length: numEdges }).map((_, i) => {
                if (solution[i] !== 1) return null;
                let x1, y1, x2, y2;
                if (i < H_EDGES) {
                  const r = Math.floor(i / C);
                  const c = i % C;
                  x1 = PADDING + c * CELL_SIZE;
                  y1 = PADDING + r * CELL_SIZE;
                  x2 = PADDING + (c + 1) * CELL_SIZE;
                  y2 = PADDING + r * CELL_SIZE;
                } else {
                  const r = Math.floor((i - H_EDGES) / (C + 1));
                  const c = (i - H_EDGES) % (C + 1);
                  x1 = PADDING + c * CELL_SIZE;
                  y1 = PADDING + r * CELL_SIZE;
                  x2 = PADDING + c * CELL_SIZE;
                  y2 = PADDING + (r + 1) * CELL_SIZE;
                }
                return (
                  <line
                    key={`solve-edge-${i}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#10b981"
                    strokeWidth={Math.max(2, CELL_SIZE * 0.08)}
                    strokeLinecap="round"
                  />
                );
              })}

              {/* Render dots */}
              {Array.from({ length: R + 1 }).map((_, r) =>
                Array.from({ length: C + 1 }).map((_, c) => (
                  <circle
                    key={`dot-${r}-${c}`}
                    cx={PADDING + c * CELL_SIZE}
                    cy={PADDING + r * CELL_SIZE}
                    r={Math.max(1.5, CELL_SIZE * 0.06)}
                    className="fill-neutral-400 pointer-events-none"
                  />
                ))
              )}
            </svg>
          </div>
        </div>

        {isWon && mode === 'play' && !isShowingSolution && (
          <div className="mb-6 p-4 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-between border border-emerald-100 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={24} className="text-emerald-500" />
              <p className="font-bold text-lg">谜题解决！</p>
            </div>
            <button
              onClick={handleGenerate}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
            >
              下一关
            </button>
          </div>
        )}

        {isShowingSolution && mode === 'play' && (
          <div className="mb-6 p-4 bg-blue-50 text-blue-700 rounded-xl flex items-center justify-between border border-blue-100 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-3">
              <Info size={24} className="text-blue-500" />
              <p className="font-bold text-lg">已显示答案</p>
            </div>
            <button
              onClick={handleHideSolution}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors text-sm whitespace-nowrap"
            >
              隐藏答案
            </button>
          </div>
        )}

        {noSolution && mode === 'solve' && (
          <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 border border-red-100">
            <Info size={20} className="text-red-500" />
            <p className="font-medium">该谜题无解，请检查输入的数字。</p>
          </div>
        )}

        <div className="flex gap-4">
          {mode === 'play' ? (
            <>
              <button
                onClick={handleGenerate}
                disabled={isSolving}
                className="flex-1 bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
              >
                {isSolving ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <RotateCcw size={20} />
                )}
                新谜题
              </button>
              {isShowingSolution ? (
                <button
                  onClick={handleHideSolution}
                  disabled={isSolving}
                  className="flex-1 bg-white hover:bg-neutral-50 text-neutral-700 font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors border border-neutral-200"
                >
                  <EyeOff size={20} />
                  隐藏答案
                </button>
              ) : (
                <button
                  onClick={handleSolve}
                  disabled={isWon || isSolving}
                  className="flex-1 bg-white hover:bg-neutral-50 text-neutral-700 font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors border border-neutral-200 disabled:opacity-50"
                >
                  <Wand2 size={20} />
                  显示答案
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={handleSolve}
                disabled={isSolving}
                className="flex-1 bg-neutral-900 hover:bg-neutral-800 text-white font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors disabled:opacity-70"
              >
                {isSolving ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Play size={20} />
                )}
                {isSolving ? '求解中...' : '开始求解'}
              </button>
              <button
                onClick={handleClear}
                className="flex-1 bg-white hover:bg-neutral-50 text-neutral-700 font-medium py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors border border-neutral-200"
              >
                <RotateCcw size={20} />
                清空网格
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
