
import React, { useState, useEffect, useRef } from 'react';
import { useBinancePrice } from './services/useBinancePrice';
import Calculator from './components/Calculator';
import TradingChart from './components/TradingChart';
import AlertsManager from './components/AlertsManager';
import { Wallet, ChevronDown, ChevronUp, Zap, MoveUpRight, MoveDownRight, Clock, Target, Volume2, X, AlertTriangle, ScanEye, Ruler, Bell } from 'lucide-react';
import { MarketAnalysis, ActivePosition, TradeSide, Timeframe, ClosedTrade, FibToolState, TradingAlert } from './types';

// Audio URLs (Short reliable sounds)
const SOUND_BUY = 'https://assets.mixkit.co/active_storage/sfx/2000/2000-preview.mp3'; // Coin sound
const SOUND_SELL = 'https://assets.mixkit.co/active_storage/sfx/995/995-preview.mp3'; // Alarm sound
const SOUND_CLOSE = 'https://assets.mixkit.co/active_storage/sfx/2578/2578-preview.mp3'; // Pop sound
const SOUND_ALERT = 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3'; // Notification Bell

const App: React.FC = () => {
  const priceData = useBinancePrice();
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [timeframe, setTimeframe] = useState<Timeframe>('1m');
  const [timeLeft, setTimeLeft] = useState<string>('--:--');
  const [audioEnabled, setAudioEnabled] = useState(true);
  
  const [tradeHistory, setTradeHistory] = useState<ClosedTrade[]>([]);
  const prevSignalRef = useRef<string>('NEUTRAL');

  // ALERTS STATE
  const [alerts, setAlerts] = useState<TradingAlert[]>([]);
  const [activeToast, setActiveToast] = useState<{ message: string, type: 'ALERT' | 'INFO' } | null>(null);

  // FIB TOOL STATE
  const [fibTool, setFibTool] = useState<FibToolState>({
      isActive: false,
      step: 'START',
      startPoint: null,
      endPoint: null
  });

  const [analysis, setAnalysis] = useState<MarketAnalysis>({
    signal: 'NEUTRAL',
    trend: 'CHOPPY',
    marketPhase: 'BULL_PHASE',
    rsi: 50,
    stochRsi: 50,
    williamsR: -50,
    hma: 0,
    adx: 0,
    macd: 0,
    trendStrength: 0,
    divergence: 'NONE',
    prediction: 'INITIALIZING...',
    confidence: 0,
    buyPressure: 50,
    sellPressure: 50,
    winRate: 0,
    targetPrice: 0,
    support: 0,
    resistance: 0,
    isWhale: false,
    detectedEvent: '',
    stopLoss: 0,
    takeProfit: 0,
    tradeReasons: [],
    projectionPoints: []
  });

  const [position, setPosition] = useState<ActivePosition>({
    id: '',
    side: TradeSide.LONG,
    entryPrice: 0,
    sizeBTC: 0,
    leverage: 0,
    isOpen: false,
    pnl: 0,
    startTime: 0
  });

  // --- AUDIO LOGIC ---
  const playSound = (type: 'BUY' | 'SELL' | 'CLOSE' | 'ALERT') => {
      if (!audioEnabled) return;
      let url = SOUND_BUY;
      if (type === 'SELL') url = SOUND_SELL;
      if (type === 'CLOSE') url = SOUND_CLOSE;
      if (type === 'ALERT') url = SOUND_ALERT;
      
      const audio = new Audio(url);
      audio.volume = 0.5;
      audio.play().catch(e => console.log("Audio play blocked", e));
  };

  useEffect(() => {
     // Trigger sound on SNIPER signal change
     if (analysis.signal !== prevSignalRef.current) {
         if (analysis.signal === 'SNIPER_LONG') playSound('BUY');
         if (analysis.signal === 'SNIPER_SHORT') playSound('SELL');
         prevSignalRef.current = analysis.signal;
     }
  }, [analysis.signal, audioEnabled]);

  // --- ALERT CHECKING ENGINE ---
  useEffect(() => {
      if (alerts.length === 0) return;
      if (priceData.price === 0) return; // Prevent triggering on initial 0 state
      
      const triggeredAlertIds: string[] = [];
      let soundPlayed = false;

      alerts.forEach(alert => {
          let triggered = false;
          let currentVal = 0;

          if (alert.type === 'PRICE') currentVal = priceData.price;
          else if (alert.type === 'RSI') currentVal = analysis.rsi;
          else if (alert.type === 'ADX') currentVal = analysis.adx;

          // Safety check for uninitialized indicators
          if (currentVal === 0 && alert.type !== 'RSI') return;

          if (alert.condition === 'ABOVE' && currentVal > alert.value) triggered = true;
          if (alert.condition === 'BELOW' && currentVal < alert.value) triggered = true;

          if (triggered) {
              triggeredAlertIds.push(alert.id);
              
              if (alert.soundEnabled && !soundPlayed) {
                  playSound('ALERT');
                  soundPlayed = true;
              }
              
              setActiveToast({ 
                  message: `${alert.type} Alert: ${currentVal.toFixed(2)} is ${alert.condition} ${alert.value}`,
                  type: 'ALERT'
              });
              
              // Auto dismiss toast
              setTimeout(() => setActiveToast(null), 5000);
          }
      });

      if (triggeredAlertIds.length > 0) {
          // Remove triggered alerts (One-shot)
          setAlerts(prev => prev.filter(a => !triggeredAlertIds.includes(a.id)));
      }

  }, [priceData.price, analysis.rsi, analysis.adx, alerts]); // Added alerts to dependency array


  useEffect(() => {
    if (position.isOpen && priceData.price > 0) {
      const diff = priceData.price - position.entryPrice;
      const rawPnl = diff * position.sizeBTC;
      const finalPnl = position.side === TradeSide.LONG ? rawPnl : -rawPnl;
      setPosition(prev => ({ ...prev, pnl: finalPnl }));
    }
  }, [priceData.price, position.isOpen, position.entryPrice, position.sizeBTC, position.side]);

  useEffect(() => {
    const calculateTimeLeft = () => {
        const now = new Date();
        const nowMs = now.getTime();
        
        let intervalMinutes = 1;
        switch(timeframe) {
            case '1m': intervalMinutes = 1; break;
            case '3m': intervalMinutes = 3; break;
            case '5m': intervalMinutes = 5; break;
            case '15m': intervalMinutes = 15; break;
            case '30m': intervalMinutes = 30; break;
            case '1h': intervalMinutes = 60; break;
        }

        const intervalMs = intervalMinutes * 60 * 1000;
        const nextClose = Math.ceil(nowMs / intervalMs) * intervalMs;
        const diff = nextClose - nowMs;

        if (diff < 0) {
            setTimeLeft('00:00');
        } else {
            const m = Math.floor(diff / 60000);
            const s = Math.floor((diff % 60000) / 1000);
            setTimeLeft(`${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
        }
    };

    calculateTimeLeft(); 
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, [timeframe]);

  const executeTrade = (side: TradeSide, sizeBTC: number, leverage: number) => {
    if (position.isOpen) {
        // Close Trade
        const closedTrade: ClosedTrade = {
            id: position.id,
            side: position.side,
            entryPrice: position.entryPrice,
            exitPrice: priceData.price,
            pnl: position.pnl,
            timestamp: Date.now()
        };
        setTradeHistory(prev => [closedTrade, ...prev]);
        setPosition({ ...position, isOpen: false, pnl: 0 });
        playSound('CLOSE');
    } else {
        // Open Trade
        setPosition({
            id: Math.random().toString(36).substr(2, 9),
            side,
            entryPrice: priceData.price,
            sizeBTC,
            leverage,
            isOpen: true,
            pnl: 0,
            startTime: Date.now()
        });
    }
  };

  const toggleFibTool = () => {
      setFibTool(prev => {
          if (prev.isActive) {
              // Turn off
              return { isActive: false, step: 'START', startPoint: null, endPoint: null };
          } else {
              // Turn on
              return { isActive: true, step: 'START', startPoint: null, endPoint: null };
          }
      });
  };

  const handleFibClick = (price: number) => {
      setFibTool(prev => {
          if (prev.step === 'START') {
              return { ...prev, step: 'END', startPoint: { price, time: 0 } };
          } else if (prev.step === 'END') {
              return { ...prev, step: 'DONE', endPoint: { price, time: 0 } };
          }
          return prev;
      });
  };

  const getPriceColor = () => {
    if (priceData.direction === 'up') return 'text-success';
    if (priceData.direction === 'down') return 'text-danger';
    return 'text-white';
  };

  const getGlowClass = () => {
      if (position.isOpen) {
          return position.pnl > 0 ? 'shadow-[inset_0_0_50px_rgba(14,203,129,0.1)]' : 'shadow-[inset_0_0_50px_rgba(246,70,93,0.1)]';
      }
      return '';
  };

  const totalSessionProfit = tradeHistory.reduce((acc, curr) => acc + curr.pnl, 0);

  const timeframeOptions: Timeframe[] = ['1m', '3m', '5m', '15m', '30m', '1h'];

  return (
    <div className={`h-screen flex flex-col font-sans antialiased text-text bg-background overflow-hidden transition-all duration-500 ${getGlowClass()}`}>
      
      {/* ALERTS MODAL */}
      {isAlertsOpen && (
          <AlertsManager 
              alerts={alerts}
              currentPrice={priceData.price}
              currentRsi={analysis.rsi}
              currentAdx={analysis.adx}
              onAddAlert={(alert) => setAlerts([...alerts, alert])}
              onRemoveAlert={(id) => setAlerts(alerts.filter(a => a.id !== id))}
              onClose={() => setIsAlertsOpen(false)}
          />
      )}

      {/* TOAST NOTIFICATION */}
      {activeToast && (
          <div className="fixed top-24 right-4 z-[100] bg-card border border-primary/50 text-white px-4 py-3 rounded shadow-[0_0_20px_rgba(252,213,53,0.3)] animate-in slide-in-from-right fade-in duration-300 flex items-center gap-3">
              <Bell className="text-primary animate-bounce" size={20} />
              <div>
                  <div className="text-[10px] text-primary uppercase font-bold">Alert Triggered</div>
                  <div className="text-sm font-bold">{activeToast.message}</div>
              </div>
          </div>
      )}

      {/* WHALE ALERT OVERLAY */}
      {analysis.isWhale && (
          <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-primary/90 text-background font-black px-6 py-2 rounded-full shadow-[0_0_20px_#fcd535] animate-pulse pointer-events-none">
              WHALE VOLUME DETECTED 🐋
          </div>
      )}

      {/* SCANNER OVERLAY (HIGH/LOW DETECTION) */}
      {analysis.detectedEvent && (
          <div className={`fixed top-36 left-1/2 -translate-x-1/2 z-50 px-8 py-3 rounded-lg shadow-2xl border pointer-events-none animate-bounce flex items-center gap-3 ${
              analysis.detectedEvent.includes('TOP') 
              ? 'bg-orange-500/90 border-orange-400 text-white shadow-orange-500/50'
              : analysis.detectedEvent.includes('BOTTOM')
              ? 'bg-cyan-500/90 border-cyan-400 text-black shadow-cyan-500/50'
              : 'bg-purple-500/90 border-purple-400 text-white'
          }`}>
              <ScanEye size={24} className="animate-pulse" />
              <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-bold tracking-widest opacity-80">Market Scanner</span>
                  <span className="text-xl font-black uppercase tracking-wide">{analysis.detectedEvent}</span>
              </div>
          </div>
      )}

      {/* TRADE HISTORY DRAWER */}
      <div className={`fixed top-0 right-0 h-full w-80 bg-card border-l border-input z-50 transform transition-transform duration-300 ${isHistoryOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="flex items-center justify-between p-4 border-b border-input">
              <h2 className="font-bold text-white flex items-center gap-2"><Wallet size={18} className="text-primary"/> Trade History</h2>
              <button onClick={() => setIsHistoryOpen(false)} className="text-subtext hover:text-white"><X size={20}/></button>
          </div>
          <div className="p-4 border-b border-input bg-[#131619]">
              <div className="text-[10px] text-subtext uppercase font-bold">Session Profit</div>
              <div className={`text-2xl font-mono font-bold ${totalSessionProfit >= 0 ? 'text-success' : 'text-danger'}`}>
                  {totalSessionProfit >= 0 ? '+' : ''}{totalSessionProfit.toFixed(2)} USD
              </div>
          </div>
          <div className="overflow-y-auto h-[calc(100%-150px)] p-2 space-y-2">
              {tradeHistory.map(trade => (
                  <div key={trade.id} className="bg-input rounded p-2 text-xs flex justify-between items-center">
                      <div>
                          <span className={`font-bold ${trade.side === TradeSide.LONG ? 'text-success' : 'text-danger'}`}>{trade.side}</span>
                          <div className="text-[10px] text-subtext">{new Date(trade.timestamp).toLocaleTimeString()}</div>
                      </div>
                      <div className="text-right">
                          <div className={`font-mono font-bold ${trade.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                             {trade.pnl >= 0 ? '+' : ''}{trade.pnl.toFixed(2)}
                          </div>
                          <div className="text-[10px] text-subtext">@ {trade.entryPrice.toFixed(0)}</div>
                      </div>
                  </div>
              ))}
              {tradeHistory.length === 0 && <div className="text-center text-subtext mt-10">No trades yet.</div>}
          </div>
      </div>

      <header className="h-16 md:h-20 border-b border-input flex items-center px-4 bg-card shrink-0 justify-between shadow-md z-30 gap-4">
        
        <div className="flex items-center gap-3 shrink-0">
           <div className="p-2 bg-input/50 rounded-lg hidden sm:block">
             <Zap className="text-primary" size={24} fill="currentColor" />
           </div>
           <div className="flex flex-col">
             <h1 className="text-xl font-bold tracking-tight text-white leading-none">QUANTUM</h1>
             <span className="text-[10px] text-subtext uppercase tracking-widest font-semibold mt-1">LEAD v7 (WORLD CLASS)</span>
           </div>
        </div>

        <div className="hidden lg:flex bg-input rounded-md p-1 gap-1">
            {timeframeOptions.map((tf) => (
                <button
                    key={tf}
                    onClick={() => setTimeframe(tf)}
                    className={`px-3 py-1 text-[10px] font-bold rounded-sm transition-all ${timeframe === tf ? 'bg-[#3b414d] text-primary shadow-sm' : 'text-subtext hover:text-white'}`}
                >
                    {tf.toUpperCase()}
                </button>
            ))}
        </div>
        
        <div className="flex gap-2">
            {/* FIB TOOL TOGGLE */}
            <button 
                onClick={toggleFibTool}
                className={`hidden lg:flex items-center justify-center w-10 h-8 rounded-md transition-all ${fibTool.isActive ? 'bg-primary text-background font-bold shadow-[0_0_10px_#fcd535]' : 'bg-input text-subtext hover:text-white'}`}
                title="Fib Retracement Tool"
            >
                <Ruler size={18} />
            </button>

            {/* ALERTS BUTTON */}
            <button 
                onClick={() => setIsAlertsOpen(true)}
                className={`flex items-center justify-center w-10 h-8 rounded-md transition-all relative ${alerts.length > 0 ? 'bg-input text-primary' : 'bg-input text-subtext hover:text-white'}`}
                title="Alerts"
            >
                <Bell size={18} />
                {alerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-3 h-3 bg-danger rounded-full flex items-center justify-center text-[8px] text-white font-bold">{alerts.length}</span>
                )}
            </button>
        </div>

        <div className="flex-1 max-w-2xl bg-[#0f1215] border border-white/5 rounded-lg h-12 md:h-14 flex items-center px-3 md:px-4 gap-4 relative overflow-hidden">
            
            <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${analysis.signal.includes('LONG') ? 'from-transparent via-success to-transparent' : analysis.signal.includes('SHORT') ? 'from-transparent via-danger to-transparent' : 'from-transparent via-gray-500 to-transparent'} opacity-80`}></div>

            <div className="flex flex-col items-start min-w-[80px] md:min-w-[100px] border-r border-white/5 pr-4 mr-1">
                <span className="text-[9px] text-subtext font-bold uppercase flex items-center gap-1">
                    <Target size={10} /> Win Rate (3C)
                </span>
                <span className={`text-xs md:text-sm font-black uppercase tracking-wide whitespace-nowrap ${analysis.winRate > 70 ? 'text-primary' : 'text-white'}`}>
                    {analysis.winRate}%
                </span>
            </div>

             <div className="flex flex-col items-center flex-1">
                 <span className="text-[9px] text-subtext uppercase font-bold tracking-widest">Signal ({timeframe})</span>
                 <span className={`text-base md:text-xl font-black uppercase whitespace-nowrap flex items-center gap-2 ${analysis.prediction.includes('UP') || analysis.prediction.includes('BUY') || analysis.prediction.includes('LONG') ? 'text-success drop-shadow-[0_0_10px_rgba(14,203,129,0.5)]' : analysis.prediction.includes('DOWN') || analysis.prediction.includes('SELL') || analysis.prediction.includes('SHORT') ? 'text-danger drop-shadow-[0_0_10px_rgba(246,70,93,0.5)]' : 'text-subtext'}`}>
                    {(analysis.prediction.includes('UP') || analysis.prediction.includes('BUY')) && <MoveUpRight strokeWidth={4} />}
                    {(analysis.prediction.includes('DOWN') || analysis.prediction.includes('SELL')) && <MoveDownRight strokeWidth={4} />}
                    {analysis.prediction}
                 </span>
            </div>

            <div className="flex-1 hidden md:flex flex-col justify-center gap-1.5 max-w-[150px]">
                <div className="flex justify-between w-full text-[9px] font-bold uppercase leading-none px-0.5">
                    <span className={`${analysis.buyPressure >= 50 ? 'text-success' : 'text-subtext'} flex items-center gap-1`}>
                        Buy <span className="text-white font-mono">{analysis.buyPressure}%</span>
                    </span>
                    <span className={`${analysis.sellPressure > 50 ? 'text-danger' : 'text-subtext'} flex items-center gap-1`}>
                        Sell <span className="text-white font-mono">{analysis.sellPressure}%</span>
                    </span>
                </div>
                <div className="w-full h-2 bg-[#1e2329] rounded-sm overflow-hidden flex relative border border-white/5">
                    <div 
                        className="h-full bg-success transition-all duration-500 shadow-[0_0_10px_#0ecb81]" 
                        style={{ width: `${analysis.buyPressure}%` }}
                    />
                    <div 
                        className="h-full bg-danger transition-all duration-500 shadow-[0_0_10px_#f6465d]" 
                        style={{ width: `${analysis.sellPressure}%` }}
                    />
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1px] h-full bg-black/50 z-10"></div>
                </div>
            </div>
            
            <div className="hidden lg:flex flex-col items-end min-w-[60px]">
                <div className="flex items-center gap-1">
                    <span className="text-[9px] text-subtext font-bold">ADX</span>
                    <span className={`text-[10px] font-mono font-bold ${analysis.trendStrength > 20 ? 'text-primary' : 'text-subtext'}`}>{analysis.trendStrength}</span>
                </div>
                <button onClick={() => setAudioEnabled(!audioEnabled)} className={`text-[9px] font-bold flex items-center gap-1 ${audioEnabled ? 'text-success' : 'text-subtext'}`}>
                    <Volume2 size={10} /> {audioEnabled ? 'ON' : 'OFF'}
                </button>
            </div>
        </div>

        <div className="shrink-0 text-right min-w-[80px]">
             <div className="text-[10px] text-subtext font-bold uppercase mb-0.5 tracking-wider">BTC/USDT</div>
             <div className={`text-xl md:text-2xl font-mono font-bold leading-none ${getPriceColor()}`}>
                {priceData.price > 0 ? priceData.price.toFixed(2) : '---'}
             </div>
             <div className="flex lg:hidden justify-end gap-1 mt-1">
                {['1m', '5m', '15m'].map((tf: any) => (
                    <button key={tf} onClick={() => setTimeframe(tf)} className={`text-[9px] font-bold px-1 rounded ${timeframe === tf ? 'text-primary bg-input' : 'text-subtext'}`}>{tf}</button>
                ))}
             </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col min-h-0 relative">
        <div className="flex-1 relative bg-background w-full z-10 flex flex-col">
           {position.isOpen && (
               <div className="absolute top-4 right-4 z-40 bg-card/90 border border-white/10 p-3 rounded-lg shadow-xl backdrop-blur-sm animate-in fade-in slide-in-from-top-2">
                    <div className="flex items-center gap-2 mb-2 border-b border-white/10 pb-2">
                        <Wallet size={14} className="text-primary"/>
                        <span className="text-xs font-bold text-white uppercase">Live Simulator</span>
                    </div>
                    <div className="flex gap-4">
                        <div>
                            <div className="text-[10px] text-subtext">Entry</div>
                            <div className="text-sm font-mono text-white">{position.entryPrice.toFixed(2)}</div>
                        </div>
                        <div>
                            <div className="text-[10px] text-subtext">PnL (USD)</div>
                            <div className={`text-lg font-mono font-bold ${position.pnl >= 0 ? 'text-success' : 'text-danger'}`}>
                                {position.pnl >= 0 ? '+' : ''}{position.pnl.toFixed(2)}
                            </div>
                        </div>
                    </div>
               </div>
           )}

           {/* FIB INSTRUCTION OVERLAY */}
           {fibTool.isActive && (
               <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-card/90 border border-white/10 px-4 py-2 rounded-full shadow-xl flex items-center gap-2 animate-pulse pointer-events-none">
                   <Ruler size={14} className="text-primary" />
                   <span className="text-xs font-bold text-white">
                       {fibTool.step === 'START' ? 'CLICK START POINT (SWING LOW/HIGH)' : fibTool.step === 'END' ? 'CLICK END POINT' : 'FIB LEVELS DRAWN'}
                   </span>
               </div>
           )}

           {/* SMART TRADE ASSISTANT CARD */}
           {analysis.signal !== 'NEUTRAL' && analysis.signal !== 'DO_NOT_TRADE' && (
              <div className="absolute top-4 left-4 z-40 bg-card/95 border border-white/10 p-3 rounded-lg shadow-xl backdrop-blur-md max-w-[220px] animate-in fade-in slide-in-from-left-2">
                  <div className={`flex items-center gap-2 mb-2 border-b border-white/10 pb-1 ${analysis.signal.includes('LONG') ? 'text-success' : 'text-danger'}`}>
                      <AlertTriangle size={14} />
                      <span className="text-xs font-black uppercase">TRADE ASSISTANT</span>
                  </div>
                  
                  <div className="space-y-2">
                      <div className="flex justify-between items-center text-xs">
                         <span className="text-subtext">Stop Loss</span>
                         <span className="font-mono font-bold text-danger">{analysis.stopLoss.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                         <span className="text-subtext">Take Profit</span>
                         <span className="font-mono font-bold text-success">{analysis.takeProfit.toFixed(2)}</span>
                      </div>
                  </div>

                  {analysis.tradeReasons.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/5">
                          {analysis.tradeReasons.map((reason, idx) => (
                              <div key={idx} className="text-[9px] text-gray-400 leading-tight mb-1">{reason}</div>
                          ))}
                      </div>
                  )}
                  
                  <div className="mt-2 text-[8px] text-subtext/50 italic text-center">
                      *Not financial advice. Trade at own risk.
                  </div>
              </div>
           )}

           <TradingChart 
                onAnalysisUpdate={setAnalysis} 
                timeframe={timeframe} 
                fibToolState={fibTool}
                onFibComplete={handleFibClick}
           />
           
           <div className="absolute top-2 left-2 z-20 pointer-events-none opacity-60">
               <span className="text-[10px] font-mono text-subtext flex items-center gap-2">
                   <div className={`w-3 h-0.5 ${analysis.marketPhase === 'BULL_PHASE' ? 'bg-success' : 'bg-danger'}`}></div> 
                   HULL MA (NO LAG)
               </span>
           </div>

           <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[#1e2329]/80 backdrop-blur-sm px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
                <Clock size={12} className="text-primary animate-pulse" />
                <span className="text-[10px] text-subtext font-bold uppercase tracking-wider">NEXT CANDLE:</span>
                <span className="text-sm font-mono font-bold text-white tracking-widest">{timeLeft}</span>
           </div>
        </div>

        <button 
            onClick={() => setIsPanelOpen(!isPanelOpen)}
            className="absolute bottom-0 left-1/2 -translate-x-1/2 -translate-y-[100%] z-50 bg-card border border-input border-b-0 rounded-t-lg px-3 py-1 text-subtext hover:text-white transition-colors flex items-center gap-1 text-[10px] uppercase font-bold"
            style={{ bottom: isPanelOpen ? 'auto' : '0', top: isPanelOpen ? '-24px' : 'auto', transform: isPanelOpen ? 'translateX(-50%)' : 'translateX(-50%) translateY(0)' }}
        >
            {isPanelOpen ? <><ChevronDown size={12}/> Hide Panel</> : <><ChevronUp size={12}/> Show Panel</>}
        </button>

        <div 
            className={`shrink-0 bg-card border-t border-input relative z-30 transition-all duration-300 ease-in-out ${isPanelOpen ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 h-0 overflow-hidden'}`}
        >
          {isPanelOpen && (
              <Calculator 
                priceData={priceData} 
                activePosition={position}
                onExecuteTrade={executeTrade}
                onToggleHistory={() => setIsHistoryOpen(true)}
              />
          )}
        </div>

      </main>
    </div>
  );
};

export default App;
