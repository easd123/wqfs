import React from "react";
import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store';
import { db } from '../lib/db';
import { v4 as uuidv4 } from 'uuid';
import { X, Upload, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePeerContext } from '../hooks/PeerContext';

export function CreateServerModal() {
  const { isCreateServerModalOpen, setCreateServerModalOpen, currentUserId, setActiveServerId, language } = useStore();
  const [serverName, setServerName] = useState('');
  const [icon, setIcon] = useState('');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const { peer } = usePeerContext();

  const friendsLinks = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return db.friends.where('user1Id').equals(currentUserId).or('user2Id').equals(currentUserId).toArray();
  }, [currentUserId]) || [];

  const friendIds = friendsLinks.map(f => f.user1Id === currentUserId ? f.user2Id : f.user1Id);
  const friends = useLiveQuery(() => db.users.where('id').anyOf(friendIds).toArray(), [friendIds]) || [];

  if (!isCreateServerModalOpen) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setIcon(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async () => {
    if (!serverName.trim() || !currentUserId) return;

    const newServerId = uuidv4();
    try {
      const newServer = {
        id: newServerId,
        name: serverName,
        description: '',
        ownerId: currentUserId,
        icon,
        createdAt: Date.now()
      };
      
      const generalText = {
        id: uuidv4(),
        serverId: newServerId,
        name: 'general',
        type: 'text' as const,
        createdAt: Date.now()
      };
      
      const generalVoice = {
        id: uuidv4(),
        serverId: newServerId,
        name: 'General Voice',
        type: 'voice' as const,
        createdAt: Date.now()
      };

      await db.servers.add(newServer);
      await db.channels.add(generalText);
      await db.channels.add(generalVoice);

      // Add self as member
      await db.serverMembers.add({
        serverId: newServerId,
        userId: currentUserId,
        role: 'owner',
        joinedAt: Date.now()
      });

      for (const friendId of selectedFriends) {
        await db.serverMembers.add({
          serverId: newServerId,
          userId: friendId,
          role: 'member',
          joinedAt: Date.now()
        });
      }
      
      if (peer && selectedFriends.length > 0) {
        for (const friendId of selectedFriends) {
           const conn = peer.connect('ais_chat_v5_' + friendId);
        if (conn) conn.on('open', () => {
             conn.send({
               type: 'SERVER_INVITE',
               server: newServer,
               channels: [generalText, generalVoice]
             });
           });
        }
      }

      toast.success(language === 'ar' ? 'تم إنشاء الخادم بنجاح!' : 'Server created!');
      setCreateServerModalOpen(false);
      setActiveServerId(newServerId);
      setServerName('');
      setIcon('');
      setSelectedFriends([]);
    } catch (err) {
      toast.error(language === 'ar' ? 'فشل إنشاء الخادم' : 'Failed to create server');
    }
  };

  return (
    <AnimatePresence>
      {isCreateServerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-md overflow-hidden rounded-xl bg-[#313338] shadow-2xl"
          >
            <div className="p-6 text-center" dir={language === 'ar' ? 'rtl' : 'ltr'}>
              <button
                onClick={() => setCreateServerModalOpen(false)}
                className={`absolute ${language === 'ar' ? 'left-4' : 'right-4'} top-4 rounded-full p-1 text-gray-400 transition-colors hover:bg-[#1e1f22] hover:text-gray-100`}
              >
                <X size={24} />
              </button>
              
              <h2 className="mb-2 text-2xl font-bold text-gray-100">{language === 'ar' ? 'قم بتخصيص الخادم الخاص بك' : 'Customize your server'}</h2>
              <p className="mb-6 text-sm text-gray-400">
                {language === 'ar' ? 'امنح الخادم الجديد الخاص بك شخصية من خلال اسم وأيقونة. يمكنك دائما تغييرها لاحقًا.' : 'Give your new server a personality with a name and an icon. You can always change it later.'}
              </p>

              <div className="mb-6 flex justify-center">
                <div 
                  className="group relative flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-gray-500 bg-[#1e1f22] transition-colors hover:border-gray-400"
                  onClick={() => iconInputRef.current?.click()}
                >
                  {icon ? (
                    <img src={icon} alt="Server icon" className="h-full w-full object-cover" />
                  ) : (
                    <Upload size={24} className="text-gray-400 group-hover:text-gray-300" />
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="text-[10px] font-bold text-white uppercase">{language === 'ar' ? 'رفع' : 'Upload'}</span>
                  </div>
                </div>
              </div>

              <div className="text-left space-y-2">
                <label className="text-xs font-bold uppercase text-gray-400">{language === 'ar' ? 'اسم الخادم' : 'Server Name'}</label>
                <input
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  className="w-full rounded bg-[#1e1f22] p-2.5 text-gray-100 outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder={language === 'ar' ? 'خادمي الرائع' : 'My Awesome Server'}
                />
              </div>

              {friends.length > 0 && (
                <div className="text-left mt-6 space-y-2 max-h-40 overflow-y-auto pr-2">
                  <label className="text-xs font-bold uppercase text-gray-400">{language === 'ar' ? 'دعوة الأصدقاء' : 'Invite Friends'}</label>
                  <div className="space-y-1">
                    {friends.map(friend => {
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
                </div>
              )}
            </div>

            <div className="flex items-center justify-between bg-[#2b2d31] p-4" dir={language === 'ar' ? 'rtl' : 'ltr'}>
              <button
                onClick={() => setCreateServerModalOpen(false)}
                className="text-sm font-medium text-gray-100 hover:underline"
              >
                {language === 'ar' ? 'عودة' : 'Back'}
              </button>
              <button
                onClick={handleCreate}
                disabled={!serverName.trim()}
                className="rounded bg-indigo-500 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {language === 'ar' ? 'إنشاء' : 'Create'}
              </button>
            </div>

            <input 
              type="file" 
              ref={iconInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleImageUpload} 
            />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
