import toast from "react-hot-toast";
import { useStore } from '../lib/store';
import { db } from '../lib/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { Users, UserPlus, Inbox, Settings, Mic, Headphones, Search, Plus } from 'lucide-react';
import { cn } from '../lib/utils';
import { useState } from 'react';

export function InnerSidebar() {
  const { currentUserId, activeDmUserId, setActiveDmUserId } = useStore();
  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined);
  
  // Get friends
  const friends = useLiveQuery(async () => {
    if (!currentUserId) return [];
    const friendLinks = await db.friends.where('user1Id').equals(currentUserId).or('user2Id').equals(currentUserId).toArray();
    const friendIds = friendLinks.map(f => f.user1Id === currentUserId ? f.user2Id : f.user1Id);
    return db.users.where('id').anyOf(friendIds).toArray();
  }, [currentUserId]) || [];

  return (
    <div className="flex w-60 flex-col bg-[#2b2d31]">
      {/* Top Search / Header */}
      <div className="flex h-12 items-center px-2 shadow-sm">
        <button className="flex h-7 w-full items-center rounded bg-[#1e1f22] px-2 text-sm text-gray-400 transition-colors hover:bg-[#1e1f22]/80">
          Find or start a conversation
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden p-2 scrollbar-hide">
        <div className="space-y-0.5">
          <button 
            onClick={() => {
              setActiveDmUserId(null);
              if (window.innerWidth < 768) {
                const { toggleSidebar } = useStore.getState();
                toggleSidebar();
              }
            }}
            className={cn(
              "flex w-full items-center space-x-3 rounded p-2 text-gray-300 hover:bg-[#35373c] hover:text-gray-100",
              activeDmUserId === null && "bg-[#404249] text-white"
            )}
          >
            <Users size={20} />
            <span className="font-medium">Friends</span>
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between px-2 text-xs font-semibold uppercase text-gray-400 hover:text-gray-300">
          <span>Direct Messages</span>
          <Plus size={16} className="cursor-pointer" />
        </div>

        <div className="mt-2 space-y-0.5">
          {friends.map(friend => (
            <button
              key={friend.id}
              onClick={() => {
                setActiveDmUserId(friend.id);
                if (window.innerWidth < 768) {
                  const { toggleSidebar } = useStore.getState();
                  toggleSidebar();
                }
              }}
              className={cn(
                "group flex w-full items-center space-x-3 rounded p-2 text-gray-400 hover:bg-[#35373c] hover:text-gray-100",
                activeDmUserId === friend.id && "bg-[#404249] text-white"
              )}
            >
              <div className="relative">
                <img src={friend.avatar} alt={friend.displayName} className="h-8 w-8 rounded-full bg-gray-600" />
                <div className={cn(
                  "absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#2b2d31]",
                  friend.status === 'online' ? "bg-emerald-500" : "bg-gray-500"
                )} />
              </div>
              <span className="truncate font-medium">{friend.displayName}</span>
            </button>
          ))}
        </div>
      </div>

      {/* User Panel */}
      {currentUser && (
        <div className="flex h-[52px] items-center justify-between bg-[#232428] px-2">
          <div 
            className="flex items-center space-x-2 rounded p-1 hover:bg-[#35373c] cursor-pointer"
            onClick={() => {
              navigator.clipboard.writeText(currentUser.id);
              toast.success("Username copied to clipboard!");
            }}
            title="Click to copy Username"
          >
            <div className="relative">
              <img src={currentUser.avatar} alt={currentUser.displayName} className="h-8 w-8 rounded-full bg-gray-600" />
              <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#232428] bg-emerald-500" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-white leading-tight truncate w-[60px]">{currentUser.displayName}</span>
              <span className="text-[10px] text-gray-400 leading-tight">Copy Code</span>
            </div>
          </div>
          <div className="flex text-gray-400">
            <button className="rounded p-1.5 hover:bg-[#35373c] hover:text-gray-200">
              <Mic size={18} />
            </button>
            <button className="rounded p-1.5 hover:bg-[#35373c] hover:text-gray-200">
              <Headphones size={18} />
            </button>
            <button 
              onClick={() => {
                const { setSettingsModalOpen } = useStore.getState();
                setSettingsModalOpen(true);
              }}
              title="Settings"
              className="rounded p-1.5 hover:bg-[#35373c] hover:text-gray-200"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
