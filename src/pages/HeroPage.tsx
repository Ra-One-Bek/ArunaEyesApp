import { useNavigate } from "react-router-dom";
import Header from "./Header";



export default function HeroSection(){
    const navigate = useNavigate();
    return(
        <section className="w-full h-screen bg-gradient-to-t from-violet-500/30 to-violet-400/10 flex flex-col items-center justify-center overflow-hidden">
            <Header />

            <div className="absolute -z-20 w-[400px] h-[400px] top-0 right-30 rounded-full bg-radial from-white/60 via-violet-300 to-purple-500 blur-xl"></div>

            <div className="absolute -z-20 w-[400px] h-[400px] bottom-0 left-50 rounded-full bg-radial from-white/20 via-violet-300 to-sky-900/20 blur-xl"></div>

            
            <div className="lg:w-1/3 w-8/9 h-1/2 grid grid-cols-2 items-center justify-center gap-2 text-white">
                <button onClick={() => navigate("/nav")} className="w-full h-full bg-violet-200 border-1 border-violet-400 shadow-purple-500/40 shadow-md rounded-2xl hover:bg-slate-400 cursor-pointer transition-all duration-300">
                    Navigate
                </button>
                <button onClick={() => navigate("/assistant")} className="w-full h-full bg-violet-200 border-1 border-violet-400 shadow-purple-500/40 shadow-md rounded-2xl hover:bg-slate-400 cursor-pointer transition-all duration-300">
                    AI Asistent
                </button>
                <button onClick={() => navigate("/status")} className="w-full h-full bg-violet-200 border-1 border-violet-400 shadow-purple-500/40 shadow-md rounded-2xl hover:bg-slate-400 cursor-pointer transition-all duration-300">
                    Status Glasses
                </button>
                <button className="w-full h-full bg-violet-200 border-1 border-violet-400 shadow-purple-500/40 shadow-md font-black text-2xl rounded-2xl hover:bg-slate-400 cursor-pointer transition-all duration-300">
                    About
                </button>
            </div>
        </section>
    );
}