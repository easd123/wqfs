import React from "react";
import { useState, useRef, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { DMCallView } from './DMCallView';
import { useStore } from '../lib/store';
import { Hash, Phone, Video, Users, Search, Inbox, HelpCircle, PlusCircle, Gift, Image as ImageIcon, Smile, X, Edit2, Trash2  , Menu } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { translations } from '../lib/i18n';
import { usePeerContext } from '../hooks/PeerContext';

export function ChatView() {
  const { currentUserId, activeDmUserId, language, toggleSidebar } = useStore();
  const t = translations[language];
  const { connections, connectToPeer } = usePeerContext();
  const [content, setContent] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  
  const activeUser = useLiveQuery(() => activeDmUserId ? db.users.get(activeDmUserId) : undefined, [activeDmUserId]);

  
  const dmId = currentUserId && activeDmUserId 
    ? [currentUserId, activeDmUserId].sort().join('_') 
    : undefined;

  
  useEffect(() => {
    if (activeDmUserId && !connections[activeDmUserId]) {
      connectToPeer(activeDmUserId);
    }
  }, [activeDmUserId, connections, connectToPeer]);

  
  const activeCall = useLiveQuery(() => dmId ? db.activeCalls.get(dmId) : undefined, [dmId]);

  const messages = useLiveQuery(() => {
    if (!dmId) return [];
    return db.messages.where('dmId').equals(dmId).sortBy('timestamp');
  }, [dmId]) || [];

  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined);

  const startCall = async (video: boolean) => {
    if (!dmId || !currentUserId || !activeDmUserId) return;
    
    // Create an active call document
    await db.activeCalls.add({
      id: dmId,
      callerId: currentUserId,
      participants: [currentUserId],
      status: 'ringing',
      createdAt: Date.now()
    });
    
    // Then wait for the other user to join and connect!
    // Actually we can reuse VoiceChatView for DMs, but VoiceChatView currently only supports channelId.
    // Let's create a state for DM calling. Wait, if there's an activeCall for this dmId, we should render the Call UI inside ChatView!
  };


  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, attachment]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        setAttachment(ev.target.result as string);
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!content.trim() && !attachment) || !currentUserId || !dmId) return;

    const msg = {
      id: uuidv4(),
      dmId,
      senderId: currentUserId,
      content,
      attachments: attachment ? [attachment] : undefined,
      timestamp: Date.now()
    };

    await db.messages.add(msg);
    
    
    
if (activeDmUserId) {

      if (connections[activeDmUserId]) {
        connections[activeDmUserId].send({ type: 'MESSAGE', message: msg });
      } else {
        // If not connected yet, queue it or try to connect and send (for simplicity, we'll connect and it'll send on next msg)
        connectToPeer(activeDmUserId);
        // removed redundant toast
      }
    }


    setContent('');
    setAttachment(null);
  };

  const startEdit = (msgId: string, currentContent: string) => {
    setEditingMessageId(msgId);
    setEditContent(currentContent);
  };

  const saveEdit = async () => {
    if (!editingMessageId) return;
    await db.messages.update(editingMessageId, {
      content: editContent,
      editedAt: Date.now()
    });
    setEditingMessageId(null);
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditContent('');
  };

  const deleteMessage = async (msgId: string) => {
    await db.messages.delete(msgId);
  };

  if (!activeUser) return <div className="flex-1 bg-[#313338]" />;

  return (
    <div className="flex h-full flex-col bg-[#313338]">
      {/* Header */}
      <div className="flex h-12 flex-shrink-0 items-center justify-between border-b border-[#1e1f22] px-4 shadow-sm">
        <div className="flex items-center space-x-3 text-gray-100">
          <Menu size={24} className="md:hidden text-gray-400 hover:text-gray-200 cursor-pointer shrink-0" onClick={toggleSidebar} />
          <Hash size={24} className="text-gray-400" />
          <span className="font-semibold">{activeUser.displayName}</span>
          <div className={`h-2 w-2 rounded-full ${activeUser.status === 'online' ? 'bg-emerald-500' : 'bg-gray-500'}`} />
        </div>
        <div className="flex items-center space-x-4 text-gray-400">
          <Phone size={20} className="cursor-pointer hover:text-gray-200" onClick={() => startCall(false)} />
          <Video size={20} className="cursor-pointer hover:text-gray-200" onClick={() => startCall(true)} />
          
          <Users size={20} className="cursor-pointer hover:text-gray-200" />
          <button 
             onClick={async () => {
                if (!currentUserId || !activeDmUserId || !currentUser) return;
                const blocked = currentUser.blockedUsers || [];
                if (blocked.includes(activeDmUserId)) {
                   await db.users.update(currentUserId, { blockedUsers: blocked.filter(id => id !== activeDmUserId) });
                   toast.success("User unblocked");
                } else {
                   await db.users.update(currentUserId, { blockedUsers: [...blocked, activeDmUserId] });
                   toast.success("User blocked");
                }
             }}
             className="text-gray-400 hover:text-red-500 cursor-pointer"
             title={currentUser?.blockedUsers?.includes(activeDmUserId || '') ? "Unblock User" : "Block User"}
          >
             <X size={20} />
          </button>

          <div className="flex h-6 w-36 items-center rounded bg-[#1e1f22] px-2 text-xs">
            <span className="flex-1">Search</span>
            <Search size={14} />
          </div>
          <Inbox size={20} className="cursor-pointer hover:text-gray-200" />
          <HelpCircle size={20} className="cursor-pointer hover:text-gray-200" />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-hide">
        <div className="mb-8 mt-12">
          <img src={activeUser.avatar} alt="" className="mb-4 h-20 w-20 rounded-full bg-gray-600 object-cover" />
          <h1 className="text-3xl font-bold text-gray-100">{activeUser.displayName}</h1>
          <p className="mt-2 text-gray-400">
            This is the beginning of your direct message history with <strong className="text-gray-200">@{activeUser.username}</strong>.
          </p>
        </div>

        <div className="space-y-4 flex flex-col justify-end min-h-full">
          {messages.map((msg, idx) => {
            const showHeader = idx === 0 || messages[idx - 1].senderId !== msg.senderId || (msg.timestamp - messages[idx - 1].timestamp > 300000);
            const isMe = msg.senderId === currentUserId;
            const user = isMe ? currentUser : activeUser;

            return (
              <div key={msg.id} className={`group relative flex pr-4 hover:bg-[#2b2d31]/50 rounded-md py-1 ${showHeader ? 'mt-4' : 'mt-0'}`}>
                <div className="w-16 flex-shrink-0 flex justify-center">
                  {showHeader ? (
                    <img src={user?.avatar} alt="" className="mt-0.5 h-10 w-10 cursor-pointer rounded-full bg-gray-600 object-cover" />
                  ) : (
                    <span className="mt-1 hidden text-[10px] text-gray-500 hover:inline-block">
                      {format(msg.timestamp, 'hh:mm a')}
                    </span>
                  )}
                </div>
                <div className="flex flex-col flex-1 relative">
                  {showHeader && (
                    <div className="flex items-baseline space-x-2">
                      <span className="cursor-pointer font-medium text-gray-100 hover:underline">{user?.displayName}</span>
                      <span className="text-xs text-gray-400">{format(msg.timestamp, 'MM/dd/yyyy hh:mm a')}</span>
                    </div>
                  )}
                  {editingMessageId === msg.id ? (
                    <div className="mt-2 flex flex-col">
                      <input 
                        type="text" 
                        value={editContent} 
                        onChange={(e) => setEditContent(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit();
                          if (e.key === 'Escape') cancelEdit();
                        }}
                        className="bg-[#383a40] text-gray-100 p-2 rounded outline-none mb-1 w-full"
                        autoFocus
                      />
                      <span className="text-xs text-gray-400">escape to <button className="text-indigo-400 hover:underline" onClick={cancelEdit}>cancel</button> • enter to <button className="text-indigo-400 hover:underline" onClick={saveEdit}>save</button></span>
                    </div>
                  ) : (
                    <>
                      {msg.content && (
                        <span className="text-gray-300 leading-relaxed break-words whitespace-pre-wrap">
                          {msg.content}
                          {msg.editedAt && <span className="text-[10px] text-gray-500 ml-1 select-none">{t.edited}</span>}
                        </span>
                      )}
                      {msg.attachments?.map((att, i) => (
                        <img key={i} src={att} alt="Attachment" className="mt-2 max-w-md max-h-80 rounded-md object-contain bg-[#2b2d31]" />
                      ))}
                    </>
                  )}
                  
                  {/* Actions overlay */}
                  {isMe && editingMessageId !== msg.id && (
                    <div className="absolute top-0 right-0 hidden group-hover:flex bg-[#313338] border border-[#1e1f22] rounded shadow-sm">
                      <button 
                        onClick={() => startEdit(msg.id, msg.content)}
                        className="p-2 text-gray-400 hover:text-gray-100 hover:bg-[#404249] transition-colors"
                        title={t.editMessage}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button 
                        onClick={() => deleteMessage(msg.id)}
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-[#404249] transition-colors"
                        title={t.deleteMessage}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="px-4 pb-6 pt-2">
        
        {currentUser?.blockedUsers?.includes(activeDmUserId || '') ? (
          <div className="p-4 text-center text-red-400 bg-[#383a40] rounded-lg">You have blocked this user. Unblock them to send messages.</div>
        ) : (
          <form onSubmit={handleSend} className="relative flex flex-col rounded-lg bg-[#383a40]">

          {attachment && (
            <div className="p-4 border-b border-[#2b2d31] flex">
              <div className="relative inline-block">
                {attachment.startsWith('data:video') ? (
                  <video src={attachment} controls className="h-40 w-40 object-cover rounded-md bg-[#2b2d31]" />
                ) : attachment.startsWith('data:audio') ? (
                  <audio src={attachment} controls className="h-12 w-40 rounded-md bg-[#2b2d31]" />
                ) : (
                  <img src={attachment} alt="Upload preview" className="h-40 w-40 object-cover rounded-md bg-[#2b2d31]" />
                )}
                <button 
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 text-white hover:bg-red-600"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
          <div className="flex items-center px-4 py-2">
            <button 
              type="button" 
              onClick={() => fileInputRef.current?.click()}
              className="mr-2 sm:mr-4 shrink-0 text-gray-400 hover:text-gray-200"
            >
              <PlusCircle size={24} />
            </button>
            <input
              type="text"
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder={`Message @${activeUser.displayName}`}
              className="flex-1 bg-transparent text-gray-100 outline-none"
            />
            <div className="ml-2 sm:ml-4 flex space-x-2 sm:space-x-3 text-gray-400 shrink-0">
              <button type="button" className="hidden sm:block hover:text-gray-200"><Gift size={24} /></button>
              <button type="button" onClick={() => fileInputRef.current?.click()} className="hover:text-gray-200"><ImageIcon size={24} /></button>
              <button type="button" className="hidden sm:block hover:text-gray-200"><Smile size={24} /></button>
            </div>
          </div>
        </form>
        )}
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*,video/*,audio/*" 
          onChange={handleFileChange} 
        />
      </div>
    </div>
  );
}
