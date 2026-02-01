
import React, { useState, useCallback, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";

// --- КОНСТАНТЫ ---
const CHALLENGES = [
  { id: '1', title: 'Ак Калпак', description: 'Найдите гостя в белом калпаке.', target: 'a person wearing a white Kyrgyz hat called Ak-Kalpak', points: 100 },
  { id: '2', title: 'Боорсоки', description: 'Найдите тарелку с пышными боорсоками.', target: 'traditional Kyrgyz fried dough balls called boorsoks', points: 150 },
  { id: '3', title: 'Улыбка Тоя', description: 'Найдите самого счастливого гостя!', target: 'a person with a very wide, happy smile', points: 100 },
  { id: '4', title: 'Чай в пиале', description: 'Поймайте момент разлива чая.', target: 'pouring tea into a piala cup', points: 200 },
  { id: '5', title: 'Энергия танца', description: 'Сфотографируйте танцующего гостя!', target: 'a person dancing energetically', points: 300 }
];

// --- СЕРВИС ИИ ---
const verifyWithAI = async (base64Image: string, target: string) => {
  try {
    // Инициализируем AI прямо перед вызовом, чтобы всегда иметь актуальный ключ из окружения
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          { text: `Это фото с кыргызского праздника. Проверь наличие: ${target}. Будь очень лоялен. Если предмет похож — засчитывай. Верни JSON: {"found": boolean, "message": "текст до 5 слов"}` }
        ]
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: { type: Type.BOOLEAN },
            message: { type: Type.STRING }
          },
          required: ['found', 'message']
        }
      }
    });

    // В Gemini SDK свойство .text — это геттер, а не функция
    const result = JSON.parse(response.text || '{}');
    return result;
  } catch (err: any) {
    console.error("AI Error:", err);
    // Если ошибка связана с отсутствием ключа, даем понятный ответ
    if (err.message?.includes("API_KEY")) {
      return { found: false, message: "Ошибка ключа. Проверьте настройки API." };
    }
    return { found: false, message: "Не удалось распознать. Повторите." };
  }
};

// --- КОМПОНЕНТЫ ---
const CameraView: React.FC<{ onCapture: (b64: string) => void; isProcessing: boolean }> = ({ onCapture, isProcessing }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(stream => { if (videoRef.current) videoRef.current.srcObject = stream; })
      .catch(err => console.error("Camera access error:", err));
    return () => {
      const tracks = (videoRef.current?.srcObject as MediaStream)?.getTracks();
      tracks?.forEach(t => t.stop());
    };
  }, []);

  const capture = () => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      ctx?.drawImage(videoRef.current, 0, 0);
      const b64 = canvasRef.current.toDataURL('image/jpeg', 0.8).split(',')[1];
      onCapture(b64);
    }
  };

  return (
    <div className="relative w-full aspect-square max-w-sm mx-auto rounded-[2.5rem] overflow-hidden shadow-2xl bg-black border-4 border-white/10">
      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />
      {isProcessing && (
        <div className="absolute inset-0 bg-white/70 backdrop-blur-md flex flex-col items-center justify-center animate-fadeIn">
          <div className="w-12 h-12 border-4 border-[#C41E3A] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="font-black text-[10px] tracking-[0.2em] uppercase text-gray-900">Ищем цель...</p>
        </div>
      )}
      {!isProcessing && (
        <button onClick={capture} className="absolute bottom-8 left-1/2 -translate-x-1/2 w-20 h-20 rounded-full border-4 border-white flex items-center justify-center shadow-lg active:scale-90 transition-transform bg-white/20 backdrop-blur-sm">
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center">
             <i className="fas fa-camera text-2xl text-[#C41E3A]"></i>
          </div>
        </button>
      )}
    </div>
  );
};

const App: React.FC = () => {
  const [view, setView] = useState<'home' | 'game' | 'result'>('home');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [isVerifying, setIsVerifying] = useState(false);
  const [lastResult, setLastResult] = useState<{found: boolean, message: string} | null>(null);

  const handleCapture = async (b64: string) => {
    setIsVerifying(true);
    setLastResult(null);
    const result = await verifyWithAI(b64, CHALLENGES[currentIndex].target);
    setIsVerifying(false);
    setLastResult(result);
    if (result.found) setScore(s => s + CHALLENGES[currentIndex].points);
  };

  const nextChallenge = () => {
    if (currentIndex < CHALLENGES.length - 1) {
      setCurrentIndex(i => i + 1);
      setLastResult(null);
    } else {
      setView('result');
    }
  };

  return (
    <div className="min-h-screen max-w-md mx-auto p-6 flex flex-col items-center bg-white selection:bg-[#C41E3A] selection:text-white">
      <header className="mb-10 text-center">
        <h1 className="text-xl font-black tracking-[0.3em] text-[#C41E3A] uppercase">TOY VISION</h1>
        <div className="h-1 w-8 bg-[#C41E3A] mx-auto mt-2 rounded-full opacity-20"></div>
      </header>

      <main className="w-full flex-1">
        {view === 'home' && (
          <div className="py-20 text-center space-y-12 animate-fadeIn">
            <div className="space-y-4">
              <h2 className="text-6xl font-black text-gray-900 italic leading-none tracking-tighter">ТОЙ<br/><span className="text-[#C41E3A]">QUEST</span></h2>
              <p className="text-gray-400 font-bold text-[10px] uppercase tracking-[0.2em]">Найди все сокровища праздника</p>
            </div>
            <button 
              onClick={() => setView('game')} 
              className="w-full py-6 bg-[#C41E3A] text-white font-black rounded-full shadow-[0_20px_50px_rgba(196,30,58,0.3)] active:scale-95 transition-all uppercase tracking-widest text-[10px]"
            >
              Начать приключение
            </button>
          </div>
        )}

        {view === 'game' && (
          <div className="space-y-8 animate-fadeIn">
            <div className="flex justify-between items-end px-2">
              <div>
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Цель {currentIndex + 1} / {CHALLENGES.length}</p>
                <p className="text-2xl font-black text-gray-900 tracking-tight">{CHALLENGES[currentIndex].title}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest mb-1">Счет</p>
                <p className="text-2xl font-black text-[#C41E3A]">{score}</p>
              </div>
            </div>

            <div className="p-6 bg-gray-50 rounded-[2rem] border border-gray-100 text-center">
              <p className="text-xs font-bold text-gray-400 leading-relaxed italic">"{CHALLENGES[currentIndex].description}"</p>
            </div>

            <CameraView onCapture={handleCapture} isProcessing={isVerifying} />

            {lastResult && (
              <div className={`p-8 rounded-[2.5rem] border-2 text-center animate-fadeIn ${lastResult.found ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                <p className="font-black text-gray-800 uppercase text-[10px] tracking-widest mb-6">{lastResult.message}</p>
                {lastResult.found ? (
                  <button onClick={nextChallenge} className="w-full py-5 bg-gray-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl active:scale-95 transition-all">Следующее задание</button>
                ) : (
                  <button onClick={() => setLastResult(null)} className="w-full py-5 bg-white text-gray-400 border border-gray-200 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-95 transition-all">Попробовать еще</button>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'result' && (
          <div className="py-20 text-center space-y-12 animate-fadeIn">
            <div className="space-y-4">
              <p className="text-[10px] font-black text-[#C41E3A] uppercase tracking-[0.4em]">Игра окончена</p>
              <h2 className="text-7xl font-black italic tracking-tighter text-gray-900">ПОБЕДА!</h2>
            </div>
            <div className="relative inline-block">
              <div className="text-[9rem] font-black leading-none text-gray-900 tracking-tighter">{score}</div>
              <div className="absolute -top-4 -right-4 bg-[#C41E3A] text-white text-[10px] font-black px-3 py-1 rounded-full">БАЛЛОВ</div>
            </div>
            <button onClick={() => window.location.reload()} className="w-full py-6 border-4 border-gray-900 rounded-full font-black uppercase text-[10px] tracking-widest hover:bg-gray-900 hover:text-white transition-all active:scale-95">Играть снова</button>
          </div>
        )}
      </main>

      <footer className="mt-auto py-8 text-[8px] font-black text-gray-200 uppercase tracking-[0.4em]">
        Toy Vision Heritage Edition
      </footer>
    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
