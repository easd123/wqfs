import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '../lib/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2, MonitorUp } from 'lucide-react';
import { usePeerContext } from '../hooks/PeerContext';
import { motion } from 'framer-motion';
import { RemoteParticipant } from './VoiceChatView'; // Need to reuse this if exported

export function DMCallView({ dmId }: { dmId: string }) {
  const { currentUserId } = useStore();
  const { localStream, peer, callPeer, remoteStreams, shareScreen, toggleVideo, startMedia, stopMedia } = usePeerContext();
  
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined);
  const activeCall = useLiveQuery(() => db.activeCalls.get(dmId), [dmId]);

  useEffect(() => {
    if (!localStream) {
       startMedia(isVideoOn).then(() => {
          if (activeCall && activeCall.participants.includes(currentUserId!)) {
             activeCall.participants.forEach(p => {
               if (p !== currentUserId) callPeer(p, isVideoOn);
             });
          }
       });
    }
  }, [dmId]);

  useEffect(() => {
    if (localStream) {
      localStream.getAudioTracks().forEach(track => {
        track.enabled = !isMuted;
      });
      if (videoRef.current && isVideoOn) {
         videoRef.current.srcObject = localStream;
      }
    }
  }, [isMuted, localStream, isVideoOn]);

  const leaveCall = async () => {
    if (!currentUserId) return;
    let call = await db.activeCalls.get(dmId);
    if (call) {
      const updatedParticipants = call.participants.filter(p => p !== currentUserId);
      if (updatedParticipants.length === 0) {
        await db.activeCalls.delete(dmId);
      } else {
        await db.activeCalls.update(dmId, { participants: updatedParticipants, status: updatedParticipants.length === 1 ? 'ended' : 'active' });
      }
    }
    stopMedia();
  };

  const handleToggleVideo = () => {
    const newVal = !isVideoOn;
    setIsVideoOn(newVal);
    toggleVideo(newVal);
  };

  const participantsList = activeCall?.participants || [];
  const activeParticipants = useLiveQuery(() => db.users.where('id').anyOf(participantsList).toArray(), [participantsList]) || [];

  return (
    <div className="flex flex-col h-64 bg-[#000000] border-b border-[#1e1f22] relative">
       <div className="flex-1 flex overflow-x-auto p-4 space-x-4 items-center justify-center">
            {currentUser && (
              <motion.div 
                className={`relative flex h-full aspect-video flex-col items-center justify-center overflow-hidden rounded-xl bg-[#2b2d31] ring-2 transition-all ${!isMuted ? 'ring-emerald-500' : 'ring-transparent'}`}
              >
                {isVideoOn && localStream ? (
                  <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                ) : (
                  <img src={currentUser.avatar} alt="" className="h-16 w-16 rounded-full object-cover" />
                )}
                <div className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white">
                  You
                </div>
                {isMuted && (
                  <div className="absolute right-2 top-2 rounded-full bg-red-500 p-1 text-white">
                    <MicOff size={12} />
                  </div>
                )}
              </motion.div>
            )}
            
            {activeParticipants.filter(p => p.id !== currentUserId).map(participant => {
              const stream = remoteStreams[participant.id];
              return (
                 <motion.div key={participant.id} className="relative flex h-full aspect-video flex-col items-center justify-center overflow-hidden rounded-xl bg-[#2b2d31]">
                    {stream ? (
                      <video autoPlay playsInline className="h-full w-full object-cover" ref={el => { if (el) el.srcObject = stream; }} />
                    ) : (
                      <img src={participant.avatar} alt="" className="h-16 w-16 rounded-full object-cover" />
                    )}
                    <div className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white">
                      {participant.displayName}
                    </div>
                 </motion.div>
              );
            })}
            
            {activeCall?.status === 'ringing' && activeCall.callerId === currentUserId && (
               <div className="text-gray-400 font-semibold animate-pulse">
                  Ringing...
               </div>
            )}
       </div>
       <div className="flex h-16 flex-shrink-0 items-center justify-center space-x-4 bg-[#2b2d31]/80 px-4">
          <button 
            onClick={handleToggleVideo}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${isVideoOn ? 'bg-indigo-500 text-white hover:bg-indigo-600' : 'bg-[#313338] text-white hover:bg-[#3f4147]'}`}
          >
            {isVideoOn ? <Video size={18} /> : <VideoOff size={18} />}
          </button>
          
          <button 
            onClick={shareScreen}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#313338] text-white hover:bg-indigo-500 transition-colors"
          >
            <MonitorUp size={18} />
          </button>

          <button 
            onClick={() => setIsMuted(!isMuted)}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${isMuted ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-[#313338] text-white hover:bg-[#3f4147]'}`}
          >
            {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <button 
            onClick={leaveCall}
            className="flex h-10 w-14 items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600"
          >
            <PhoneOff size={18} />
          </button>
        </div>
    </div>
  );
}
