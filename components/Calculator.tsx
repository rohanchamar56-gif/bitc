
import React, { useState, useEffect } from 'react';
import { TradeSide, TradeInputs, TradeCalculations, PriceData, ActivePosition } from '../types';
import { TrendingUp, TrendingDown, Square, Crosshair, History } from 'lucide-react';

interface CalculatorProps {
  priceData: PriceData;
  activePosition: ActivePosition;
  onExecuteTrade: (side: TradeSide, sizeBTC: number, leverage: number) => void;
  onToggleHistory: () => void;
}

const LOT_CONVERSION = 0.0001;

const Calculator: React.FC<CalculatorProps> = ({ priceData, activePosition, onExecuteTrade, onToggleHistory }) => {
  const [side, setSide] = useState<TradeSide>(TradeSide.LONG);
  const [inputs, setInputs] = useState<TradeInputs>({
    lots: 10,
    leverage: 50,
    riskPercent: 10,
    rewardPercent: 20,
  });

  const [results, setResults] = useState<TradeCalculations>({
    positionSizeBTC: 0,
    marginRequired: 0,
    riskAmount: 0,
    rewardAmount: 0,
  });

  useEffect(() => {
    if (priceData.price === 0) return;
    const positionSizeBTC = inputs.lots * LOT_CONVERSION;
    const marginRequired = (priceData.price * positionSizeBTC) / inputs.leverage;
    const riskAmount = marginRequired * (inputs.riskPercent / 100);
    const rewardAmount = marginRequired * (inputs.rewardPercent / 100);

    setResults({ positionSizeBTC, marginRequired, riskAmount, rewardAmount });
  }, [inputs, priceData.price, side]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>, field: keyof TradeInputs) => {
    let value = parseFloat(e.target.value);
    if (isNaN(value)) value = 0;
    if (value < 0) value = 0;
    setInputs(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="p-3 md:p-4 max-w-[1800px] mx-auto">
      <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
        
        {/* 1. Control Deck */}
        <div className="flex bg-input p-1 rounded-lg shrink-0 w-full lg:w-48 h-[42px]">
          <button
            onClick={() => setSide(TradeSide.LONG)}
            disabled={activePosition.isOpen}
            className={`flex-1 rounded-md text-sm font-bold flex items-center justify-center gap-1 transition-all ${
              side === TradeSide.LONG ? 'bg-success text-white shadow-lg' : 'text-subtext hover:text-white disabled:opacity-50'
            }`}
          >
            <TrendingUp size={14} /> Long
          </button>
          <button
            onClick={() => setSide(TradeSide.SHORT)}
            disabled={activePosition.isOpen}
            className={`flex-1 rounded-md text-sm font-bold flex items-center justify-center gap-1 transition-all ${
              side === TradeSide.SHORT ? 'bg-danger text-white shadow-lg' : 'text-subtext hover:text-white disabled:opacity-50'
            }`}
          >
            <TrendingDown size={14} /> Short
          </button>
        </div>

        {/* 2. Inputs Row */}
        <div className="grid grid-cols-4 gap-2 md:gap-4 flex-1">
          <InputGroup 
            label="Lots" 
            subLabel="(1=0.0001)"
            value={inputs.lots} 
            onChange={(e: any) => handleInputChange(e, 'lots')} 
          />
          <InputGroup 
            label="Lev" 
            subLabel="(x)"
            value={inputs.leverage} 
            onChange={(e: any) => handleInputChange(e, 'leverage')} 
          />
          <InputGroup 
            label="Risk" 
            subLabel="(%)"
            value={inputs.riskPercent} 
            onChange={(e: any) => handleInputChange(e, 'riskPercent')} 
            borderColor="focus:border-danger" 
            textColor="text-danger"
          />
          <InputGroup 
            label="Reward" 
            subLabel="(%)"
            value={inputs.rewardPercent} 
            onChange={(e: any) => handleInputChange(e, 'rewardPercent')} 
            borderColor="focus:border-success" 
            textColor="text-success"
          />
        </div>

        {/* 3. Stats & Actions */}
        <div className="flex gap-2 lg:gap-4 w-full lg:w-auto">
            {/* Stats */}
            <div className="bg-[#131619] rounded-lg p-2 flex flex-col justify-center gap-1 flex-1 lg:min-w-[140px] border border-white/5">
                <div className="flex justify-between items-center text-[10px] text-subtext uppercase font-semibold">
                    <span>Margin</span>
                    <span className="text-white font-mono">${results.marginRequired.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-[10px] text-subtext uppercase font-semibold">
                    <span>Target</span>
                    <span className="text-success font-mono">+${results.rewardAmount.toFixed(2)}</span>
                </div>
            </div>

            {/* History Button */}
            <button 
                onClick={onToggleHistory}
                className="bg-input hover:bg-input/80 w-[42px] h-[42px] lg:h-auto rounded-lg flex items-center justify-center text-subtext hover:text-white transition-all"
                title="Trade History"
            >
                <History size={18} />
            </button>

            {/* Action Button */}
            <button
                onClick={() => onExecuteTrade(side, results.positionSizeBTC, inputs.leverage)}
                className={`h-[42px] lg:h-auto px-6 rounded-lg font-black uppercase text-sm tracking-wider flex items-center gap-2 shadow-lg hover:brightness-110 active:scale-95 transition-all ${
                    activePosition.isOpen 
                    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' 
                    : side === TradeSide.LONG 
                        ? 'bg-success text-white' 
                        : 'bg-danger text-white'
                }`}
            >
                {activePosition.isOpen ? (
                    <>
                        <Square size={16} fill="currentColor" /> Close
                    </>
                ) : (
                    <>
                        <Crosshair size={18} /> Enter {side}
                    </>
                )}
            </button>
        </div>

      </div>
    </div>
  );
};

const InputGroup = ({ label, subLabel, value, onChange, borderColor = "focus:border-primary", textColor = "text-white" }: any) => (
  <div className="space-y-0.5">
    <div className="flex justify-between items-end px-1">
        <label className="text-[10px] text-subtext uppercase font-bold">{label}</label>
        {subLabel && <span className="text-[9px] text-subtext/60 hidden sm:inline">{subLabel}</span>}
    </div>
    <input
      type="number"
      value={value}
      onChange={onChange}
      className={`w-full bg-input ${textColor} text-sm font-bold border border-transparent ${borderColor} rounded px-2 py-2 outline-none font-mono transition-all text-center focus:bg-input/80`}
    />
  </div>
);

export default Calculator;
