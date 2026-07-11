import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import { useStore } from '../lib/store';
import { db } from '../lib/db';
import toast from 'react-hot-toast';

const PEER_PREFIX = 'ais_chat_v5_';

interface PeerContextType {
  peer: Peer | null;
  connections: Record<string, DataConnection>;
  calls: Record<string, MediaConnection>;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  connectToPeer: (peerId: string) => void;
  callPeer: (peerId: string, video?: boolean) => void;
  shareScreen: () => void;
  toggleVideo: (enable: boolean) => void;
  startMedia: (video?: boolean) => Promise<MediaStream | null>;
  stopMedia: () => void;
}

const PeerContext = createContext<PeerContextType | null>(null);

export const PeerProvider: React.FC<{children: React.ReactNode}> = ({ children }) => {
  const { currentUserId } = useStore();
  const [peer, setPeer] = useState<Peer | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [connections, setConnections] = useState<Record<string, DataConnection>>({});
  const [calls, setCalls] = useState<Record<string, MediaConnection>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  
  const localStreamRef = useRef<MediaStream | null>(null);
  
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const handleConnData = useCallback(async (data: any) => {
    if (!currentUserId) return;
    if (data.type === 'FRIEND_REQUEST') {
      if (data.fromUser) {
        await db.users.put(data.fromUser);
      }
      await db.friendRequests.add({
        fromId: data.fromId,
        toId: currentUserId,
        status: 'pending',
        createdAt: Date.now()
      });
      toast.success(`New friend request from ${data.fromUsername}`);
    } else if (data.type === 'FRIEND_ACCEPT') {
      if (data.fromUser) {
        await db.users.put(data.fromUser);
      }
      const req = await db.friendRequests.where({ fromId: currentUserId, toId: data.fromId }).first();
      if (req?.id) {
        await db.friendRequests.update(req.id, { status: 'accepted' });
      }
      const existingFriend = await db.friends.where({ user1Id: currentUserId, user2Id: data.fromId }).first() 
        || await db.friends.where({ user1Id: data.fromId, user2Id: currentUserId }).first();
      if (!existingFriend) {
        await db.friends.add({
          user1Id: currentUserId,
          user2Id: data.fromId,
          createdAt: Date.now()
        });
      }
      toast.success(`${data.fromUser?.displayName || 'Someone'} accepted your friend request!`);
    } else if (data.type === 'SERVER_INVITE') {
      await db.servers.put(data.server);
      for (const channel of data.channels) {
        await db.channels.put(channel);
      }
      await db.serverMembers.put({
        serverId: data.server.id,
        userId: currentUserId,
        role: 'member',
        joinedAt: Date.now()
      });
      toast.success(`You were added to the server: ${data.server.name}!`);
    } else if (data.type === 'MESSAGE') {
      await db.messages.add(data.message);
      if (data.message.senderId !== currentUserId) {
         const sender = await db.users.get(data.message.senderId);
         if (sender) {
           toast(`${sender.displayName}: ${data.message.content}`, {
             icon: '💬',
           });
         }
      }
    }
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId) return;
    
    const newPeer = new Peer(PEER_PREFIX + currentUserId);
    
    newPeer.on('open', (id) => {
      console.log('My peer ID is: ' + id);
    });
    
    newPeer.on('disconnected', () => {
      console.log('Peer disconnected, trying to reconnect...');
      if (!newPeer.destroyed) {
        newPeer.reconnect();
      }
    });
    
    newPeer.on('error', (err) => {
      // console.error('Peer error:', err);
      if (err.type === 'unavailable-id') {
        // Quietly retry without spamming the user
        console.warn('Peer ID taken by another tab');
      } else if (err.type === 'peer-unavailable') {
        // Just log it
      } else if (err.type === 'disconnected' || err.type === 'network' || err.type === 'server-error') {
        setTimeout(() => {
          if (!newPeer.destroyed) newPeer.reconnect();
        }, 3000);
      }
    });
    
    newPeer.on('connection', (conn) => {
      conn.on('data', handleConnData);
      const peerId = conn.peer.startsWith(PEER_PREFIX) ? conn.peer.replace(PEER_PREFIX, '') : conn.peer;
      setConnections(prev => ({ ...prev, [peerId]: conn }));
    });
    
    newPeer.on('call', async (call) => {
      try {
        let stream = localStreamRef.current;
        if (!stream) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video: false, audio: true }));
          setLocalStream(stream);
        }
        call.answer(stream); 
        call.on('stream', (remoteStream) => {
          const peerId = call.peer.startsWith(PEER_PREFIX) ? call.peer.replace(PEER_PREFIX, '') : call.peer;
          setRemoteStreams(prev => ({ ...prev, [peerId]: remoteStream }));
        });
        const peerId = call.peer.startsWith(PEER_PREFIX) ? call.peer.replace(PEER_PREFIX, '') : call.peer;
        setCalls(prev => ({ ...prev, [peerId]: call }));
      } catch (err) {
        console.error('Failed to get local stream', err);
      }
    });
    
    setPeer(newPeer);
    
    return () => {
      newPeer.destroy();
    };
  }, [currentUserId, retryCount, handleConnData]);

  const connectToPeer = useCallback((peerId: string) => {
    if (!peer) return;
    const conn = peer.connect(PEER_PREFIX + peerId);
    if (conn) {
      conn.on('open', () => {
        conn.on('data', handleConnData);
        setConnections(prev => ({ ...prev, [peerId]: conn }));
      });
    }
  }, [peer, handleConnData]);

  const callPeer = useCallback(async (peerId: string, video: boolean = false) => {
    if (!peer) return;
    try {
      const stream = localStreamRef.current || await navigator.mediaDevices.getUserMedia({ video, audio: true });
      if (!localStreamRef.current) setLocalStream(stream);
      
      const call = peer.call(PEER_PREFIX + peerId, stream);
      if (call) {
        call.on('stream', (remoteStream) => {
          setRemoteStreams(prev => ({ ...prev, [peerId]: remoteStream }));
        });
        setCalls(prev => ({ ...prev, [peerId]: call }));
      }
    } catch (err) {
      console.error('Failed to get local stream', err);
    }
  }, [peer]);
  
  const shareScreen = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        toast.error("Screen sharing is not supported on this device/browser.");
        return;
      }
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      setLocalStream(screenStream);
      (Object.values(calls) as MediaConnection[]).forEach(call => {
        const videoTrack = screenStream.getVideoTracks()[0];
        const sender = call.peerConnection.getSenders().find(s => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      screenStream.getVideoTracks()[0].onended = async () => {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video: false, audio: true }));
        setLocalStream(camStream);
        (Object.values(calls) as MediaConnection[]).forEach(call => {
          const videoTrack = camStream.getVideoTracks()[0];
          const sender = call.peerConnection.getSenders().find(s => s.track?.kind === 'video');
          if (sender && videoTrack) {
            sender.replaceTrack(videoTrack);
          }
        });
      };
    } catch (err) {
      console.error("Failed to share screen", err);
    }
  }, [calls]);

  const toggleVideo = useCallback(async (enable: boolean) => {
    const ls = localStreamRef.current;
    if (!ls) return;
    
    const videoTracks = ls.getVideoTracks();
    if (videoTracks.length > 0) {
      videoTracks.forEach(t => t.enabled = enable);
    } else if (enable) {
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(newStream);
        (Object.values(calls) as MediaConnection[]).forEach(call => {
          const videoTrack = newStream.getVideoTracks()[0];
          const sender = call.peerConnection.getSenders().find(s => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(videoTrack);
        });
      } catch (err) {
        console.error("Failed to enable video", err);
      }
    }
  }, [calls]);

  const startMedia = useCallback(async (video: boolean = false) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.error('Failed to get media', err);
      return null;
    }
  }, []);

  const stopMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
  }, []);

  return (
    <PeerContext.Provider value={{ peer, connections, calls, localStream, remoteStreams, connectToPeer, callPeer, shareScreen, toggleVideo, startMedia, stopMedia }}>
      {children}
    </PeerContext.Provider>
  );
};

export const usePeerContext = () => {
  const context = useContext(PeerContext);
  if (!context) throw new Error("usePeerContext must be used within PeerProvider");
  return context;
};
