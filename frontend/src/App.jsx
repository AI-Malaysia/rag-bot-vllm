import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Sparkles, Check, FileText, ExternalLink, AlertTriangle, BookOpen, Info, User } from 'lucide-react';
import FluidBackground from './components/FluidBackground';

export default function App() {
    // Enhanced data structure for messages to support rich features
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [status, setStatus] = useState('idle'); // idle, sending, success
    const messagesEndRef = useRef(null);

    // Auto-scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, isTyping]);

    const handleSend = async () => {
        if (!inputValue.trim()) return;

        const userText = inputValue;
        setStatus('sending');

        // Add User Message
        setMessages((prev) => [
            ...prev,
            { id: Date.now(), sender: 'user', text: userText },
        ]);
        setInputValue('');
        setIsTyping(true);

        try {
            const response = await fetch('/chat?query=' + encodeURIComponent(userText), {
                method: 'POST',
            });

            if (!response.ok) {
                throw new Error('Network response cannot be fetched');
            }

            const data = await response.json();
            // Backend now returns nested response: { response: { text: "...", metrics: { ... } } }
            // Or if existing main.py wrapper wraps it: { query: "...", response: { text: "...", metrics: {...} } }

            // Check structure
            let botText = "";
            let botMetrics = { relevance_score: 0, faithfulness_score: 0 };

            if (data.response && typeof data.response === 'object' && data.response.text) {
                botText = data.response.text;
                botMetrics = data.response.metrics || botMetrics;
            } else {
                // Fallback for string response if needed
                botText = typeof data.response === 'string' ? data.response : JSON.stringify(data.response);
            }

            setStatus('success');
            setIsTyping(false);

            const newMsg = {
                id: Date.now() + 1,
                sender: 'bot',
                text: botText,
                confidence: botMetrics.relevance_score, // Mapping relevance to old confidence prop
                faithfulness: botMetrics.faithfulness_score,
                citations: []
            };

            setMessages((prev) => [...prev, newMsg]);
            setStatus('idle');

        } catch (error) {
            console.error("Error fetching", error);
            setStatus('idle'); // or error state
            setIsTyping(false);
            setMessages((prev) => [
                ...prev,
                { id: Date.now() + 1, sender: 'bot', text: "Sorry, I encountered an error connecting to the server.", confidence: 0, citations: [] },
            ]);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="relative min-h-screen w-full overflow-hidden font-sans selection:bg-purple-100 selection:text-purple-900 flex flex-col">
            <FluidBackground />

            {/* --- Header --- */}
            <header className="absolute top-6 left-6 z-30 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/50 backdrop-blur-md shadow-sm border border-white/60">
                    <Sparkles size={18} className="text-purple-500 opacity-80" />
                </div>
                <div>
                    <h1 className="text-lg font-medium text-slate-800 tracking-tight">Assistant</h1>
                    <div className="flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span className="text-xs text-slate-500 font-medium">Online</span>
                    </div>
                </div>
            </header>

            {/* --- Main Content --- */}
            <main className="flex-1 flex flex-col items-center justify-center w-full max-w-4xl mx-auto px-6 relative z-10">

                {/* Messages Area */}
                <div className="w-full max-h-[50vh] overflow-y-auto scrollbar-hide space-y-6 mb-8 mask-linear-fade px-2 py-4 flex flex-col-reverse">
                    <div ref={messagesEndRef} />

                    {isTyping && (
                        <div className="flex w-full justify-start animate-in fade-in duration-300">
                            <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm bg-white/40 px-4 py-4 ring-1 ring-inset ring-white/40 backdrop-blur-sm">
                                <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]"></div>
                                <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]"></div>
                                <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"></div>
                            </div>
                        </div>
                    )}

                    {[...messages].reverse().map((msg) => (
                        <div
                            key={msg.id}
                            className={`flex w-full gap-4 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'
                                } animate-in fade-in slide-in-from-bottom-4 duration-500`}
                        >
                            {/* --- Bot Icon (Left) --- */}
                            {msg.sender === 'bot' && (
                                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-lg mt-1">
                                    <Sparkles size={18} className="text-white" />
                                </div>
                            )}

                            {/* --- Message Bubble --- */}
                            <div
                                className={`relative max-w-[85%] md:max-w-[80%] transition-all duration-300 ${msg.sender === 'user' ? 'order-1' : 'order-2'}`}
                            >
                                {msg.sender === 'user' ? (
                                    <div className="relative rounded-[2rem] rounded-tr-sm overflow-hidden p-[1px]">
                                        {/* Layer 1: Glass Backdrop */}
                                        <div className="absolute inset-0 bg-white/20 backdrop-blur-2xl border border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.1)]"></div>

                                        {/* Layer 2: Inner Content */}
                                        <div className="relative z-10 px-6 py-4">
                                            <div className="text-[16px] leading-relaxed text-slate-800">
                                                {msg.text.split('\n').map((line, i) => (
                                                    <p key={i} className="mb-2 last:mb-0">{line}</p>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    // Bot Card: Two-Layer Design (Frosted Backdrop + Content)
                                    <div className="relative rounded-[2rem] rounded-tl-sm overflow-hidden p-[1px]">
                                        {/* Layer 1: The Glass Backdrop Container */}
                                        <div className="absolute inset-0 bg-white/20 backdrop-blur-2xl border border-white/30 shadow-[0_8px_32px_rgba(0,0,0,0.1)]"></div>

                                        {/* Layer 2: Inner Content */}
                                        <div className="relative z-10 px-8 py-8">
                                            {/* Render Content */}
                                            <div className="text-slate-800">
                                                {msg.text && /^\s*<(table|div)/i.test(msg.text) ? (
                                                    <div dangerouslySetInnerHTML={{ __html: msg.text }} />
                                                ) : msg.contentSegments ? (
                                                    <span>
                                                        {msg.contentSegments.map((seg, idx) => {
                                                            if (seg.type === 'uncertain') {
                                                                return (
                                                                    <span key={idx} className="relative cursor-help border-b-2 border-amber-200/60 bg-amber-50/50 hover:bg-amber-100 transition-colors rounded-sm px-0.5" title="Low model confidence">
                                                                        {seg.text}
                                                                    </span>
                                                                );
                                                            }
                                                            if (seg.type === 'citation') {
                                                                const citationData = msg.citations.find(c => c.id === seg.citationId);
                                                                return (
                                                                    <span key={idx} className="relative inline-block ml-1 align-baseline group/citation">
                                                                        <button className="inline-flex items-center gap-0.5 text-[11px] font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 border border-purple-100 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer">
                                                                            <BookOpen size={10} />
                                                                            {seg.text.replace(/[\[\]]/g, '')}
                                                                        </button>
                                                                        {/* Tooltip omitted for brevity */}
                                                                    </span>
                                                                );
                                                            }
                                                            return <span key={idx}>{seg.text}</span>;
                                                        })}
                                                    </span>
                                                ) : (
                                                    msg.text.split('\n').map((line, i) => (
                                                        <p key={i} className="mb-2 last:mb-0">{line}</p>
                                                    ))
                                                )}
                                            </div>

                                            {/* --- Footer: Confidence Indicators (Metrics) --- */}
                                            <div className="mt-6 pt-6 border-t border-slate-700/10 flex items-center justify-between">
                                                <span className="text-[10px] font-bold text-slate-600 tracking-wide uppercase flex items-center gap-1.5 opacity-60">
                                                    AI Assistant
                                                </span>
                                                <div className="flex items-center gap-6">
                                                    {/* Relevance */}
                                                    <div className="flex items-center gap-2" title={`Relevance Score: ${Math.round((msg.confidence || 0) * 100)}%`}>
                                                        <span className="text-[10px] text-slate-700 font-bold whitespace-nowrap opacity-70">
                                                            {msg.confidence > 0.7 ? 'Related Context' : msg.confidence > 0.4 ? 'Related Context' : 'Unrelated Context'}
                                                        </span>
                                                        <div className="relative flex h-2.5 w-2.5">
                                                            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 
                                                    ${msg.confidence > 0.7 ? 'bg-emerald-500' : msg.confidence > 0.4 ? 'bg-amber-500' : 'bg-rose-500'}`}>
                                                            </span>
                                                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 
                                                    ${msg.confidence > 0.7 ? 'bg-emerald-600' : msg.confidence > 0.4 ? 'bg-amber-600' : 'bg-rose-600'}`}>
                                                            </span>
                                                        </div>
                                                    </div>
                                                    {/* Faithfulness */}
                                                    <div className="flex items-center gap-2" title={`Faithfulness Score: ${Math.round((msg.faithfulness || 0) * 100)}%`}>
                                                        <span className="text-[10px] text-slate-700 font-bold opacity-70">
                                                            Faithfulness
                                                        </span>
                                                        <div className="relative flex h-2.5 w-2.5">
                                                            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 
                                                    ${(msg.faithfulness || 0) > 0.7 ? 'bg-emerald-500' : (msg.faithfulness || 0) > 0.4 ? 'bg-amber-500' : 'bg-rose-500'}`}>
                                                            </span>
                                                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 
                                                    ${(msg.faithfulness || 0) > 0.7 ? 'bg-emerald-600' : (msg.faithfulness || 0) > 0.4 ? 'bg-amber-600' : 'bg-rose-600'}`}>
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* --- User Icon (Right) --- */}
                            {
                                msg.sender === 'user' && (
                                    <div className="flex-shrink-0 h-10 w-10 rounded-full bg-slate-800/60 backdrop-blur-md border border-white/10 flex items-center justify-center shadow-lg order-2 mt-1">
                                        <User size={20} className="text-white/90" />
                                    </div>
                                )
                            }
                        </div>
                    ))}
                </div>

                {/* --- Input Area --- */}
                <div className="w-full">
                    <div className="relative flex items-center gap-3">
                        <div className="group relative flex-1 transition-all duration-300 ease-out">
                            <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-purple-100 to-blue-100 opacity-50 blur transition duration-300 group-hover:opacity-75"></div>
                            {/* Bouncy Input Container */}
                            <div className="relative flex items-center rounded-full bg-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-xl ring-1 ring-white/60 transition-all duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)] focus-within:ring-2 focus-within:ring-purple-200 focus-within:scale-[1.02] focus-within:bg-white/80">
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="Ask for an overview or a summary of the document"
                                    className="w-full bg-transparent px-10 py-10 text-xl text-slate-700 placeholder:text-slate-400 focus:outline-none rounded-full"
                                />
                            </div>
                        </div>

                        <div
                            className={`
                        flex items-center justify-center 
                        transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                        ${inputValue ? 'w-16 opacity-100 translate-x-0' : 'w-0 opacity-0 -translate-x-4 pointer-events-none'}
                    `}
                        >
                            {/* Bouncy Button */}
                            <button
                                onClick={handleSend}
                                disabled={status !== 'idle'}
                                className={`
                            relative flex h-16 w-16 items-center justify-center rounded-full 
                            bg-white/70 shadow-[0_8px_30px_rgb(0,0,0,0.06)] backdrop-blur-xl 
                            ring-1 ring-white/60 transition-all duration-400 ease-[cubic-bezier(0.34,1.56,0.64,1)]
                            hover:scale-110 hover:ring-2 hover:ring-purple-200 hover:bg-white active:scale-90 disabled:cursor-not-allowed
                            overflow-hidden
                        `}
                            >
                                {/* Beam Animation Background */}
                                <div className="absolute inset-[-4px] rounded-full animate-beam opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                                    style={{
                                        background: 'conic-gradient(from 0deg, transparent 0%, transparent 70%, rgba(168, 85, 247, 0.8) 100%)'
                                    }}
                                ></div>
                                {/* Inner Mask to create the "Beam ring" effect */}
                                <div className="absolute inset-[1.5px] bg-white/90 rounded-full z-0"></div>

                                <div className="relative h-6 w-6 flex items-center justify-center z-10">
                                    <ArrowRight
                                        className={`absolute h-6 w-6 text-slate-700 transition-all duration-300 
                                    ${status === 'idle' ? 'scale-100 opacity-100 translate-x-0' : 'scale-50 opacity-0 translate-x-4'}`}
                                        strokeWidth={2.5}
                                    />
                                    <Check
                                        className={`absolute h-6 w-6 text-emerald-500 transition-all duration-300 
                                    ${status === 'success' ? 'scale-100 opacity-100 rotate-0' : 'scale-50 opacity-0 -rotate-45'}`}
                                        strokeWidth={3}
                                    />
                                    <div className={`absolute inset-0 h-full w-full rounded-full border-2 border-slate-200 border-t-purple-500 transition-all duration-300 animate-spin
                                ${status === 'sending' ? 'opacity-100' : 'opacity-0'}`}
                                    ></div>
                                </div>
                            </button>
                        </div>
                    </div>
                    <p className="mt-6 text-center text-xs text-slate-600 font-medium tracking-wide uppercase">
                        {messages.length > 0 ? "AI can make mistakes. Please review generated information." : "Press Enter to send"}
                    </p>
                </div>
            </main >

            <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        .mask-linear-fade { mask-image: linear-gradient(to top, black 50%, transparent 100%); -webkit-mask-image: linear-gradient(to top, black 50%, transparent 100%); }
      `}</style>
        </div >
    );
}
