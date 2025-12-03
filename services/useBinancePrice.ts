import { useState, useEffect, useRef } from 'react';
import { PriceData } from '../types';

export const useBinancePrice = (symbol: string = 'btcusdt') => {
  const [data, setData] = useState<PriceData>({
    price: 0,
    prevPrice: 0,
    direction: 'neutral',
  });
  
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const wsUrl = `wss://stream.binance.com:9443/ws/${symbol}@trade`;
    let isMounted = true;
    
    const connect = () => {
      if (!isMounted) return;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // console.log('Price WS Connected');
      };

      ws.onmessage = (event) => {
        if (!isMounted) return;
        try {
          const message = JSON.parse(event.data);
          const currentPrice = parseFloat(message.p);
          
          setData((prev) => {
            let direction: 'up' | 'down' | 'neutral' = 'neutral';
            if (currentPrice > prev.price) direction = 'up';
            else if (currentPrice < prev.price) direction = 'down';
            else direction = prev.direction;

            return {
              price: currentPrice,
              prevPrice: prev.price,
              direction
            };
          });
        } catch (err) {
          console.warn('Error parsing price data', err);
        }
      };

      ws.onclose = () => {
        if (isMounted) {
          // Only reconnect if the component is still mounted
          setTimeout(connect, 3000);
        }
      };

      ws.onerror = (err) => {
        // Suppress generic "Event" errors in console to avoid confusion
        // console.warn('WS Error occurred'); 
        if (ws.readyState === WebSocket.OPEN) {
            ws.close();
        }
      };
    };

    connect();

    return () => {
      isMounted = false;
      if (wsRef.current) {
        wsRef.current.onclose = null; // Important: Stop reconnect logic
        wsRef.current.onerror = null;
        wsRef.current.close();
      }
    };
  }, [symbol]);

  return data;
};