
export enum TradeSide {
    LONG = 'LONG',
    SHORT = 'SHORT'
}

export interface TradeInputs {
    lots: number;
    leverage: number;
    riskPercent: number;
    rewardPercent: number;
}

export interface TradeCalculations {
    positionSizeBTC: number;
    marginRequired: number;
    riskAmount: number;
    rewardAmount: number;
}

export interface PriceData {
    price: number;
    prevPrice: number;
    direction: 'up' | 'down' | 'neutral';
}

export type SignalType = 'SNIPER_LONG' | 'LONG' | 'NEUTRAL' | 'SHORT' | 'SNIPER_SHORT' | 'DO_NOT_TRADE';

export interface ProjectionPoint {
    time: number;
    value: number;
}

export interface FibPoint {
    price: number;
    time: number;
}

export interface FibToolState {
    isActive: boolean;
    step: 'START' | 'END' | 'DONE'; // START = waiting for 1st click, END = waiting for 2nd
    startPoint: FibPoint | null;
    endPoint: FibPoint | null;
}

export interface MarketAnalysis {
    signal: SignalType;
    trend: 'STRONG_UP' | 'WEAK_UP' | 'CHOPPY' | 'WEAK_DOWN' | 'STRONG_DOWN';
    marketPhase: 'BULL_PHASE' | 'BEAR_PHASE';
    rsi: number;
    stochRsi: number;
    williamsR: number; 
    hma: number; 
    adx: number; 
    macd: number; 
    trendStrength: number; 
    divergence: 'BULLISH' | 'BEARISH' | 'NONE'; 
    prediction: string;
    confidence: number;   
    buyPressure: number;
    sellPressure: number;
    winRate: number;
    targetPrice: number;
    support: number; 
    resistance: number;
    isWhale: boolean;
    detectedEvent: string; 
    stopLoss: number;
    takeProfit: number;
    tradeReasons: string[];
    projectionPoints: ProjectionPoint[]; // AI Future Path
}

export interface ActivePosition {
    id: string; // Unique ID for tracking
    side: TradeSide;
    entryPrice: number;
    sizeBTC: number;
    leverage: number;
    isOpen: boolean;
    pnl: number;
    startTime: number;
}

export interface ClosedTrade {
    id: string;
    side: TradeSide;
    entryPrice: number;
    exitPrice: number;
    pnl: number;
    timestamp: number;
}

export interface ChartMarker {
    time: number;
    position: 'aboveBar' | 'belowBar';
    color: string;
    shape: 'arrowUp' | 'arrowDown';
    text: string;
}

export type Timeframe = '1m' | '3m' | '5m' | '15m' | '30m' | '1h';

// --- ALERTS SYSTEM ---
export type AlertType = 'PRICE' | 'RSI' | 'ADX';
export type AlertCondition = 'ABOVE' | 'BELOW';

export interface TradingAlert {
    id: string;
    type: AlertType;
    condition: AlertCondition;
    value: number;
    soundEnabled: boolean;
    isTriggered: boolean;
    createdAt: number;
}
