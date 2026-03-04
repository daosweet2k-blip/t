import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Trophy, Archive, Settings, Send, RefreshCw, Download, Trash2, CheckCircle2, AlertCircle, User, Upload, Heart, Sparkles, ArrowRight, Timer, Clock } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import confetti from 'canvas-confetti';
import { analyzeImage } from './services/gemini';
import { cn } from './lib/utils';

const TASKS = [
  "Chụp ảnh một bạn nam đẹp trai nhất phòng đang cười tươi.",
  "Hai bạn nữ xếp tay hình trái tim ",
  "Tìm và chụp một vật phẩm văn phòng có màu hồng rực rỡ.",
  "Selfie 'chu mỏ' cùng ít nhất 2 bạn nữ đồng nghiệp khác.",
  "Chụp ảnh tập thể: Ít nhất 3 nam và 2 nữ đang làm việc.",
  "Chụp hình ảnh selfie cùng công cụ làm việc của bạn - Yêu cầu màu xanh hoặc hồng bạn nhé",
  " chụp ảnh một đồng nam đang quỳ gối trước đồng nghiệp nữ",
  "selfie với giấy note có ghi nội dung “ tôi đẹp nhất”",
  "Chụp ảnh nhóm cùng giơ ngón tay Like 👍 thật nhiệt huyết.",
  "Thử thách cuối: Tất cả chị em trong phòng cùng chụp 1 tấm ảnh rạng rỡ nhất!"
];

type HistoryItem = {
  id: number;
  user: string;
  task: string;
  image: string;
  score: number;
  comment: string;
  timestamp: string;
};

type LeaderboardItem = {
  Tên: string;
  Điểm: number;
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'challenge' | 'leaderboard' | 'archive' | 'admin'>('challenge');
  const [userName, setUserName] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentTaskIdx, setCurrentTaskIdx] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [adminPass, setAdminPass] = useState('');
  const [socket, setSocket] = useState<Socket | null>(null);
  const [timeLeft, setTimeLeft] = useState(45);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{ valid: boolean; score: number; comment: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    fetch('/api/state')
      .then(res => res.json())
      .then(data => {
        setHistory(data.history);
        setLeaderboard(data.leaderboard);
      });

    newSocket.on('update', (data) => {
      setHistory(data.history);
      setLeaderboard(data.leaderboard);
    });

    return () => {
      newSocket.close();
    };
  }, []);

  useEffect(() => {
    if (isLoggedIn && activeTab === 'challenge' && currentTaskIdx < TASKS.length && !capturedImage && !isAnalyzing) {
      setIsTimerActive(true);
      setTimeLeft(45);
    } else {
      setIsTimerActive(false);
    }
  }, [isLoggedIn, activeTab, currentTaskIdx, capturedImage, isAnalyzing]);

  const handleAutoFail = async () => {
    if (!isLoggedIn || !userName || currentTaskIdx >= TASKS.length) return;
    
    setIsTimerActive(false);
    setIsAnalyzing(true);
    
    const failResult = {
      valid: false,
      score: 0,
      comment: "Hết thời gian rồi! Bạn bị 0 điểm cho vòng này. Hãy cố gắng hơn ở vòng sau nhé! ⏰"
    };

    try {
      await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: userName,
          task: TASKS[currentTaskIdx],
          image: "", // Empty image for timeout
          score: 0,
          comment: failResult.comment
        })
      });
    } catch (err) {
      console.error("Auto-fail submission error:", err);
    }

    setAnalysisResult(failResult);
    setIsAnalyzing(false);
  };

  useEffect(() => {
    if (isTimerActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (timeLeft === 0 && isTimerActive) {
      if (timerRef.current) clearInterval(timerRef.current);
      handleAutoFail();
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerActive, timeLeft, userName, isLoggedIn, currentTaskIdx]);

  const handleCameraCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCapturedImage(reader.result as string);
        setIsTimerActive(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCapturedImage(reader.result as string);
        setIsTimerActive(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!capturedImage || !userName) return;

    setIsAnalyzing(true);
    const result = await analyzeImage(capturedImage, TASKS[currentTaskIdx]);
    setAnalysisResult(result);
    
    if (result.valid) {
      await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: userName,
          task: TASKS[currentTaskIdx],
          image: capturedImage,
          score: result.score,
          comment: result.comment
        })
      });

      if (currentTaskIdx === TASKS.length - 1) {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    }
    
    setIsAnalyzing(false);
  };

  const nextTask = () => {
    setCurrentTaskIdx(prev => prev + 1);
    setCapturedImage(null);
    setAnalysisResult(null);
    setTimeLeft(45);
  };

  const resetGame = async () => {
    const res = await fetch('/api/admin/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPass })
    });
    if (res.ok) {
      setCurrentTaskIdx(0);
      setAdminPass('');
      alert('Đã reset toàn bộ game!');
    } else {
      alert('Mật khẩu sai!');
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-pink-soft">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-8 rounded-[2.5rem] shadow-2xl border-4 border-white w-full max-w-md space-y-8 relative overflow-hidden"
        >
          <div className="absolute -top-4 -right-4 text-pink-hot/10 rotate-12">
            <Heart size={120} fill="currentColor" />
          </div>
          
          <div className="text-center space-y-4 relative">
            <div className="w-20 h-20 bg-pink-hot rounded-3xl flex items-center justify-center mx-auto shadow-lg rotate-3">
              <Sparkles className="text-white" size={40} />
            </div>
            <h1 className="text-3xl font-bold text-pink-deep font-display">Chào mừng Thợ Săn!</h1>
            <p className="text-pink-deep/60 font-medium italic">Vui lòng nhập tên để bắt đầu hành trình tìm kho báu 8/3</p>
          </div>

          <div className="space-y-4 relative">
            <div className="relative group">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-pink-hot" size={20} />
              <input
                type="text"
                placeholder="Tên của bạn là gì nhỉ? ✨"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && userName && setIsLoggedIn(true)}
                className="w-full pl-12 pr-4 py-5 bg-pink-soft/30 rounded-2xl border-2 border-transparent focus:border-pink-hot focus:bg-white focus:outline-none transition-all font-bold text-pink-deep placeholder:text-pink-deep/30"
              />
            </div>
            
            <button
              disabled={!userName}
              onClick={() => setIsLoggedIn(true)}
              className={cn(
                "w-full py-5 rounded-2xl font-bold text-lg shadow-xl flex items-center justify-center gap-2 transition-all",
                !userName 
                  ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                  : "bg-pink-hot text-white hover:bg-pink-deep hover:-translate-y-1 active:translate-y-0"
              )}
            >
              Bắt đầu ngay <ArrowRight size={20} />
            </button>
          </div>
          
          <p className="text-center text-[10px] font-bold text-pink-deep/20 uppercase tracking-widest">
            Phòng Quản lý chuyển đổi & Dự án CRM
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen max-w-2xl mx-auto p-4 flex flex-col gap-6 font-sans">
      <header className="text-center space-y-2 py-6">
        <motion.h1 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="text-4xl font-bold text-pink-deep font-display"
        >
          🌸 THỢ SĂN KHO BÁU 8/3 🌸
        </motion.h1>
        <p className="text-pink-deep/80 font-medium">Phòng Quản lý chuyển đổi & Dự án CRM</p>
      </header>

      <nav className="flex bg-white rounded-2xl p-1 shadow-sm border border-pink-hot/20">
        {[
          { id: 'challenge', icon: Camera, label: 'Thử thách' },
          { id: 'leaderboard', icon: Trophy, label: 'BXH' },
          { id: 'archive', icon: Archive, label: 'Kho lưu trữ' },
          { id: 'admin', icon: Settings, label: 'Admin' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "flex-1 flex flex-col items-center py-2 rounded-xl transition-all",
              activeTab === tab.id ? "bg-pink-hot text-white shadow-md" : "text-pink-deep/60 hover:bg-pink-soft"
            )}
          >
            <tab.icon size={20} />
            <span className="text-[10px] font-bold uppercase tracking-wider mt-1">{tab.label}</span>
          </button>
        ))}
      </nav>

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {activeTab === 'challenge' && (
            <motion.div
              key="challenge"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {currentTaskIdx < TASKS.length ? (
                <>
                  <div className="bg-white p-6 rounded-3xl border-2 border-dashed border-pink-hot shadow-sm space-y-3 relative overflow-hidden">
                    <div className="flex justify-between items-center relative z-10">
                      <span className="text-xs font-bold text-pink-hot uppercase tracking-widest">Thử thách {currentTaskIdx + 1}/10</span>
                      <div className="flex items-center gap-2 bg-pink-soft px-3 py-1 rounded-full">
                        <Timer size={14} className={cn(timeLeft <= 10 ? "text-red-500 animate-pulse" : "text-pink-deep")} />
                        <span className={cn("text-sm font-bold", timeLeft <= 10 ? "text-red-500" : "text-pink-deep")}>
                          {timeLeft}s
                        </span>
                      </div>
                    </div>
                    <h2 className="text-xl font-bold text-pink-deep leading-tight relative z-10">
                      {TASKS[currentTaskIdx]}
                    </h2>
                    <div className="absolute bottom-0 left-0 h-1 bg-pink-hot/20 w-full">
                      <motion.div 
                        className="h-full bg-pink-hot"
                        initial={{ width: "100%" }}
                        animate={{ width: `${(timeLeft / 45) * 100}%` }}
                        transition={{ duration: 1, ease: "linear" }}
                      />
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="relative aspect-video bg-pink-soft/50 rounded-[2rem] overflow-hidden shadow-inner border-4 border-white group">
                      <AnimatePresence mode="wait">
                        {!capturedImage ? (
                          <motion.div 
                            key="camera-view"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="w-full h-full"
                          >
                            {false ? (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-8 text-center bg-red-50">
                                <div className="w-20 h-20 bg-red-100 text-red-500 rounded-full flex items-center justify-center shadow-inner">
                                  <Clock size={40} />
                                </div>
                                <div className="space-y-1">
                                  <p className="font-bold text-red-600 text-lg">Hết thời gian rồi! ⏰</p>
                                  <p className="text-red-400 text-sm">Đừng lo, hãy thử lại vòng này nhé!</p>
                                </div>
                                <button 
                                  onClick={() => setTimeLeft(45)}
                                  className="bg-red-500 text-white px-6 py-2 rounded-xl font-bold hover:bg-red-600 transition-all"
                                >
                                  Thử lại
                                </button>
                              </div>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-6 p-8 text-center">
                                <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center shadow-lg text-pink-hot relative">
                                  <Camera size={40} />
                                  <motion.div 
                                    className="absolute -inset-2 border-2 border-pink-hot rounded-full"
                                    animate={{ scale: [1, 1.1, 1], opacity: [1, 0, 1] }}
                                    transition={{ repeat: Infinity, duration: 2 }}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="font-bold text-pink-deep text-lg">Sẵn sàng chưa thợ săn?</p>
                                  <p className="text-pink-deep/50 text-sm">Chụp ảnh hoặc tải ảnh lên để hoàn thành nhiệm vụ nhé!</p>
                                </div>
                                <div className="flex gap-3 w-full max-w-xs">
                                  <button 
                                    onClick={() => cameraInputRef.current?.click()}
                                    className="flex-1 bg-pink-hot text-white py-4 rounded-2xl font-bold shadow-lg hover:bg-pink-deep transition-all flex items-center justify-center gap-2"
                                  >
                                    <Camera size={20} /> Chụp ảnh
                                  </button>
                                  <button 
                                    onClick={() => fileInputRef.current?.click()}
                                    className="flex-1 bg-white text-pink-hot py-4 rounded-2xl font-bold shadow-lg hover:bg-pink-soft transition-all border-2 border-pink-hot/10 flex items-center justify-center gap-2"
                                  >
                                    <Upload size={20} /> Tải lên
                                  </button>
                                  <input 
                                    type="file" 
                                    ref={cameraInputRef} 
                                    onChange={handleCameraCapture} 
                                    accept="image/*" 
                                    capture="environment"
                                    className="hidden" 
                                  />
                                  <input 
                                    type="file" 
                                    ref={fileInputRef} 
                                    onChange={handleFileUpload} 
                                    accept="image/*" 
                                    className="hidden" 
                                  />
                                </div>
                              </div>
                            )}
                          </motion.div>
                        ) : (
                          <motion.div 
                            key="preview-view"
                            initial={{ opacity: 0, scale: 1.1 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="relative w-full h-full"
                          >
                            <img src={capturedImage} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
                            <div className="absolute top-4 right-4 flex gap-2">
                              <button 
                                onClick={() => { setCapturedImage(null); setTimeLeft(45); }}
                                className="bg-white/90 text-pink-hot p-3 rounded-2xl shadow-lg hover:bg-white transition-all flex items-center gap-2 font-bold text-xs"
                              >
                                <RefreshCw size={16} /> Chụp lại
                              </button>
                            </div>
                            <div className="absolute bottom-4 left-4 right-4 flex items-center gap-2 text-white">
                              <div className="bg-pink-hot p-2 rounded-lg">
                                <CheckCircle2 size={16} />
                              </div>
                              <span className="text-xs font-bold drop-shadow-md">Ảnh đã sẵn sàng để chấm điểm! ✨</span>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <button
                      disabled={!capturedImage || isAnalyzing}
                      onClick={handleSubmit}
                      className={cn(
                        "w-full py-5 rounded-[1.5rem] font-bold text-xl shadow-xl flex items-center justify-center gap-3 transition-all relative overflow-hidden",
                        (!capturedImage || isAnalyzing) 
                          ? "bg-gray-200 text-gray-400 cursor-not-allowed" 
                          : "bg-pink-hot text-white hover:bg-pink-deep hover:-translate-y-1 active:translate-y-0"
                      )}
                    >
                      {isAnalyzing ? (
                        <>
                          <RefreshCw className="animate-spin" />
                          AI đang chấm điểm...
                        </>
                      ) : (
                        <>
                          <Send size={22} />
                          Nộp bài & Chấm điểm
                          {!isAnalyzing && capturedImage && (
                            <motion.div 
                              animate={{ x: [0, 10, 0] }} 
                              transition={{ repeat: Infinity, duration: 1.5 }}
                            >
                              <Sparkles size={20} />
                            </motion.div>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-12 space-y-6">
                  <div className="w-24 h-24 bg-pink-hot text-white rounded-full flex items-center justify-center mx-auto shadow-xl">
                    <CheckCircle2 size={48} />
                  </div>
                  <h2 className="text-3xl font-bold text-pink-deep">Chúc mừng!</h2>
                  <p className="text-lg text-pink-deep/70">Bạn đã hoàn thành tất cả thử thách!</p>
                  <button 
                    onClick={() => setActiveTab('leaderboard')}
                    className="bg-pink-hot text-white px-8 py-3 rounded-full font-bold shadow-md hover:bg-pink-deep transition-all"
                  >
                    Xem Bảng Xếp Hạng
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'leaderboard' && (
            <motion.div
              key="leaderboard"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-bold text-pink-deep flex items-center justify-center gap-2">
                  <Trophy className="text-yellow-500" />
                  VINH DANH THỢ SĂN
                </h2>
                <p className="text-sm text-pink-deep/60">Cập nhật thời gian thực</p>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-pink-hot/10 overflow-hidden">
                {leaderboard.length > 0 ? (
                  <table className="w-full">
                    <thead>
                      <tr className="bg-pink-soft/50 text-pink-deep text-left">
                        <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Hạng</th>
                        <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs">Thợ săn</th>
                        <th className="px-6 py-4 font-bold uppercase tracking-wider text-xs text-right">Tổng điểm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pink-soft">
                      {leaderboard.map((item, idx) => (
                        <tr key={item.Tên} className="hover:bg-pink-soft/20 transition-colors">
                          <td className="px-6 py-4">
                            <div className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm",
                              idx === 0 ? "bg-yellow-400 text-white" : 
                              idx === 1 ? "bg-gray-300 text-white" :
                              idx === 2 ? "bg-orange-400 text-white" : "text-pink-deep/40"
                            )}>
                              {idx + 1}
                            </div>
                          </td>
                          <td className="px-6 py-4 font-bold text-pink-deep">{item.Tên}</td>
                          <td className="px-6 py-4 text-right font-mono font-bold text-pink-hot">{item.Điểm}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-12 text-center text-pink-deep/40">
                    <AlertCircle className="mx-auto mb-2" size={32} />
                    <p>Chưa có dữ liệu xếp hạng</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'archive' && (
            <motion.div
              key="archive"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold text-pink-deep flex items-center gap-2">
                <Archive size={24} />
                LỊCH SỬ SĂN KHO BÁU
              </h2>

              <div className="grid gap-4">
                {history.length > 0 ? (
                  history.map((item) => (
                    <div key={item.id} className="bg-white p-4 rounded-3xl shadow-sm border border-pink-hot/10 flex gap-4">
                      <div className="w-24 h-24 rounded-2xl overflow-hidden flex-shrink-0 border-2 border-pink-soft">
                        <img src={item.image} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex justify-between items-start">
                          <h3 className="font-bold text-pink-deep truncate">{item.user}</h3>
                          <span className="text-[10px] font-bold bg-pink-soft text-pink-hot px-2 py-0.5 rounded-full">+{item.score}đ</span>
                        </div>
                        <p className="text-xs text-pink-deep/70 line-clamp-2 italic">"{item.task}"</p>
                        <p className="text-[10px] text-pink-deep/40">{new Date(item.timestamp).toLocaleString('vi-VN')}</p>
                        <div className="pt-1">
                          <a 
                            href={item.image} 
                            download={`83_${item.user}_${item.id}.jpg`}
                            className="text-pink-hot hover:text-pink-deep flex items-center gap-1 text-[10px] font-bold"
                          >
                            <Download size={12} /> Tải ảnh
                          </a>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-12 text-center text-pink-deep/40">
                    <p>Kho lưu trữ đang trống</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin' && (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-bold text-pink-deep flex items-center gap-2">
                <Settings size={24} />
                CÀI ĐẶT HỆ THỐNG
              </h2>

              <div className="bg-white p-8 rounded-3xl shadow-sm border border-pink-hot/10 space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-pink-deep/60 uppercase tracking-widest">Mật khẩu quản trị</label>
                  <input
                    type="password"
                    value={adminPass}
                    onChange={(e) => setAdminPass(e.target.value)}
                    className="w-full px-4 py-4 bg-pink-soft/30 rounded-2xl border border-pink-hot/10 focus:outline-none focus:ring-2 focus:ring-pink-hot/50 transition-all"
                  />
                </div>

                <button
                  onClick={resetGame}
                  className="w-full py-4 bg-red-50 text-red-500 rounded-2xl font-bold hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={20} />
                  RESET TOÀN BỘ GAME
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <canvas ref={canvasRef} className="hidden" />

      <AnimatePresence>
        {analysisResult && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl border-4 border-white text-center space-y-6 relative overflow-hidden"
            >
              <div className={cn(
                "w-20 h-20 rounded-3xl flex items-center justify-center mx-auto shadow-lg rotate-3",
                analysisResult.valid ? "bg-green-500" : "bg-red-500"
              )}>
                {analysisResult.valid ? <CheckCircle2 className="text-white" size={40} /> : <AlertCircle className="text-white" size={40} />}
              </div>

              <div className="space-y-2">
                <h3 className={cn(
                  "text-2xl font-bold font-display",
                  analysisResult.valid ? "text-green-600" : "text-red-600"
                )}>
                  {analysisResult.valid ? "Tuyệt vời quá! ✨" : "Tiếc quá đi... 😢"}
                </h3>
                <div className="flex items-center justify-center gap-2">
                  <span className="text-4xl font-black text-pink-deep font-mono">{analysisResult.score}</span>
                  <span className="text-pink-deep/40 font-bold">điểm</span>
                </div>
              </div>

              <p className="text-pink-deep/70 font-medium italic bg-pink-soft/30 p-4 rounded-2xl">
                "{analysisResult.comment}"
              </p>

              <div className="text-[10px] text-pink-deep/30 font-bold uppercase tracking-wider">
                Nội dung được tạo bởi AI - có thể mắc sai sót
              </div>

              <button
                onClick={nextTask}
                className={cn(
                  "w-full py-4 rounded-2xl font-bold text-lg shadow-xl transition-all bg-pink-hot text-white hover:bg-pink-deep"
                )}
              >
                {analysisResult.valid ? "Sang thử thách tiếp theo ➡️" : "Tiếp tục hành trình ➡️"}
              </button>

              {analysisResult.valid && (
                <div className="absolute -top-4 -right-4 text-pink-hot/5 rotate-12">
                  <Heart size={120} fill="currentColor" />
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      <footer className="text-center py-6 text-[10px] font-bold text-pink-deep/30 uppercase tracking-[0.2em]">
        Happy International Women's Day 2026
      </footer>
    </div>
  );
}
