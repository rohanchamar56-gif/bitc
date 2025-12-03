
import { SignalType, MarketAnalysis, ProjectionPoint } from '../types';

// --- MATH HELPERS ---

const calculateSMA = (data: number[], period: number): number[] => {
    if (data.length < period) return [];
    const sma = [];
    for (let i = period - 1; i < data.length; i++) {
        let sum = 0;
        for (let j = 0; j < period; j++) sum += data[i - j];
        sma.push(sum / period);
    }
    return sma;
};

const calculateEMA = (data: number[], period: number): number[] => {
    if (data.length === 0) return [];
    const k = 2 / (period + 1);
    const emaArray = [data[0]];
    for (let i = 1; i < data.length; i++) {
        emaArray.push(data[i] * k + emaArray[i - 1] * (1 - k));
    }
    return emaArray;
};

const calculateWMA = (data: number[], period: number): number[] => {
    if (data.length < period) return [];
    const wma = [];
    const denominator = (period * (period + 1)) / 2;
    for (let i = period - 1; i < data.length; i++) {
        let sum = 0;
        for (let j = 0; j < period; j++) sum += data[i - j] * (period - j);
        wma.push(sum / denominator);
    }
    return wma;
};

const calculateHMA = (data: number[], period: number): number[] => {
    if (data.length < period) return [];
    const wmaHalf = calculateWMA(data, Math.floor(period / 2));
    const wmaFull = calculateWMA(data, period);
    const offset = wmaHalf.length - wmaFull.length;
    const rawHma = [];
    for(let i=0; i<wmaFull.length; i++) {
        rawHma.push((2 * wmaHalf[i + offset]) - wmaFull[i]);
    }
    return calculateWMA(rawHma, Math.floor(Math.sqrt(period)));
};

export const calculateRSI = (prices: number[], period: number = 14): number[] => {
  if (prices.length < period + 1) return Array(prices.length).fill(50);
  const rsiArray = [];
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
      const diff = prices[i] - prices[i-1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  
  for(let k=0; k<period; k++) rsiArray.push(50);
  rsiArray.push(100 - (100 / (1 + (avgGain / (avgLoss || 1)))));

  for (let i = period + 1; i < prices.length; i++) {
      const diff = prices[i] - prices[i - 1];
      const currentGain = diff > 0 ? diff : 0;
      const currentLoss = diff < 0 ? -diff : 0;
      avgGain = ((avgGain * (period - 1)) + currentGain) / period;
      avgLoss = ((avgLoss * (period - 1)) + currentLoss) / period;
      const rs = avgGain / (avgLoss || 0.0001);
      rsiArray.push(100 - (100 / (1 + rs)));
  }
  return rsiArray;
};

const calculateStochRSI = (rsi: number[], period: number = 14): number[] => {
    const stochRsi = [];
    for (let i = 0; i < rsi.length; i++) {
        if (i < period) {
            stochRsi.push(50);
            continue;
        }
        const slice = rsi.slice(i - period + 1, i + 1);
        const min = Math.min(...slice);
        const max = Math.max(...slice);
        const k = ((rsi[i] - min) / ((max - min) || 1)) * 100;
        stochRsi.push(k);
    }
    return stochRsi;
};

const calculateVWMA = (closes: number[], volumes: number[], period: number = 20): number[] => {
    if (closes.length < period) return [];
    const vwma = [];
    for (let i = period - 1; i < closes.length; i++) {
        let sumPv = 0;
        let sumV = 0;
        for (let j = 0; j < period; j++) {
            sumPv += closes[i - j] * volumes[i - j];
            sumV += volumes[i - j];
        }
        vwma.push(sumPv / (sumV || 1));
    }
    return vwma;
};

const calculateMACD = (closes: number[], fast: number = 12, slow: number = 26, sig: number = 9) => {
    const emaFast = calculateEMA(closes, fast);
    const emaSlow = calculateEMA(closes, slow);
    
    const diff = emaFast.length - emaSlow.length;
    const macdLine = [];
    for(let i=0; i<emaSlow.length; i++) {
        macdLine.push(emaFast[i + diff] - emaSlow[i]);
    }
    
    const signalLine = calculateEMA(macdLine, sig);
    return { macdLine, signalLine };
};

const calculateBB = (closes: number[], period: number = 20, mult: number = 2) => {
    const sma = calculateSMA(closes, period);
    const upper = [];
    const lower = [];
    
    const offset = closes.length - sma.length;
    
    for(let i=0; i<sma.length; i++) {
        const slice = closes.slice(i + offset - period + 1, i + offset + 1);
        const mean = sma[i];
        const sqDiffs = slice.map(val => Math.pow(val - mean, 2));
        const avgSqDiff = sqDiffs.reduce((a, b) => a + b, 0) / period;
        const stdDev = Math.sqrt(avgSqDiff);
        
        upper.push(mean + (stdDev * mult));
        lower.push(mean - (stdDev * mult));
    }
    return { upper, lower, basis: sma };
};

const calculateADX = (highs: number[], lows: number[], closes: number[], period: number = 14) => {
    const tr = [];
    const dmPlus = [];
    const dmMinus = [];

    for(let i=1; i<highs.length; i++) {
        const h = highs[i];
        const l = lows[i];
        const prevH = highs[i-1];
        const prevL = lows[i-1];
        const prevC = closes[i-1];

        tr.push(Math.max(h - l, Math.abs(h - prevC), Math.abs(l - prevC)));
        
        const diffH = h - prevH;
        const diffL = prevL - l;
        
        if (diffH > diffL && diffH > 0) dmPlus.push(diffH);
        else dmPlus.push(0);

        if (diffL > diffH && diffL > 0) dmMinus.push(diffL);
        else dmMinus.push(0);
    }

    const trSmooth = calculateEMA(tr, period);
    const dmPlusSmooth = calculateEMA(dmPlus, period);
    const dmMinusSmooth = calculateEMA(dmMinus, period);

    const dx = [];
    const minLen = Math.min(trSmooth.length, dmPlusSmooth.length, dmMinusSmooth.length);
    
    for(let i=0; i<minLen; i++) {
        const diPlus = (dmPlusSmooth[i] / (trSmooth[i] || 1)) * 100;
        const diMinus = (dmMinusSmooth[i] / (trSmooth[i] || 1)) * 100;
        const sum = diPlus + diMinus;
        const val = sum === 0 ? 0 : (Math.abs(diPlus - diMinus) / sum) * 100;
        dx.push(val);
    }
    
    return calculateEMA(dx, period);
};

const calculateHeikinAshi = (opens: number[], highs: number[], lows: number[], closes: number[]) => {
    const haCloses = [];
    const haOpens = [];
    
    haOpens.push(opens[0]);
    haCloses.push((opens[0] + highs[0] + lows[0] + closes[0]) / 4);
    
    for(let i=1; i<closes.length; i++) {
        const haClose = (opens[i] + highs[i] + lows[i] + closes[i]) / 4;
        const haOpen = (haOpens[i-1] + haCloses[i-1]) / 2;
        haCloses.push(haClose);
        haOpens.push(haOpen);
    }
    return { haOpens, haCloses };
};

const calculateATR = (highs: number[], lows: number[], closes: number[], period: number = 14): number => {
    if (highs.length < period + 1) return 0;
    const trs = [];
    for(let i=1; i<highs.length; i++) {
        const tr = Math.max(highs[i] - lows[i], Math.abs(highs[i] - closes[i-1]), Math.abs(lows[i] - closes[i-1]));
        trs.push(tr);
    }
    const atrArray = calculateEMA(trs, period);
    return atrArray[atrArray.length - 1] || 0;
};

const calculateWinRate = (prices: number[], signals: SignalType[]): number => {
    let wins = 0;
    let total = 0;
    const lookahead = 3; 
    
    for (let i = 100; i < signals.length - lookahead; i++) {
        const sig = signals[i];
        if (sig === 'NEUTRAL' || sig === 'DO_NOT_TRADE') continue;
        
        const entryPrice = prices[i];
        let maxProfit = 0;
        
        for(let j=1; j<=lookahead; j++) {
            const futurePrice = prices[i+j];
            if (sig.includes('LONG')) {
                if (futurePrice > entryPrice) maxProfit = Math.max(maxProfit, futurePrice - entryPrice);
            } else {
                if (futurePrice < entryPrice) maxProfit = Math.max(maxProfit, entryPrice - futurePrice);
            }
        }
        if (maxProfit > 0) wins++;
        total++;
    }
    return total === 0 ? 0 : Math.round((wins / total) * 100);
}

// --- MAIN ENGINE ---

export const analyzeMarket = (prices: number[], highs: number[], lows: number[], volumes: number[]): MarketAnalysis => {
  const len = prices.length;
  if (len < 200) {
     return { 
        signal: 'NEUTRAL', trend: 'CHOPPY', marketPhase: 'BULL_PHASE', 
        rsi: 50, stochRsi: 50, williamsR: -50, hma: 0, adx: 0, macd: 0, trendStrength: 0,
        divergence: 'NONE', prediction: 'LOADING DATA...', confidence: 0, 
        buyPressure: 50, sellPressure: 50, winRate: 0, targetPrice: 0,
        support: 0, resistance: 0, isWhale: false, detectedEvent: '', stopLoss: 0, takeProfit: 0, tradeReasons: [], projectionPoints: []
    };
  }

  // Indicators
  const hmaArray = calculateHMA(prices, 21);
  const ema200Array = calculateEMA(prices, 200);
  const rsiArray = calculateRSI(prices, 14);
  const stochRsiArray = calculateStochRSI(rsiArray, 14);
  const vwmaArray = calculateVWMA(prices, volumes, 20);
  const { macdLine, signalLine } = calculateMACD(prices, 12, 26, 9);
  const { upper, lower, basis } = calculateBB(prices, 20, 2);
  const adxArray = calculateADX(highs, lows, prices, 14);
  const { haOpens, haCloses } = calculateHeikinAshi(prices, highs, lows, prices);
  const atr = calculateATR(highs, lows, prices, 14);
  
  // Latest Values
  const currentPrice = prices[len - 1];
  const high = highs[len - 1];
  const low = lows[len - 1];
  const hma = hmaArray[hmaArray.length - 1];
  const prevHma = hmaArray[hmaArray.length - 2] || hma;
  const ema200 = ema200Array[ema200Array.length - 1];
  const rsi = rsiArray[rsiArray.length - 1];
  const stochRsi = stochRsiArray[stochRsiArray.length - 1];
  const vwma = vwmaArray[vwmaArray.length - 1];
  const macd = macdLine[macdLine.length - 1];
  const sig = signalLine[signalLine.length - 1];
  const bbUpper = upper[upper.length - 1];
  const bbLower = lower[lower.length - 1];
  const bbBasis = basis[basis.length - 1];
  const adx = adxArray[adxArray.length - 1];
  const haClose = haCloses[haCloses.length - 1];
  const haOpen = haOpens[haOpens.length - 1];

  // AI Projection (Refined)
  // Generates 10 future price points based on Trend, Momentum and Mean Reversion
  const projectedPrices: number[] = [];
  
  // 1. Linear Trend (Slope) - Optimized for scalping (last 10 candles)
  const slopePeriod = 10;
  const yReg = prices.slice(-slopePeriod);
  const nReg = yReg.length;
  let sX = 0, sY = 0, sXY = 0, sXX = 0;
  for (let i = 0; i < nReg; i++) {
        sX += i;
        sY += yReg[i];
        sXY += i * yReg[i];
        sXX += i * i;
  }
  const slope = (nReg * sXY - sX * sY) / (nReg * sXX - sX * sX);

  // 2. Projection Factors
  const bbRange = bbUpper - bbLower;
  const stochBias = (50 - stochRsi) / 100; // -0.5 to 0.5 (Positive = Oversold = Push Up)
  
  let tempPrice = currentPrice;

  for (let i = 1; i <= 10; i++) {
        // Base: Continue current linear trend
        let delta = slope;

        // Force 1: Gravity (Mean Reversion)
        // If price is far from SMA (Basis), pull it back.
        const distToMean = bbBasis - tempPrice;
        delta += distToMean * 0.1; // 10% pull towards mean per step

        // Force 2: Momentum Curve (StochRSI)
        // Immediate directional bias that decays over time
        // Scaled by volatility (bbRange)
        const momentum = (stochBias * bbRange * 0.05) * Math.exp(-0.2 * i);
        delta += momentum;

        // Force 3: Wall Bounce
        // If projection hits bands, apply reverse force
        if (tempPrice > bbUpper) delta -= (tempPrice - bbUpper) * 0.5;
        if (tempPrice < bbLower) delta += (bbLower - tempPrice) * 0.5;

        tempPrice += delta;
        projectedPrices.push(tempPrice);
  }
  
  // Map to ProjectionPoint structure (Chart component will assign real timestamps)
  const projectionPoints: ProjectionPoint[] = projectedPrices.map((val, idx) => ({
      time: idx + 1, // Relative offset
      value: val
  }));
  
  // Support/Resistance 
  const support = bbLower;
  const resistance = bbUpper;

  // Whale Detection
  const avgVol = volumes.slice(-21, -1).reduce((a, b) => a + b, 0) / 20;
  const currentVol = volumes[len - 1];
  const isWhale = currentVol > (avgVol * 3);

  // --- EVENT DETECTOR (HIGH/LOW/BREAKOUT) ---
  let detectedEvent = '';
  if (currentPrice >= bbUpper * 0.999 && rsi > 70) {
      detectedEvent = 'POTENTIAL TOP';
  } 
  else if (currentPrice <= bbLower * 1.001 && rsi < 30) {
      detectedEvent = 'POTENTIAL BOTTOM';
  }
  else if (currentPrice > resistance && currentVol > avgVol * 1.5) {
      detectedEvent = 'BREAKOUT UP';
  }
  else if (currentPrice < support && currentVol > avgVol * 1.5) {
      detectedEvent = 'BREAKOUT DOWN';
  }

  // --- STRICT SCORING ENGINE ---
  let bullScore = 0;
  let bearScore = 0;
  let tradeReasons: string[] = [];

  const isBullTrend = currentPrice > ema200;
  
  if (isBullTrend) {
      bullScore += 20; 
      tradeReasons.push("✅ Bull Trend (Above EMA200)");
  } else {
      bearScore += 20;
      tradeReasons.push("✅ Bear Trend (Below EMA200)");
  }

  if (macd > sig) {
      bullScore += 15;
      if (macd > 0 && sig > 0) tradeReasons.push("✅ Momentum UP");
  } else {
      bearScore += 15;
      if (macd < 0 && sig < 0) tradeReasons.push("✅ Momentum DOWN");
  }

  if (currentPrice > vwma) bullScore += 10;
  else bearScore += 10;

  if (hma > prevHma) bullScore += 15;
  else bearScore += 15;

  if (stochRsi < 20) {
      bullScore += 10; 
      tradeReasons.push("✅ Oversold (Buying Opportunity)");
  }
  if (stochRsi > 80) {
      bearScore += 10; 
      tradeReasons.push("✅ Overbought (Selling Opportunity)");
  }

  if (haClose > haOpen) bullScore += 10;
  else bearScore += 10;
  
  if (isWhale) tradeReasons.push("🐋 WHALE VOLUME");

  const isChoppy = adx < 25; 
  
  let signal: SignalType = 'NEUTRAL';
  let prediction = 'WAITING';
  let targetPrice = 0;
  let stopLoss = 0;
  let takeProfit = 0;

  const totalScore = bullScore - bearScore; 

  if (isChoppy) {
      signal = 'DO_NOT_TRADE';
      prediction = '🛑 CHOPPY MARKET';
      targetPrice = currentPrice;
      tradeReasons = ["⛔ Low Volatility (ADX < 25)"];
  } else {
      const SNIPER_THRESHOLD = 75; 
      const BUY_THRESHOLD = 35;    
      const SELL_THRESHOLD = -35;  

      if (isBullTrend) {
          if (totalScore > SNIPER_THRESHOLD) {
              signal = 'SNIPER_LONG';
              prediction = '🚀 SNIPER BUY';
              targetPrice = resistance; 
              stopLoss = currentPrice - (atr * 1.5);
              takeProfit = currentPrice + (atr * 2);
          } else if (totalScore > BUY_THRESHOLD) {
              signal = 'LONG';
              prediction = '↗ BUY LIKELY';
              targetPrice = (currentPrice + bbUpper) / 2;
              stopLoss = currentPrice - atr;
              takeProfit = currentPrice + (atr * 1.5);
          } else if (totalScore < -70) { 
              signal = 'SHORT'; 
              prediction = '↘ PULLBACK SELL';
              targetPrice = vwma; 
              stopLoss = currentPrice + atr;
              takeProfit = currentPrice - atr;
          } else {
              signal = 'NEUTRAL';
              prediction = '⏳ HOLD / WAIT';
              tradeReasons = ["⏳ Waiting for better confluence"];
          }
      } 
      else {
          if (totalScore < -SNIPER_THRESHOLD) {
              signal = 'SNIPER_SHORT';
              prediction = '🩸 SNIPER SELL';
              targetPrice = support; 
              stopLoss = currentPrice + (atr * 1.5);
              takeProfit = currentPrice - (atr * 2);
          } else if (totalScore < SELL_THRESHOLD) {
              signal = 'SHORT';
              prediction = '↘ SELL LIKELY';
              targetPrice = (currentPrice + bbLower) / 2;
              stopLoss = currentPrice + atr;
              takeProfit = currentPrice - (atr * 1.5);
          } else if (totalScore > 70) { 
              signal = 'LONG'; 
              prediction = '↗ BOUNCE BUY';
              targetPrice = vwma;
              stopLoss = currentPrice - atr;
              takeProfit = currentPrice + atr;
          } else {
              signal = 'NEUTRAL';
              prediction = '⏳ HOLD / WAIT';
              tradeReasons = ["⏳ Waiting for better confluence"];
          }
      }
  }

  // Win Rate Backtest Logic
  const pastSignals: SignalType[] = [];
  for(let i=0; i<len; i++) {
     const p = prices[i];
     const h = hmaArray[i] || p;
     const v = vwmaArray[i] || p;
     let s: SignalType = 'NEUTRAL';
     const diff = Math.abs(p - h);
     const threshold = p * 0.0002; 
     
     if (p > h && p > v && diff > threshold) s = 'LONG';
     else if (p < h && p < v && diff > threshold) s = 'SHORT';
     pastSignals.push(s);
  }
  const winRate = calculateWinRate(prices, pastSignals);

  const confidence = Math.min(Math.abs(totalScore), 99);

  return {
    signal,
    trend: currentPrice > ema200 ? 'STRONG_UP' : 'STRONG_DOWN',
    marketPhase: currentPrice > ema200 ? 'BULL_PHASE' : 'BEAR_PHASE',
    rsi,
    stochRsi,
    williamsR: 0,
    hma,
    adx,
    macd,
    trendStrength: Math.round(adx),
    divergence: 'NONE',
    prediction,
    confidence,
    buyPressure: Math.round((bullScore / (bullScore + bearScore || 1)) * 100),
    sellPressure: Math.round((bearScore / (bullScore + bearScore || 1)) * 100),
    winRate,
    targetPrice,
    support, 
    resistance, 
    isWhale,
    detectedEvent,
    stopLoss,
    takeProfit,
    tradeReasons,
    projectionPoints
  };
};
