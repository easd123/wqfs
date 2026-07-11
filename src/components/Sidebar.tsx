import { useStore } from '../lib/store';
import { db } from '../lib/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { MessageSquare, Plus, Compass, Download } from 'lucide-react';
import { cn } from '../lib/utils';
import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

export function Sidebar() {
  const { activeServerId, setActiveServerId, setCreateServerModalOpen } = useStore();
  const servers = useLiveQuery(() => db.servers.toArray()) || [];
  
  const handleCreateServerClick = () => {
    setCreateServerModalOpen(true);
  };
  
  return (
    <nav className="flex h-full w-[72px] flex-col items-center space-y-2 bg-[#1e1f22] py-3 pt-3">
      {/* Home Button */}
      <div className="group relative flex items-center justify-center">
        <div className={cn(
          "absolute left-0 w-1 rounded-r-full bg-white transition-all duration-200",
          activeServerId === null ? "h-10" : "h-2 scale-0 group-hover:h-5 group-hover:scale-100"
        )} />
        <button
          onClick={() => setActiveServerId(null)}
          className={cn(
            "flex h-12 w-12 items-center justify-center overflow-hidden rounded-[24px] bg-[#313338] text-gray-100 transition-all duration-200 group-hover:rounded-[16px] group-hover:bg-indigo-500",
            activeServerId === null && "rounded-[16px] bg-indigo-500"
          )}
        >
          <MessageSquare size={24} />
        </button>
      </div>

      <div className="mx-2 h-[2px] w-8 rounded-full bg-[#35363c]" />

      {/* Server List */}
      <div className="flex w-full flex-1 flex-col items-center space-y-2 overflow-y-auto overflow-x-hidden pt-2 scrollbar-hide">
        {servers.map((server) => (
          <div key={server.id} className="group relative flex items-center justify-center">
            <div className={cn(
              "absolute left-0 w-1 rounded-r-full bg-white transition-all duration-200",
              activeServerId === server.id ? "h-10" : "h-2 scale-0 group-hover:h-5 group-hover:scale-100"
            )} />
            <button
              onClick={() => setActiveServerId(server.id)}
              className={cn(
                "flex h-12 w-12 items-center justify-center overflow-hidden rounded-[24px] bg-[#313338] transition-all duration-200 group-hover:rounded-[16px]",
                activeServerId === server.id && "rounded-[16px] bg-indigo-500"
              )}
            >
              {server.icon ? (
                <img src={server.icon} alt={server.name} className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm font-medium text-gray-100">{server.name.charAt(0)}</span>
              )}
            </button>
          </div>
        ))}

        {/* Add Server Button */}
        <div className="group relative flex items-center justify-center mt-2">
          <button onClick={handleCreateServerClick} className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-[24px] bg-[#313338] text-emerald-500 transition-all duration-200 group-hover:rounded-[16px] group-hover:bg-emerald-500 group-hover:text-white">
            <Plus size={24} />
          </button>
        </div>
      </div>
    </nav>
  );
}
