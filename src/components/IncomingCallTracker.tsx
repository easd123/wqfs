import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '../lib/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, PhoneOff } from 'lucide-react';
import { usePeerContext } from '../hooks/PeerContext';

// Standard ringing sound (data URL for simplicity)
const RINGING_SOUND = 'https://actions.google.com/sounds/v1/alarms/phone_ringing.ogg';

export function IncomingCallTracker() {
  const { currentUserId, setActiveDmUserId, setActiveChannelId } = useStore();
  const [incomingCall, setIncomingCall] = useState<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeCalls = useLiveQuery(() => db.activeCalls.where('status').equals('ringing').toArray()) || [];

  useEffect(() => {
    if (!currentUserId) return;
    
    // Find a ringing call intended for me
    // A DM call has my ID in participants or dmId
    // A Server call has my serverId in it, but wait, server calls usually don't "ring" people directly, unless it's a DM call.
    // The prompt says "اي احد يدق سواء من الخاص او من القروب اذا اتصل يجي للكل صوت اتصال نفس الديسكورد"
    // So if someone calls from a group, it rings for all members of the group? That's what the user asked!
    
    const findCall = async () => {
      for (const call of activeCalls) {
        if (call.callerId === currentUserId) continue; // I am the caller
        
        // If it's a DM, it rings if I'm in participants, OR if it's a dmId and I am part of the dmId
        if (call.id.includes(currentUserId)) {
           return call;
        }

        // If it's a group/server call
        if (call.serverId) {
           const amIMember = await db.serverMembers.where({ serverId: call.serverId, userId: currentUserId }).first();
           if (amIMember) return call;
        }
      }
      return null;
    };

    findCall().then(call => setIncomingCall(call));

  }, [activeCalls, currentUserId]);

  useEffect(() => {
    if (incomingCall) {
      if (!audioRef.current) {
        audioRef.current = new Audio(RINGING_SOUND);
        audioRef.current.loop = true;
      }
      audioRef.current.play().catch(e => console.error("Audio play failed, maybe user didn't interact yet", e));
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    }
  }, [incomingCall]);

  const handleAccept = async () => {
    if (!incomingCall || !currentUserId) return;
    
    // update status to active if it's DM, or just join it
    await db.activeCalls.update(incomingCall.id, {
      status: 'active',
      participants: [...incomingCall.participants, currentUserId]
    });

    if (incomingCall.serverId) {
       setActiveChannelId(incomingCall.id);
    } else {
       // It's a DM, extract friend ID
       const friendId = incomingCall.id.replace(currentUserId, '').replace('_', '');
       setActiveDmUserId(friendId);
    }
    setIncomingCall(null);
  };

  const handleDecline = async () => {
    if (!incomingCall) return;
    // For DMs, decline means ending the call for both. For server, just hide the ring for me?
    // Let's just delete the call if it's DM, or update status to 'ended'
    if (!incomingCall.serverId) {
      await db.activeCalls.update(incomingCall.id, { status: 'ended' });
    }
    setIncomingCall(null);
  };

  if (!incomingCall) return null;

  return (
    <div className="fixed top-10 right-10 z-[100]">
      <AnimatePresence>
        <motion.div 
          initial={{ opacity: 0, scale: 0.8, y: -20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: -20 }}
          className="bg-[#1e1f22] p-4 rounded-xl shadow-2xl border border-[#2b2d31] flex flex-col items-center min-w-[250px]"
        >
          <div className="w-16 h-16 bg-[#2b2d31] rounded-full flex items-center justify-center mb-4 animate-pulse">
            <Phone size={32} className="text-emerald-500" />
          </div>
          <h3 className="text-white font-bold text-lg mb-1">Incoming Call</h3>
          <p className="text-gray-400 text-sm mb-6">Someone is calling you...</p>
          <div className="flex space-x-4 w-full">
            <button 
              onClick={handleDecline}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-md font-bold transition-colors flex justify-center"
            >
              <PhoneOff size={20} />
            </button>
            <button 
              onClick={handleAccept}
              className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-2 rounded-md font-bold transition-colors flex justify-center"
            >
              <Phone size={20} />
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
