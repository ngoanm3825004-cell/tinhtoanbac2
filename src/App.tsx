import { useState, useEffect, useRef, useCallback } from 'react';

// Types
interface QuadraticResult {
  a: number;
  b: number;
  c: number;
  delta: number;
  hasRealRoots: boolean;
  x1: number | null;
  x2: number | null;
  vertexX: number;
  vertexY: number;
  axisOfSymmetry: number;
  direction: 'up' | 'down';
  yIntercept: number;
  complexRoot?: string;
}

interface HistoryItem {
  a: number;
  b: number;
  c: number;
  delta: number;
  timestamp: Date;
}

// Floating math symbols for background
const mathSymbols = ['∑', '∫', 'π', '√', '∞', 'Δ', '±', 'α', 'β', 'θ', 'λ', 'φ', '∂', '∇', 'ε', 'σ', 'ω', 'x²', 'ax²', 'bx', 'c'];

// Particle component
function FloatingSymbol({ symbol, index }: { symbol: string; index: number }) {
  const style: React.CSSProperties = {
    position: 'absolute',
    fontSize: `${14 + (index % 5) * 4}px`,
    color: `rgba(255, 255, 255, ${0.03 + (index % 7) * 0.01})`,
    left: `${(index * 7.3) % 100}%`,
    top: `${(index * 11.7) % 100}%`,
    animation: `float ${6 + (index % 4) * 2}s ease-in-out infinite`,
    animationDelay: `${(index * 0.5) % 5}s`,
    pointerEvents: 'none',
    userSelect: 'none',
    fontFamily: 'JetBrains Mono, monospace',
  };

  return <span style={style}>{symbol}</span>;
}

// Parabola Graph Component
function ParabolaGraph({ result }: { result: QuadraticResult | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const drawGraph = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !result) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    const { a, b, c, vertexX, vertexY, x1, x2 } = result;

    // Calculate viewport
    const padding = 40;
    const graphW = w - padding * 2;
    const graphH = h - padding * 2;

    // Determine x range
    let xMin, xMax;
    const points = [vertexX];
    if (x1 !== null) points.push(x1);
    if (x2 !== null) points.push(x2);
    if (x1 !== null && x2 !== null) {
      const mid = (x1 + x2) / 2;
      const spread = Math.abs(x2 - x1) * 1.5;
      xMin = mid - spread;
      xMax = mid + spread;
    } else {
      xMin = vertexX - 5;
      xMax = vertexX + 5;
    }
    xMin = Math.min(xMin, -2);
    xMax = Math.max(xMax, 2);

    // Calculate y range
    const step = (xMax - xMin) / 200;
    let yMin = Infinity, yMax = -Infinity;
    for (let x = xMin; x <= xMax; x += step) {
      const y = a * x * x + b * x + c;
      if (isFinite(y)) {
        yMin = Math.min(yMin, y);
        yMax = Math.max(yMax, y);
      }
    }
    yMin = Math.min(yMin, -1);
    yMax = Math.max(yMax, 1);
    const yPad = (yMax - yMin) * 0.15;
    yMin -= yPad;
    yMax += yPad;

    const toCanvasX = (x: number) => padding + ((x - xMin) / (xMax - xMin)) * graphW;
    const toCanvasY = (y: number) => padding + ((yMax - y) / (yMax - yMin)) * graphH;

    // Clear
    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    const xStep = Math.pow(10, Math.floor(Math.log10(xMax - xMin))) / 2;
    const yStep = Math.pow(10, Math.floor(Math.log10(yMax - yMin))) / 2;

    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      const cx = toCanvasX(x);
      ctx.beginPath();
      ctx.moveTo(cx, padding);
      ctx.lineTo(cx, h - padding);
      ctx.stroke();
    }
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      const cy = toCanvasY(y);
      ctx.beginPath();
      ctx.moveTo(padding, cy);
      ctx.lineTo(w - padding, cy);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    // X axis
    if (yMin <= 0 && yMax >= 0) {
      const y0 = toCanvasY(0);
      ctx.beginPath();
      ctx.moveTo(padding, y0);
      ctx.lineTo(w - padding, y0);
      ctx.stroke();
    }
    // Y axis
    if (xMin <= 0 && xMax >= 0) {
      const x0 = toCanvasX(0);
      ctx.beginPath();
      ctx.moveTo(x0, padding);
      ctx.lineTo(x0, h - padding);
      ctx.stroke();
    }

    // Axis labels
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      if (Math.abs(x) < 0.001) continue;
      const cx = toCanvasX(x);
      const labelY = yMin <= 0 && yMax >= 0 ? toCanvasY(0) + 16 : h - padding + 16;
      ctx.fillText(parseFloat(x.toFixed(2)).toString(), cx, labelY);
    }
    ctx.textAlign = 'right';
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      if (Math.abs(y) < 0.001) continue;
      const cy = toCanvasY(y);
      const labelX = xMin <= 0 && xMax >= 0 ? toCanvasX(0) - 8 : padding - 8;
      ctx.fillText(parseFloat(y.toFixed(2)).toString(), labelX, cy + 4);
    }

    // Parabola curve
    ctx.beginPath();
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#818cf8';
    ctx.shadowBlur = 15;
    let first = true;
    for (let x = xMin; x <= xMax; x += step) {
      const y = a * x * x + b * x + c;
      if (!isFinite(y)) continue;
      const cx = toCanvasX(x);
      const cy = toCanvasY(y);
      if (first) {
        ctx.moveTo(cx, cy);
        first = false;
      } else {
        ctx.lineTo(cx, cy);
      }
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Vertex point
    const vx = toCanvasX(vertexX);
    const vy = toCanvasY(vertexY);
    if (vx >= padding && vx <= w - padding && vy >= padding && vy <= h - padding) {
      ctx.beginPath();
      ctx.arc(vx, vy, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#f472b6';
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 20;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#f472b6';
      ctx.font = 'bold 12px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`V(${vertexX.toFixed(2)}, ${vertexY.toFixed(2)})`, vx, vy - 14);
    }

    // Root points
    if (x1 !== null) {
      const rx1 = toCanvasX(x1);
      const ry1 = toCanvasY(0);
      if (rx1 >= padding && rx1 <= w - padding) {
        ctx.beginPath();
        ctx.arc(rx1, ry1, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#34d399';
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 20;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`x₁=${x1.toFixed(3)}`, rx1, ry1 + 22);
      }
    }
    if (x2 !== null && x1 !== x2) {
      const rx2 = toCanvasX(x2);
      const ry2 = toCanvasY(0);
      if (rx2 >= padding && rx2 <= w - padding) {
        ctx.beginPath();
        ctx.arc(rx2, ry2, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#34d399';
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 20;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`x₂=${x2.toFixed(3)}`, rx2, ry2 + 22);
      }
    }

  }, [result]);

  useEffect(() => {
    drawGraph();
    const handleResize = () => drawGraph();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawGraph]);

  return (
    <div ref={containerRef} className="w-full h-full">
      <canvas ref={canvasRef} className="w-full h-full" />
    </div>
  );
}

// Step by step solution component
function StepByStep({ result }: { result: QuadraticResult }) {
  const { a, b, c, delta, x1, x2, vertexX, vertexY } = result;

  const formatNum = (n: number): string => {
    if (Number.isInteger(n)) return n.toString();
    return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  };

  const formatCoeff = (n: number, variable: string, isFirst: boolean = false): string => {
    if (n === 0) return '';
    const absN = Math.abs(n);
    const sign = n < 0 ? '−' : (isFirst ? '' : '+');
    const coeff = absN === 1 && variable ? '' : formatNum(absN);
    return `${sign} ${coeff}${variable}`.trim();
  };

  const equationStr = `${formatCoeff(a, 'x²', true)} ${formatCoeff(b, 'x')} ${formatCoeff(c, '')}`;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-white flex items-center gap-2">
        <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-sm">📝</span>
        Giải chi tiết từng bước
      </h3>

      <div className="space-y-3">
        {/* Step 1 */}
        <div className="glass-dark rounded-xl p-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-500/30 text-indigo-300 flex items-center justify-center text-sm font-bold">1</span>
            <div>
              <p className="text-slate-300 text-sm mb-1">Phương trình đã cho:</p>
              <p className="font-mono text-lg text-white">{formatNum(a)}x² + ({formatNum(b)})x + ({formatNum(c)}) = 0</p>
              <p className="font-mono text-indigo-300 mt-1">→ {equationStr} = 0</p>
            </div>
          </div>
        </div>

        {/* Step 2 */}
        <div className="glass-dark rounded-xl p-4 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-500/30 text-indigo-300 flex items-center justify-center text-sm font-bold">2</span>
            <div>
              <p className="text-slate-300 text-sm mb-1">Tính biệt thức Δ (Delta):</p>
              <p className="font-mono text-white">Δ = b² − 4ac</p>
              <p className="font-mono text-white">Δ = ({formatNum(b)})² − 4 × ({formatNum(a)}) × ({formatNum(c)})</p>
              <p className="font-mono text-white">Δ = {formatNum(b * b)} − ({formatNum(4 * a * c)})</p>
              <p className="font-mono text-2xl font-bold text-amber-400 mt-2">Δ = {formatNum(delta)}</p>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="glass-dark rounded-xl p-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-indigo-500/30 text-indigo-300 flex items-center justify-center text-sm font-bold">3</span>
            <div>
              <p className="text-slate-300 text-sm mb-1">Xét dấu Δ:</p>
              {delta > 0 && (
                <div className="space-y-1">
                  <p className="text-emerald-400 font-semibold">Δ = {formatNum(delta)} &gt; 0 → Phương trình có 2 nghiệm phân biệt</p>
                  <p className="font-mono text-white mt-2">x = (−b ± √Δ) / 2a</p>
                  <p className="font-mono text-white">x = (−({formatNum(b)}) ± √{formatNum(delta)}) / (2 × {formatNum(a)})</p>
                  <p className="font-mono text-white">x = ({formatNum(-b)} ± {formatNum(Math.sqrt(delta))}) / {formatNum(2 * a)}</p>
                </div>
              )}
              {delta === 0 && (
                <p className="text-amber-400 font-semibold">Δ = 0 → Phương trình có nghiệm kép</p>
              )}
              {delta < 0 && (
                <p className="text-red-400 font-semibold">Δ = {formatNum(delta)} &lt; 0 → Phương trình vô nghiệm (trong ℝ)</p>
              )}
            </div>
          </div>
        </div>

        {/* Step 4 - Roots */}
        {(delta >= 0) && (
          <div className="glass-dark rounded-xl p-4 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
            <div className="flex items-start gap-3">
              <span className="flex-shrink-0 w-7 h-7 rounded-full bg-emerald-500/30 text-emerald-300 flex items-center justify-center text-sm font-bold">4</span>
              <div>
                <p className="text-slate-300 text-sm mb-1">
                  {delta > 0 ? 'Kết luận - Hai nghiệm phân biệt:' : 'Kết luận - Nghiệm kép:'}
                </p>
                {delta > 0 ? (
                  <div className="space-y-2 mt-2">
                    <p className="font-mono text-xl text-emerald-400 font-bold">
                      x₁ = {x1 !== null ? formatNum(x1) : '—'}
                    </p>
                    <p className="font-mono text-xl text-emerald-400 font-bold">
                      x₂ = {x2 !== null ? formatNum(x2) : '—'}
                    </p>
                  </div>
                ) : (
                  <p className="font-mono text-xl text-amber-400 font-bold mt-2">
                    x = {formatNum(vertexX)}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 5 - Vertex */}
        <div className="glass-dark rounded-xl p-4 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
          <div className="flex items-start gap-3">
            <span className="flex-shrink-0 w-7 h-7 rounded-full bg-pink-500/30 text-pink-300 flex items-center justify-center text-sm font-bold">5</span>
            <div>
              <p className="text-slate-300 text-sm mb-1">Đỉnh Parabol:</p>
              <p className="font-mono text-white">x<sub>đỉnh</sub> = −b / 2a = {formatNum(-b)} / {formatNum(2 * a)} = {formatNum(vertexX)}</p>
              <p className="font-mono text-white">y<sub>đỉnh</sub> = f({formatNum(vertexX)}) = {formatNum(vertexY)}</p>
              <p className="font-mono text-pink-400 font-bold mt-1">
                Đỉnh I({formatNum(vertexX)}, {formatNum(vertexY)})
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Main App Component
export default function App() {
  const [a, setA] = useState('1');
  const [b, setB] = useState('-3');
  const [c, setC] = useState('2');
  const [result, setResult] = useState<QuadraticResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [activeTab, setActiveTab] = useState<'graph' | 'steps'>('graph');

  const solve = useCallback(() => {
    const numA = parseFloat(a);
    const numB = parseFloat(b);
    const numC = parseFloat(c);

    if (isNaN(numA) || isNaN(numB) || isNaN(numC)) return;
    if (numA === 0) return;

    const delta = numB * numB - 4 * numA * numC;
    const vertexX = -numB / (2 * numA);
    const vertexY = numA * vertexX * vertexX + numB * vertexX + numC;

    let x1: number | null = null;
    let x2: number | null = null;
    let complexRoot: string | undefined;

    if (delta >= 0) {
      x1 = (-numB - Math.sqrt(delta)) / (2 * numA);
      x2 = (-numB + Math.sqrt(delta)) / (2 * numA);
    } else {
      const realPart = -numB / (2 * numA);
      const imagPart = Math.sqrt(-delta) / (2 * numA);
      complexRoot = `x = ${realPart.toFixed(4)} ± ${imagPart.toFixed(4)}i`;
    }

    const res: QuadraticResult = {
      a: numA,
      b: numB,
      c: numC,
      delta,
      hasRealRoots: delta >= 0,
      x1,
      x2,
      vertexX,
      vertexY,
      axisOfSymmetry: vertexX,
      direction: numA > 0 ? 'up' : 'down',
      yIntercept: numC,
      complexRoot,
    };

    setResult(res);
    setShowResult(true);

    setHistory(prev => [{
      a: numA,
      b: numB,
      c: numC,
      delta,
      timestamp: new Date(),
    }, ...prev].slice(0, 10));
  }, [a, b, c]);

  const reset = () => {
    setA('1');
    setB('-3');
    setC('2');
    setResult(null);
    setShowResult(false);
  };

  const loadFromHistory = (item: HistoryItem) => {
    setA(item.a.toString());
    setB(item.b.toString());
    setC(item.c.toString());
    setShowHistory(false);
  };

  const formatNum = (n: number): string => {
    if (Number.isInteger(n)) return n.toString();
    return parseFloat(n.toFixed(4)).toString();
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] text-white overflow-x-hidden relative">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {/* Gradient orbs */}
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-indigo-600/20 blur-[120px] animate-float" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-purple-600/20 blur-[120px] animate-float" style={{ animationDelay: '2s' }} />
        <div className="absolute top-[40%] left-[50%] w-[400px] h-[400px] rounded-full bg-pink-600/10 blur-[100px] animate-float" style={{ animationDelay: '4s' }} />

        {/* Floating math symbols */}
        {mathSymbols.map((symbol, i) => (
          <FloatingSymbol key={i} symbol={symbol} index={i} />
        ))}

        {/* Orbiting dots */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="animate-orbit">
            <div className="w-2 h-2 rounded-full bg-indigo-400/40" />
          </div>
          <div className="animate-orbit2">
            <div className="w-1.5 h-1.5 rounded-full bg-pink-400/40" />
          </div>
          <div className="animate-orbit3">
            <div className="w-1 h-1 rounded-full bg-emerald-400/40" />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 py-8 md:py-12">
        {/* Header */}
        <div className="text-center mb-10 animate-fade-in-down">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30 animate-float">
              <span className="text-2xl">𝑥²</span>
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-black bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent animate-gradient-shift">
            Phương Trình Bậc 2
          </h1>
          <p className="text-slate-400 mt-3 text-lg font-light">
            ax² + bx + c = 0 — Giải pháp toàn diện với đồ thị & phân tích chi tiết
          </p>
        </div>

        {/* Input Card */}
        <div className="max-w-2xl mx-auto mb-8 animate-fade-in-up">
          <div className="glass-dark rounded-3xl p-6 md:p-8 shadow-2xl shadow-indigo-500/5">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-2 h-2 rounded-full bg-indigo-400" />
              <h2 className="text-lg font-semibold text-slate-200">Nhập hệ số</h2>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-6">
              {/* a input */}
              <div className="relative group">
                <label className="block text-xs font-mono text-indigo-400 mb-2 uppercase tracking-wider">
                  Hệ số a
                </label>
                <input
                  type="number"
                  value={a}
                  onChange={(e) => setA(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-center text-xl font-mono font-bold text-white focus:outline-none focus:border-indigo-500 input-glow transition-all duration-300"
                  placeholder="a"
                />
                {parseFloat(a) === 0 && (
                  <p className="text-xs text-red-400 mt-1 text-center">a ≠ 0</p>
                )}
              </div>

              {/* b input */}
              <div className="relative group">
                <label className="block text-xs font-mono text-purple-400 mb-2 uppercase tracking-wider">
                  Hệ số b
                </label>
                <input
                  type="number"
                  value={b}
                  onChange={(e) => setB(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-center text-xl font-mono font-bold text-white focus:outline-none focus:border-purple-500 input-glow transition-all duration-300"
                  placeholder="b"
                />
              </div>

              {/* c input */}
              <div className="relative group">
                <label className="block text-xs font-mono text-pink-400 mb-2 uppercase tracking-wider">
                  Hệ số c
                </label>
                <input
                  type="number"
                  value={c}
                  onChange={(e) => setC(e.target.value)}
                  className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-center text-xl font-mono font-bold text-white focus:outline-none focus:border-pink-500 input-glow transition-all duration-300"
                  placeholder="c"
                />
              </div>
            </div>

            {/* Live equation preview */}
            <div className="bg-slate-900/50 rounded-xl p-4 mb-6 text-center border border-slate-700/30">
              <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Phương trình</p>
              <p className="font-mono text-2xl md:text-3xl font-bold text-white">
                {a && parseFloat(a) !== 0 ? (
                  <>
                    <span className="text-indigo-400">{a === '1' ? '' : a === '-1' ? '−' : formatNum(parseFloat(a))}</span>
                    <span className="text-white">x²</span>
                    {parseFloat(b) >= 0 ? ' + ' : ' − '}
                    <span className="text-purple-400">{Math.abs(parseFloat(b)) === 1 ? '' : formatNum(Math.abs(parseFloat(b) || 0))}</span>
                    <span className="text-white">x</span>
                    {parseFloat(c) >= 0 ? ' + ' : ' − '}
                    <span className="text-pink-400">{formatNum(Math.abs(parseFloat(c) || 0))}</span>
                    <span className="text-slate-400"> = 0</span>
                  </>
                ) : (
                  <span className="text-slate-500">Nhập hệ số a ≠ 0</span>
                )}
              </p>
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={solve}
                disabled={parseFloat(a) === 0 || isNaN(parseFloat(a)) || isNaN(parseFloat(b)) || isNaN(parseFloat(c))}
                className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-700 disabled:cursor-not-allowed text-white font-bold py-3.5 px-6 rounded-xl transition-all duration-300 shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span className="text-xl">⚡</span>
                Giải phương trình
              </button>
              <button
                onClick={reset}
                className="bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 font-semibold py-3.5 px-5 rounded-xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]"
              >
                ↺
              </button>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className={`py-3.5 px-5 rounded-xl transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2 ${
                  showHistory ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/30' : 'bg-slate-700/50 hover:bg-slate-600/50 text-slate-300'
                }`}
              >
                📋
                <span className="hidden sm:inline">Lịch sử</span>
                {history.length > 0 && (
                  <span className="bg-indigo-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                    {history.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* History Panel */}
        {showHistory && history.length > 0 && (
          <div className="max-w-2xl mx-auto mb-8 animate-scale-in">
            <div className="glass-dark rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">Lịch sử tính toán</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {history.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => loadFromHistory(item)}
                    className="w-full text-left bg-slate-800/30 hover:bg-slate-700/50 rounded-lg p-3 transition-all duration-200 flex items-center justify-between group"
                  >
                    <span className="font-mono text-sm text-slate-300">
                      {item.a}x² + ({item.b})x + ({item.c}) = 0
                    </span>
                    <span className={`text-xs font-mono px-2 py-0.5 rounded ${
                      item.delta > 0 ? 'bg-emerald-500/20 text-emerald-400' :
                      item.delta === 0 ? 'bg-amber-500/20 text-amber-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      Δ = {formatNum(item.delta)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Results Section */}
        {showResult && result && (
          <div className="space-y-6 animate-fade-in-up">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Delta Card */}
              <div className="glass-dark rounded-2xl p-5 animate-scale-in" style={{ animationDelay: '0.1s' }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-amber-400">Δ</span>
                  <span className="text-xs text-slate-500 uppercase">Biệt thức</span>
                </div>
                <p className="font-mono text-2xl font-bold text-amber-400">{formatNum(result.delta)}</p>
                <p className={`text-xs mt-1 font-semibold ${
                  result.delta > 0 ? 'text-emerald-400' :
                  result.delta === 0 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {result.delta > 0 ? '2 nghiệm phân biệt' :
                   result.delta === 0 ? 'Nghiệm kép' : 'Vô nghiệm'}
                </p>
              </div>

              {/* Roots Card */}
              <div className="glass-dark rounded-2xl p-5 animate-scale-in" style={{ animationDelay: '0.2s' }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-emerald-400">x₁, x₂</span>
                  <span className="text-xs text-slate-500 uppercase">Nghiệm</span>
                </div>
                {result.hasRealRoots ? (
                  <div className="space-y-1">
                    <p className="font-mono text-lg font-bold text-emerald-400">
                      x₁ = {result.x1 !== null ? formatNum(result.x1) : '—'}
                    </p>
                    {result.delta > 0 && (
                      <p className="font-mono text-lg font-bold text-emerald-400">
                        x₂ = {result.x2 !== null ? formatNum(result.x2) : '—'}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="font-mono text-sm text-red-400">
                    {result.complexRoot || 'Không có nghiệm thực'}
                  </p>
                )}
              </div>

              {/* Vertex Card */}
              <div className="glass-dark rounded-2xl p-5 animate-scale-in" style={{ animationDelay: '0.3s' }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-pink-400">V</span>
                  <span className="text-xs text-slate-500 uppercase">Đỉnh</span>
                </div>
                <p className="font-mono text-lg font-bold text-pink-400">
                  ({formatNum(result.vertexX)}, {formatNum(result.vertexY)})
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {result.direction === 'up' ? '↑ Parabol hướng lên' : '↓ Parabol hướng xuống'}
                </p>
              </div>

              {/* Properties Card */}
              <div className="glass-dark rounded-2xl p-5 animate-scale-in" style={{ animationDelay: '0.4s' }}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-cyan-400">⚙</span>
                  <span className="text-xs text-slate-500 uppercase">Thuộc tính</span>
                </div>
                <div className="space-y-1 text-sm">
                  <p className="text-slate-300 font-mono">
                    Trục đối xứng: <span className="text-cyan-400">x = {formatNum(result.axisOfSymmetry)}</span>
                  </p>
                  <p className="text-slate-300 font-mono">
                    Giao Oy: <span className="text-cyan-400">y = {formatNum(result.yIntercept)}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Graph & Steps Tabs */}
            <div className="glass-dark rounded-3xl overflow-hidden animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
              {/* Tab buttons */}
              <div className="flex border-b border-slate-700/50">
                <button
                  onClick={() => setActiveTab('graph')}
                  className={`flex-1 py-4 text-center font-semibold transition-all duration-300 ${
                    activeTab === 'graph'
                      ? 'text-indigo-400 border-b-2 border-indigo-400 bg-indigo-500/5'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📊 Đồ thị Parabol
                </button>
                <button
                  onClick={() => setActiveTab('steps')}
                  className={`flex-1 py-4 text-center font-semibold transition-all duration-300 ${
                    activeTab === 'steps'
                      ? 'text-indigo-400 border-b-2 border-indigo-400 bg-indigo-500/5'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📝 Giải chi tiết
                </button>
              </div>

              {/* Tab content */}
              <div className="p-4 md:p-6">
                {activeTab === 'graph' ? (
                  <div className="h-[350px] md:h-[450px] rounded-xl overflow-hidden bg-slate-900/50 border border-slate-700/30">
                    <ParabolaGraph result={result} />
                  </div>
                ) : (
                  <StepByStep result={result} />
                )}
              </div>
            </div>

            {/* Vieta's formulas */}
            {result.hasRealRoots && result.x1 !== null && result.x2 !== null && (
              <div className="glass-dark rounded-2xl p-5 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <span>🔗</span> Định lý Viète
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-800/30 rounded-xl p-4">
                    <p className="text-slate-400 text-sm mb-1">Tổng nghiệm: x₁ + x₂ = −b/a</p>
                    <p className="font-mono text-white">
                      {formatNum(result.x1)} + {formatNum(result.x2)} = <span className="text-indigo-400 font-bold">{formatNum(result.x1 + result.x2)}</span>
                    </p>
                    <p className="font-mono text-slate-500 text-sm">
                      −({formatNum(result.b)}) / {formatNum(result.a)} = <span className="text-indigo-400">{formatNum(-result.b / result.a)}</span> ✓
                    </p>
                  </div>
                  <div className="bg-slate-800/30 rounded-xl p-4">
                    <p className="text-slate-400 text-sm mb-1">Tích nghiệm: x₁ · x₂ = c/a</p>
                    <p className="font-mono text-white">
                      {formatNum(result.x1)} × {formatNum(result.x2)} = <span className="text-indigo-400 font-bold">{formatNum(result.x1 * result.x2)}</span>
                    </p>
                    <p className="font-mono text-slate-500 text-sm">
                      {formatNum(result.c)} / {formatNum(result.a)} = <span className="text-indigo-400">{formatNum(result.c / result.a)}</span> ✓
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-16 pb-8">
          <p className="text-slate-600 text-sm">
            ✨ Quadratic Equation Solver — Built with React & Tailwind CSS
          </p>
        </div>
      </div>
    </div>
  );
}
