
import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, CrosshairMode, LineStyle } from 'lightweight-charts';
import { analyzeMarket, calculateRSI } from '../utils/indicators';
import { MarketAnalysis, ChartMarker, Timeframe, FibToolState } from '../types';

interface TradingChartProps {
  onAnalysisUpdate: (analysis: MarketAnalysis) => void;
  timeframe: Timeframe;
  fibToolState: FibToolState;
  onFibComplete: (startPrice: number, endPrice: number) => void;
}

const TradingChart: React.FC<TradingChartProps> = ({ onAnalysisUpdate, timeframe, fibToolState, onFibComplete }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<any>(null);
  const candleSeriesRef = useRef<any>(null);
  const predictionSeriesRef = useRef<any>(null); // AI Prediction Line
  const supportLineRef = useRef<any>(null);
  const resistanceLineRef = useRef<any>(null);
  const slLineRef = useRef<any>(null);
  const tpLineRef = useRef<any>(null);
  
  // Refs for Fibonacci Lines
  const fibLinesRef = useRef<any[]>([]);

  const historyRef = useRef<{
    closes: number[],
    highs: number[],
    lows: number[],
    volumes: number[]
  }>({ closes: [], highs: [], lows: [], volumes: [] });

  const markersRef = useRef<ChartMarker[]>([]);

  // Effect to handle Drawing Fib Lines when state changes
  useEffect(() => {
    if (!candleSeriesRef.current) return;
    
    // Clear existing lines if tool is reset or starting new
    if (fibToolState.step === 'START') {
        fibLinesRef.current.forEach(line => candleSeriesRef.current.removePriceLine(line));
        fibLinesRef.current = [];
    }

    // Draw lines if we have both points
    if (fibToolState.step === 'DONE' && fibToolState.startPoint && fibToolState.endPoint) {
        // Clear previous to avoid duplicates if re-rendering
        fibLinesRef.current.forEach(line => candleSeriesRef.current.removePriceLine(line));
        fibLinesRef.current = [];

        const high = Math.max(fibToolState.startPoint.price, fibToolState.endPoint.price);
        const low = Math.min(fibToolState.startPoint.price, fibToolState.endPoint.price);
        const diff = high - low;
        const isUptrend = fibToolState.endPoint.price > fibToolState.startPoint.price; // Drew from low to high?

        const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        
        levels.forEach(level => {
            let priceLevel = 0;
            if (isUptrend) {
                // Low to High. 
                // Level 0 = High Price. Level 1 = Low Price.
                priceLevel = high - (diff * level);
            } else {
                // High to Low.
                // Level 0 = Low Price. Level 1 = High Price.
                priceLevel = low + (diff * level);
            }

            const color = level === 0.5 || level === 0.618 ? '#fcd535' : 'rgba(132, 142, 156, 0.5)';
            const lineWidth = level === 0.5 || level === 0.618 ? 2 : 1;

            const line = candleSeriesRef.current.createPriceLine({
                price: priceLevel,
                color: color,
                lineWidth: lineWidth,
                lineStyle: LineStyle.Solid,
                axisLabelVisible: true,
                title: `Fib ${level.toFixed(3)}`,
            });
            fibLinesRef.current.push(line);
        });
    }
  }, [fibToolState]);


  useEffect(() => {
    if (!chartContainerRef.current) return;
    let isMounted = true;
    let ws: WebSocket | null = null;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0b0e11' },
        textColor: '#848e9c',
      },
      grid: {
        vertLines: { color: '#1e2329' },
        horzLines: { color: '#1e2329' },
      },
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight,
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderColor: '#2b3139',
      },
      rightPriceScale: {
        borderColor: '#2b3139',
        scaleMargins: {
            top: 0.1, 
            bottom: 0.1, // Full height utilization
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
    });
    
    chartInstanceRef.current = chart;

    // --- CLICK HANDLER FOR FIB TOOL ---
    chart.subscribeClick((param) => {
        if (!param.point || !candleSeriesRef.current) return;
        
        // Only react if tool is active and not finished
        // We capture the current fibToolState from the parent context via props, but since this closure is created once,
        // we are relying on the parent to manage the tool state and pass callbacks or rebuild the chart (which we do on timeframe change).
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#0ecb81',
      downColor: '#f6465d',
      borderDownColor: '#f6465d',
      borderUpColor: '#0ecb81',
      wickDownColor: '#f6465d',
      wickUpColor: '#0ecb81',
    });
    candleSeriesRef.current = candleSeries;

    // AI Prediction Series (Purple Dotted Line)
    const predictionSeries = chart.addLineSeries({
        color: '#a855f7', // Purple
        lineWidth: 2,
        lineStyle: LineStyle.Dotted,
        title: 'AI PROJECTION',
        crosshairMarkerVisible: false,
    });
    predictionSeriesRef.current = predictionSeries;

    const handleResize = () => {
      if (chartContainerRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({ width: chartContainerRef.current.clientWidth, height: chartContainerRef.current.clientHeight });
      }
    };
    window.addEventListener('resize', handleResize);

    const updateMarkers = (time: number, signal: string, detectedEvent: string) => {
        const existingMarkerIndex = markersRef.current.findIndex(m => m.time === time);
        
        let marker: ChartMarker | null = null;
             
        if (signal === 'SNIPER_LONG') {
             marker = { time, position: 'belowBar', color: '#00ff00', shape: 'arrowUp', text: 'SNIPER BUY' };
        } else if (signal === 'LONG') {
             marker = { time, position: 'belowBar', color: '#0ecb81', shape: 'arrowUp', text: 'UP' };
        } else if (signal === 'SNIPER_SHORT') {
             marker = { time, position: 'aboveBar', color: '#ff0000', shape: 'arrowDown', text: 'SNIPER SELL' };
        } else if (signal === 'SHORT') {
             marker = { time, position: 'aboveBar', color: '#f6465d', shape: 'arrowDown', text: 'DN' };
        }

        if (detectedEvent.includes('TOP')) {
             marker = { time, position: 'aboveBar', color: '#f97316', shape: 'arrowDown', text: 'TOP?' };
        } else if (detectedEvent.includes('BOTTOM')) {
             marker = { time, position: 'belowBar', color: '#06b6d4', shape: 'arrowUp', text: 'BOT?' };
        }

        if (marker) {
             if (existingMarkerIndex !== -1) {
                 markersRef.current[existingMarkerIndex] = marker;
             } else {
                 markersRef.current.push(marker);
             }
             if (markersRef.current.length > 100) {
                 markersRef.current = markersRef.current.slice(-100);
             }
             candleSeries.setMarkers(markersRef.current);
        }
    };

    const updateChartLines = (analysis: MarketAnalysis) => {
        // --- STOP LOSS LINE (RED) ---
        if (analysis.stopLoss > 0) {
            if (!slLineRef.current) {
                slLineRef.current = candleSeries.createPriceLine({
                    price: analysis.stopLoss,
                    color: '#f6465d',
                    lineWidth: 2,
                    lineStyle: LineStyle.Solid,
                    axisLabelVisible: true,
                    title: 'STOP LOSS',
                });
            } else {
                slLineRef.current.applyOptions({ price: analysis.stopLoss });
            }
        } else {
            if (slLineRef.current) {
                candleSeries.removePriceLine(slLineRef.current);
                slLineRef.current = null;
            }
        }

        // --- TAKE PROFIT LINE (GREEN) ---
        if (analysis.takeProfit > 0) {
            if (!tpLineRef.current) {
                tpLineRef.current = candleSeries.createPriceLine({
                    price: analysis.takeProfit,
                    color: '#0ecb81',
                    lineWidth: 2,
                    lineStyle: LineStyle.Dashed,
                    axisLabelVisible: true,
                    title: 'TAKE PROFIT',
                });
            } else {
                tpLineRef.current.applyOptions({ price: analysis.takeProfit });
            }
        } else {
            if (tpLineRef.current) {
                candleSeries.removePriceLine(tpLineRef.current);
                tpLineRef.current = null;
            }
        }

        // --- POTENTIAL HIGH (GREEN DOTTED) ---
        if (analysis.resistance > 0) {
             if (!resistanceLineRef.current) {
                resistanceLineRef.current = candleSeries.createPriceLine({
                    price: analysis.resistance,
                    color: 'rgba(14, 203, 129, 0.4)',
                    lineWidth: 1,
                    lineStyle: LineStyle.Dotted,
                    axisLabelVisible: true,
                    title: 'POTENTIAL HIGH',
                });
             } else {
                 resistanceLineRef.current.applyOptions({ price: analysis.resistance });
             }
        }

        // --- POTENTIAL LOW (RED DOTTED) ---
        if (analysis.support > 0) {
             if (!supportLineRef.current) {
                supportLineRef.current = candleSeries.createPriceLine({
                    price: analysis.support,
                    color: 'rgba(246, 70, 93, 0.4)',
                    lineWidth: 1,
                    lineStyle: LineStyle.Dotted,
                    axisLabelVisible: true,
                    title: 'POTENTIAL LOW',
                });
             } else {
                 supportLineRef.current.applyOptions({ price: analysis.support });
             }
        }
    };

    const updateProjectionLine = (analysis: MarketAnalysis, lastCandleTime: number, currentClose: number) => {
        if (!predictionSeriesRef.current || !analysis.projectionPoints.length) return;
        
        // Determine timeframe interval in seconds
        let interval = 60; // 1m default
        switch(timeframe) {
            case '3m': interval = 180; break;
            case '5m': interval = 300; break;
            case '15m': interval = 900; break;
            case '30m': interval = 1800; break;
            case '1h': interval = 3600; break;
            default: interval = 60;
        }

        // Create dataset starting from current candle
        const data = [
            { time: lastCandleTime, value: currentClose },
            ...analysis.projectionPoints.map(p => ({
                time: lastCandleTime + (p.time * interval), // p.time is 1,2,3 offset
                value: p.value
            }))
        ];

        predictionSeriesRef.current.setData(data);
    };

    const runAnalysis = (time: number) => {
      const { closes, highs, lows, volumes } = historyRef.current;
      if (closes.length < 50) return;

      const analysis = analyzeMarket(closes, highs, lows, volumes);
      onAnalysisUpdate(analysis);
      
      const lastClose = closes[closes.length - 1];
      
      updateMarkers(time, analysis.signal, analysis.detectedEvent);
      updateChartLines(analysis);
      updateProjectionLine(analysis, time, lastClose);
    };

    markersRef.current = [];
    historyRef.current = { closes: [], highs: [], lows: [], volumes: [] };
    candleSeries.setMarkers([]);
    candleSeries.setData([]);
    predictionSeries.setData([]);

    if (slLineRef.current) { candleSeries.removePriceLine(slLineRef.current); slLineRef.current = null; }
    if (tpLineRef.current) { candleSeries.removePriceLine(tpLineRef.current); tpLineRef.current = null; }
    if (supportLineRef.current) { candleSeries.removePriceLine(supportLineRef.current); supportLineRef.current = null; }
    if (resistanceLineRef.current) { candleSeries.removePriceLine(resistanceLineRef.current); resistanceLineRef.current = null; }

    fetch(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${timeframe}&limit=500`)
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        
        const candles: any[] = [];
        const closes: number[] = [];
        const highs: number[] = [];
        const lows: number[] = [];
        const volumes: number[] = [];

        data.forEach((d: any) => {
          const time = d[0] / 1000;
          const open = parseFloat(d[1]);
          const high = parseFloat(d[2]);
          const low = parseFloat(d[3]);
          const close = parseFloat(d[4]);
          const vol = parseFloat(d[5]);
          
          candles.push({ time, open, high, low, close });
          closes.push(close);
          highs.push(high);
          lows.push(low);
          volumes.push(vol);
        });

        historyRef.current = { closes, highs, lows, volumes };
        candleSeries.setData(candles);
        
        const lastTime = candles[candles.length - 1].time;
        runAnalysis(lastTime);
        chart.timeScale().fitContent();
      })
      .catch(console.warn);

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/btcusdt@kline_${timeframe}`);
      
      ws.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const message = JSON.parse(event.data);
          const k = message.k;
          const time = k.t / 1000;
          const close = parseFloat(k.c);
          const high = parseFloat(k.h);
          const low = parseFloat(k.l);
          const vol = parseFloat(k.v);

          const candle = {
            time: time,
            open: parseFloat(k.o),
            high: high,
            low: low,
            close: close,
          };
          
          candleSeries.update(candle);
          
          const h = historyRef.current;
          
          const tempCloses = [...h.closes, close];
          const tempHighs = [...h.highs, high];
          const tempLows = [...h.lows, low];
          const tempVolumes = [...h.volumes, vol];
          
          if(tempCloses.length > 600) {
              tempCloses.shift();
              tempHighs.shift();
              tempLows.shift();
              tempVolumes.shift();
          }

          historyRef.current = { closes: tempCloses, highs: tempHighs, lows: tempLows, volumes: tempVolumes };

          const analysis = analyzeMarket(tempCloses, tempHighs, tempLows, tempVolumes);
          onAnalysisUpdate(analysis);
          
          updateMarkers(time, analysis.signal, analysis.detectedEvent);
          updateChartLines(analysis);
          updateProjectionLine(analysis, time, close);

        } catch (e) {
          console.error(e);
        }
      };

    } catch (e) {
      console.error(e);
    }

    return () => {
      isMounted = false;
      window.removeEventListener('resize', handleResize);
      if (ws) {
        ws.onclose = null; 
        ws.close();
      }
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
    };
  }, [timeframe]); 

  // Separate effect to handle Click listener binding, which depends on fib state
  useEffect(() => {
    if (!chartInstanceRef.current || !candleSeriesRef.current) return;
    
    const clickHandler = (param: any) => {
        if (!fibToolState.isActive || fibToolState.step === 'DONE') return;
        if (!param.point) return;

        const price = candleSeriesRef.current.coordinateToPrice(param.point.y);
        
        if (price) {
            onFibComplete(price, price); 
        }
    };

    chartInstanceRef.current.subscribeClick(clickHandler);
    return () => {
        if(chartInstanceRef.current) chartInstanceRef.current.unsubscribeClick(clickHandler);
    }
  }, [fibToolState, onFibComplete]);


  return (
    <div 
      ref={chartContainerRef} 
      className={`w-full h-full bg-[#0b0e11] ${fibToolState.isActive && fibToolState.step !== 'DONE' ? 'cursor-crosshair' : ''}`}
    />
  );
};

export default TradingChart;
