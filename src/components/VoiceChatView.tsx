import React from "react";
import { useState, useEffect, useRef } from 'react';
import { Channel } from '../lib/db';
import { Volume2, PhoneOff, Mic, MicOff, Video, VideoOff, MonitorUp, Settings, VolumeX  , Menu } from 'lucide-react';
import { usePeerContext } from '../hooks/PeerContext';
import { useStore } from '../lib/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { motion } from 'framer-motion';
import { translations } from '../lib/i18n';

// Helper component for remote audio/video
export const RemoteParticipant: React.FC<{ participant: any, stream?: MediaStream, isLocalMuted: boolean, language: string }> = ({ participant, stream, isLocalMuted, language }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [volume, setVolume] = useState(1);
  const [mutedLocally, setMutedLocally] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const t = translations[language as 'en' | 'ar'] || translations.en;

  useEffect(() => {
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = mutedLocally;
    }
  }, [volume, mutedLocally]);

  const hasVideo = stream?.getVideoTracks().length ? stream.getVideoTracks().length > 0 : false;

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-xl bg-[#000000] ring-2 ring-transparent transition-all`}
      onMouseEnter={() => setShowControls(true)}
      onMouseLeave={() => setShowControls(false)}
    >
      {hasVideo ? (
        <video ref={audioRef as any} autoPlay playsInline className="h-full w-full object-cover" />
      ) : (
        <>
          <img src={participant.avatar} alt="" className="h-20 w-20 rounded-full object-cover" />
          <audio ref={audioRef} autoPlay playsInline className="hidden" />
        </>
      )}
      <div className="absolute bottom-3 left-3 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white backdrop-blur-sm">
        {participant.displayName}
      </div>

      {/* Hover Controls */}
      {showControls && (
        <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center space-y-4 p-4 backdrop-blur-sm">
          <div className="flex items-center space-x-2 bg-[#2b2d31] p-2 rounded-lg">
            <button 
              onClick={() => setMutedLocally(!mutedLocally)}
              className="text-white hover:text-red-400 p-1"
            >
              {mutedLocally || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.05" 
              value={mutedLocally ? 0 : volume}
              onChange={(e) => {
                setVolume(parseFloat(e.target.value));
                if (parseFloat(e.target.value) > 0) setMutedLocally(false);
              }}
              className="w-24 accent-indigo-500"
            />
          </div>
        </div>
      )}
    </motion.div>
  );
}

export function VoiceChatView({ channel }: { channel: Channel }) {
  const { currentUserId, setActiveChannelId, language, toggleSidebar } = useStore();
  const t = translations[language as 'en' | 'ar'] || translations.en;
  const { localStream, peer, callPeer, calls, remoteStreams, shareScreen, toggleVideo, startMedia, stopMedia } = usePeerContext();
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined);

  const activeCall = useLiveQuery(() => db.activeCalls.get(channel.id), [channel.id]);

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

  const joinCall = async () => {
    if (!currentUserId || !peer) return;

    await startMedia(isVideoOn);

    let call = await db.activeCalls.get(channel.id);
    if (!call) {
      await db.activeCalls.add({
        id: channel.id,
        serverId: channel.serverId,
        callerId: currentUserId,
        participants: [currentUserId],
        status: 'active',
        createdAt: Date.now()
      });
    } else {
      if (!call.participants.includes(currentUserId)) {
        await db.activeCalls.update(channel.id, {
          participants: [...call.participants, currentUserId]
        });
      }
      
      call.participants.forEach(p => {
        if (p !== currentUserId) {
          callPeer(p, isVideoOn);
        }
      });
    }
    
    setIsConnected(true);
  };

  const leaveCall = async () => {
    if (!currentUserId) return;
    
    let call = await db.activeCalls.get(channel.id);
    if (call) {
      const updatedParticipants = call.participants.filter(p => p !== currentUserId);
      if (updatedParticipants.length === 0) {
        await db.activeCalls.delete(channel.id);
      } else {
        await db.activeCalls.update(channel.id, { participants: updatedParticipants });
      }
    }
    
    stopMedia();
    setIsConnected(false);
    setActiveChannelId(null);
  };

  const handleToggleVideo = () => {
    const newVal = !isVideoOn;
    setIsVideoOn(newVal);
    toggleVideo(newVal);
  };

  const participantsList = activeCall?.participants || [];
  const activeParticipants = useLiveQuery(() => db.users.where('id').anyOf(participantsList).toArray(), [participantsList]) || [];

  return (
    <div className="flex h-full flex-col bg-[#1e1f22]" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="flex h-12 flex-shrink-0 items-center justify-between border-b border-[#1e1f22] bg-[#313338] px-4 shadow-sm">
        <div className="flex items-center space-x-2 text-gray-100">
          <Menu size={24} className="md:hidden text-gray-400 hover:text-gray-200 cursor-pointer shrink-0" onClick={toggleSidebar} />
          <Volume2 size={24} className="text-gray-400" />
          <span className="font-semibold">{channel.name}</span>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-8">
        {!isConnected ? (
          <div className="flex flex-col items-center justify-center space-y-4">
            <div className="h-24 w-24 rounded-full bg-[#2b2d31] flex items-center justify-center mb-4">
              <Volume2 size={48} className="text-emerald-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-100">{t.waitingForOthers}</h2>
            <p className="text-gray-400">{activeParticipants.length} {t.peopleHere}</p>
            <button 
              onClick={joinCall}
              className="px-8 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-md transition-colors shadow-lg"
            >
              {t.joinVoice}
            </button>
          </div>
        ) : (
          <div className="grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            
            {currentUser && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className={`relative flex aspect-video flex-col items-center justify-center overflow-hidden rounded-xl bg-[#000000] ring-2 transition-all ${!isMuted ? 'ring-emerald-500 ring-offset-2 ring-offset-[#1e1f22]' : 'ring-transparent'}`}
              >
                {isVideoOn && localStream ? (
                  <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                ) : (
                  <img src={currentUser.avatar} alt="" className="h-20 w-20 rounded-full object-cover" />
                )}
                <div className="absolute bottom-3 left-3 rounded bg-black/60 px-2 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {currentUser.displayName} (You)
                </div>
                {isMuted && (
                  <div className="absolute right-3 top-3 rounded-full bg-red-500 p-1.5 text-white">
                    <MicOff size={14} />
                  </div>
                )}
              </motion.div>
            )}

            {activeParticipants.filter(p => p.id !== currentUserId).map(participant => {
              const stream = remoteStreams[participant.id];
              return (
                <RemoteParticipant key={participant.id} participant={participant} stream={stream} isLocalMuted={isMuted} language={language} />
              );
            })}

          </div>
        )}
      </div>

      {isConnected && (
        <div className="flex h-20 flex-shrink-0 items-center justify-center space-x-4 bg-[#2b2d31] px-4 shadow-inner">
          <button 
            onClick={handleToggleVideo}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${isVideoOn ? 'bg-indigo-500 text-white hover:bg-indigo-600' : 'bg-[#313338] text-white hover:bg-[#3f4147]'}`}
          >
            {isVideoOn ? <Video size={20} /> : <VideoOff size={20} />}
          </button>
          
          <button 
            onClick={shareScreen}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-[#313338] text-white hover:bg-indigo-500 transition-colors"
          >
            <MonitorUp size={20} />
          </button>

          <button 
            onClick={() => setIsMuted(!isMuted)}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${isMuted ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-[#313338] text-white hover:bg-[#3f4147]'}`}
          >
            {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
          </button>

          <button 
            onClick={leaveCall}
            className="flex h-12 w-16 items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600"
          >
            <PhoneOff size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
