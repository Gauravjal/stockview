import React, { useEffect, useState } from "react";
import Watchlist from "./Watchlist";
import { MdClose } from "react-icons/md";
import { AiOutlineStar } from "react-icons/ai";
function SideBar() {
  const [sidebarVisible, setSidebarVisible] = useState(false);

  useEffect(() => {
    if (!sidebarVisible) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSidebarVisible(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarVisible]);

  return (
    <div>
      <button
        type="button"
        aria-expanded={sidebarVisible}
        aria-controls="watchlist-drawer"
        className="flex h-11 items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700 transition hover:border-emerald-200 hover:bg-emerald-100 focus:outline-none focus:ring-4 focus:ring-emerald-100 sm:px-4"
        onClick={() => setSidebarVisible(true)}
      >
        <AiOutlineStar aria-hidden="true" className="text-lg" />
        <span>Watchlist</span>
      </button>
      {sidebarVisible && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setSidebarVisible(false)} aria-hidden="true" />
          <aside id="watchlist-drawer" aria-label="Watchlist" className="absolute inset-y-0 left-0 w-80 max-w-[90vw] border-r border-slate-200/80 bg-white shadow-2xl">
            <button type="button" aria-label="Close watchlist" onClick={() => setSidebarVisible(false)}
              className="absolute right-3.5 top-4 z-10 rounded-xl border border-slate-100 bg-white/90 p-2 text-slate-500 shadow-sm transition hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-300">
              <MdClose aria-hidden="true" />
            </button>
            <Watchlist />
          </aside>
        </div>
      )}
    </div>
  );
}

export default SideBar;
