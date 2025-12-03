
import React, { useState } from 'react';
import { TradingAlert, AlertType, AlertCondition } from '../types';
import { Bell, Plus, Trash2, X, Volume2, VolumeX } from 'lucide-react';

interface AlertsManagerProps {
    alerts: TradingAlert[];
    currentPrice: number;
    currentRsi: number;
    currentAdx: number;
    onAddAlert: (alert: TradingAlert) => void;
    onRemoveAlert: (id: string) => void;
    onClose: () => void;
}

const AlertsManager: React.FC<AlertsManagerProps> = ({ alerts, currentPrice, currentRsi, currentAdx, onAddAlert, onRemoveAlert, onClose }) => {
    const [type, setType] = useState<AlertType>('PRICE');
    const [condition, setCondition] = useState<AlertCondition>('ABOVE');
    const [value, setValue] = useState<string>(currentPrice.toString());
    const [sound, setSound] = useState(true);

    const handleAdd = () => {
        const numVal = parseFloat(value);
        if (isNaN(numVal)) return;

        const newAlert: TradingAlert = {
            id: Math.random().toString(36).substr(2, 9),
            type,
            condition,
            value: numVal,
            soundEnabled: sound,
            isTriggered: false,
            createdAt: Date.now()
        };
        onAddAlert(newAlert);
    };

    const getInstruction = () => {
        if (type === 'PRICE') return `Current: ${currentPrice.toFixed(2)}`;
        if (type === 'RSI') return `Current: ${currentRsi.toFixed(1)}`;
        if (type === 'ADX') return `Current: ${currentAdx.toFixed(1)}`;
        return '';
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-card border border-white/10 w-full max-w-md rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#1e2329]">
                    <h2 className="text-white font-bold flex items-center gap-2">
                        <Bell size={18} className="text-primary" /> Alerts Manager
                    </h2>
                    <button onClick={onClose} className="text-subtext hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4 space-y-4">
                    {/* CREATOR */}
                    <div className="bg-input/50 p-3 rounded-lg border border-white/5 space-y-3">
                        <div className="flex justify-between items-center text-[10px] text-subtext uppercase font-bold">
                            <span>Create New Alert</span>
                            <span className="text-primary">{getInstruction()}</span>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-2">
                            <select 
                                value={type} 
                                onChange={(e) => {
                                    setType(e.target.value as AlertType);
                                    if(e.target.value === 'PRICE') setValue(currentPrice.toString());
                                    else if(e.target.value === 'RSI') setValue('70');
                                    else if(e.target.value === 'ADX') setValue('25');
                                }} 
                                className="bg-background border border-input rounded px-2 py-1.5 text-xs text-white outline-none focus:border-primary"
                            >
                                <option value="PRICE">Price</option>
                                <option value="RSI">RSI</option>
                                <option value="ADX">ADX</option>
                            </select>

                            <select 
                                value={condition} 
                                onChange={(e) => setCondition(e.target.value as AlertCondition)} 
                                className="bg-background border border-input rounded px-2 py-1.5 text-xs text-white outline-none focus:border-primary"
                            >
                                <option value="ABOVE">Is Above</option>
                                <option value="BELOW">Is Below</option>
                            </select>
                        </div>

                        <div className="flex gap-2">
                            <input 
                                type="number" 
                                value={value} 
                                onChange={(e) => setValue(e.target.value)} 
                                className="flex-1 bg-background border border-input rounded px-2 py-1.5 text-sm font-mono text-white outline-none focus:border-primary"
                                placeholder="Value"
                            />
                            <button 
                                onClick={() => setSound(!sound)} 
                                className={`px-3 rounded border border-input flex items-center justify-center ${sound ? 'text-primary bg-primary/10' : 'text-subtext'}`}
                            >
                                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
                            </button>
                        </div>

                        <button 
                            onClick={handleAdd}
                            className="w-full bg-primary hover:bg-primary/90 text-background font-bold py-2 rounded text-xs uppercase tracking-wide transition-colors flex items-center justify-center gap-2"
                        >
                            <Plus size={14} /> Add Alert
                        </button>
                    </div>

                    {/* LIST */}
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                        <div className="text-[10px] text-subtext uppercase font-bold">Active Alerts ({alerts.length})</div>
                        {alerts.length === 0 && (
                            <div className="text-center py-8 text-subtext text-xs italic">No active alerts set.</div>
                        )}
                        {alerts.map(alert => (
                            <div key={alert.id} className="flex items-center justify-between bg-[#131619] p-2 rounded border border-white/5">
                                <div className="flex items-center gap-3">
                                    <div className={`w-1 h-8 rounded-full ${alert.type === 'PRICE' ? 'bg-primary' : 'bg-purple-500'}`}></div>
                                    <div>
                                        <div className="text-xs font-bold text-white flex items-center gap-1">
                                            {alert.type} <span className="text-subtext font-normal text-[10px]">{alert.condition}</span>
                                        </div>
                                        <div className="text-sm font-mono font-bold text-primary">
                                            {alert.value}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    {alert.soundEnabled && <Volume2 size={12} className="text-subtext" />}
                                    <button onClick={() => onRemoveAlert(alert.id)} className="text-subtext hover:text-danger transition-colors">
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AlertsManager;
