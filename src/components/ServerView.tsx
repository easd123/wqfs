import { useState, useRef, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { useStore } from '../lib/store';
import { Hash, Volume2, Plus, Settings, Users, Settings as SettingsIcon, UserPlus, X, Check, Mic, Headphones } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { ChatView } from './ChatView';
import { ServerChatView } from './ServerChatView';
import { VoiceChatView } from './VoiceChatView';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { translations } from '../lib/i18n';
import { usePeerContext } from '../hooks/PeerContext';

export function ServerSidebar() {
  const { activeServerId, activeChannelId, setActiveChannelId, currentUserId, language } = useStore();
  const server = useLiveQuery(() => activeServerId ? db.servers.get(activeServerId) : undefined, [activeServerId]);
  const t = translations[language];
  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined, [currentUserId]);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const { peer } = usePeerContext();
  
  const channels = useLiveQuery(() => {
    if (!activeServerId) return [];
    return db.channels.where('serverId').equals(activeServerId).toArray();
  }, [activeServerId]) || [];

  const textChannels = channels.filter(c => c.type === 'text');
  const voiceChannels = channels.filter(c => c.type === 'voice');

  const friendsLinks = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return db.friends.where('user1Id').equals(currentUserId).or('user2Id').equals(currentUserId).toArray();
  }, [currentUserId]) || [];

  const friendIds = friendsLinks.map(f => f.user1Id === currentUserId ? f.user2Id : f.user1Id);
  const friends = useLiveQuery(() => db.users.where('id').anyOf(friendIds).toArray(), [friendIds]) || [];

  const serverMembers = useLiveQuery(async () => {
    if (!activeServerId) return [];
    return db.serverMembers.where('serverId').equals(activeServerId).toArray();
  }, [activeServerId]) || [];

  const memberIds = serverMembers.map(m => m.userId);
  const inviteableFriends = friends.filter(f => !memberIds.includes(f.id));

  if (!server) return null;

  const createChannel = async (type: 'text' | 'voice') => {
    const name = prompt(`Enter ${type} channel name:`);
    if (!name || !activeServerId) return;
    
    await db.channels.add({
      id: uuidv4(),
      serverId: activeServerId,
      name: name.toLowerCase().replace(/\s+/g, '-'),
      type,
      createdAt: Date.now()
    });
  };

  const handleInvite = async () => {
    if (!activeServerId || selectedFriends.length === 0 || !server) return;
    try {
      // First save locally
      for (const friendId of selectedFriends) {
        await db.serverMembers.add({
          serverId: activeServerId,
          userId: friendId,
          role: 'member',
          joinedAt: Date.now()
        });
      }
      
      // Then send invite via peer to online friends
      if (peer) {
        for (const friendId of selectedFriends) {
           const conn = peer.connect('ais_chat_v5_' + friendId);
           if (conn) conn.on('open', () => {
             conn.send({
               type: 'SERVER_INVITE',
               server,
               channels
             });
           });
        }
      }

      toast.success('Friends invited successfully!');
      setIsInviteModalOpen(false);
      setSelectedFriends([]);
    } catch (error) {
      toast.error('Failed to invite friends');
    }
  };

  return (
    <div className="flex w-60 flex-col bg-[#2b2d31]">
      {/* Header */}
      <div className="flex h-12 items-center justify-between px-4 shadow-sm cursor-pointer hover:bg-[#35373c] transition-colors relative group">
        <span className="font-bold text-gray-100 truncate">{server.name}</span>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsInviteModalOpen(true); }}
          className="text-gray-400 hover:text-gray-100"
          title="Invite People"
        >
          <UserPlus size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-hide">
        {/* Text Channels */}
        <div className="mt-2">
          <div className="flex items-center justify-between px-2 text-xs font-semibold uppercase text-gray-400 hover:text-gray-300">
            <span>Text Channels</span>
            <Plus size={16} className="cursor-pointer" onClick={() => createChannel('text')} />
          </div>
          <div className="mt-1 space-y-0.5">
            {textChannels.map(channel => (
              <button
                key={channel.id}
                onClick={() => {
                  setActiveChannelId(channel.id);
                  if (window.innerWidth < 768) {
                    const { toggleSidebar } = useStore.getState();
                    toggleSidebar();
                  }
                }}
                className={`group flex w-full items-center space-x-2 rounded p-1.5 px-2 hover:bg-[#35373c] ${activeChannelId === channel.id ? 'bg-[#404249] text-white' : 'text-gray-400'}`}
              >
                <Hash size={20} className="text-gray-400" />
                <span className="truncate">{channel.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Voice Channels */}
        <div className="mt-6">
          <div className="flex items-center justify-between px-2 text-xs font-semibold uppercase text-gray-400 hover:text-gray-300">
            <span>Voice Channels</span>
            <Plus size={16} className="cursor-pointer" onClick={() => createChannel('voice')} />
          </div>
          <div className="mt-1 space-y-0.5">
            {voiceChannels.map(channel => (
              <button
                key={channel.id}
                onClick={() => {
                  setActiveChannelId(channel.id);
                  if (window.innerWidth < 768) {
                    const { toggleSidebar } = useStore.getState();
                    toggleSidebar();
                  }
                }}
                className={`group flex w-full items-center space-x-2 rounded p-1.5 px-2 hover:bg-[#35373c] ${activeChannelId === channel.id ? 'bg-[#404249] text-white' : 'text-gray-400'}`}
              >
                <Volume2 size={20} className="text-gray-400" />
                <span className="truncate">{channel.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      
      {/* User Panel */}
      {currentUser && (
        <div className="flex h-[52px] shrink-0 items-center justify-between bg-[#232428] px-2">
          <div 
            className="flex items-center space-x-2 rounded p-1 hover:bg-[#35373c] cursor-pointer"
            onClick={() => {
              navigator.clipboard.writeText(currentUser.id);
              toast.success("Username copied to clipboard!");
            }}
            title="Click to copy Username"
          >
            <div className="relative shrink-0">
              <img src={currentUser.avatar} alt={currentUser.displayName} className="h-8 w-8 rounded-full bg-gray-600" />
              <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#232428] bg-emerald-500" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-white leading-tight truncate w-[60px]">{currentUser.displayName}</span>
              <span className="text-[10px] text-gray-400 leading-tight">Copy Code</span>
            </div>
          </div>
          <div className="flex text-gray-400 shrink-0">
            <button 
              onClick={() => {
                const { setSettingsModalOpen } = useStore.getState();
                setSettingsModalOpen(true);
              }}
              className="rounded p-1.5 hover:bg-[#35373c] hover:text-gray-200"
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      )}

      <AnimatePresence>
        {isInviteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md overflow-hidden rounded-xl bg-[#313338] shadow-2xl"
              dir={language === 'ar' ? 'rtl' : 'ltr'}
            >
              <div className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-gray-100">{language === 'ar' ? 'دعوة الأصدقاء' : 'Invite Friends'}</h2>
                  <button onClick={() => setIsInviteModalOpen(false)} className="text-gray-400 hover:text-gray-100">
                    <X size={20} />
                  </button>
                </div>
                
                {inviteableFriends.length === 0 ? (
                  <div className="text-center text-gray-400 py-8">
                    {language === 'ar' ? 'لا يوجد أصدقاء لدعوتهم' : 'No friends left to invite'}
                  </div>
                ) : (
                  <div className="space-y-1 max-h-60 overflow-y-auto pr-2">
                    {inviteableFriends.map(friend => {
                      const isSelected = selectedFriends.includes(friend.id);
                      return (
                        <div 
                          key={friend.id}
                          className="flex items-center justify-between p-2 rounded cursor-pointer hover:bg-[#1e1f22] transition-colors"
                          onClick={() => {
                            setSelectedFriends(prev => 
                              isSelected ? prev.filter(id => id !== friend.id) : [...prev, friend.id]
                            );
                          }}
                        >
                          <div className="flex items-center space-x-2">
                            <img src={friend.avatar} alt="" className="w-8 h-8 rounded-full bg-gray-600" />
                            <span className="text-sm font-medium text-gray-200">{friend.displayName}</span>
                          </div>
                          <div className={`w-5 h-5 rounded border flex items-center justify-center ${isSelected ? 'bg-indigo-500 border-indigo-500' : 'border-gray-500'}`}>
                            {isSelected && <Check size={14} className="text-white" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="bg-[#2b2d31] p-4 flex justify-end">
                <button
                  onClick={handleInvite}
                  disabled={selectedFriends.length === 0}
                  className="rounded bg-indigo-500 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 disabled:opacity-50"
                >
                  {language === 'ar' ? 'إرسال دعوة' : 'Send Invite'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { ServerMemberList } from './ServerMemberList';
export function ServerView() {
  const { activeChannelId } = useStore();
  const channel = useLiveQuery(() => activeChannelId ? db.channels.get(activeChannelId) : undefined, [activeChannelId]);

  const { activeServerId } = useStore();
  return (
    <div className="flex h-full flex-1">
      
      <div className="flex-1 flex flex-col bg-[#313338] min-w-0">
        {channel ? (
          channel.type === 'text' ? (
            <ServerChatView channel={channel} />
          ) : (
            <VoiceChatView channel={channel} />
          )
        ) : (
          <div className="flex h-full items-center justify-center text-gray-400">
            Select a channel
          </div>
        )}
      </div>
      {activeServerId && channel?.type === 'text' && (
        <div className="hidden lg:block h-full">
          <ServerMemberList serverId={activeServerId} />
        </div>
      )}
    </div>
  );
}

