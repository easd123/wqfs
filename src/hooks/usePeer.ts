import { useEffect, useRef, useState, useCallback } from 'react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import { useStore } from '../lib/store';
import { db } from '../lib/db';
import toast from 'react-hot-toast';

export function usePeer() {
  const { currentUserId } = useStore();
  const [peer, setPeer] = useState<Peer | null>(null);
  const [connections, setConnections] = useState<Record<string, DataConnection>>({});
  const [calls, setCalls] = useState<Record<string, MediaConnection>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});

  useEffect(() => {
    if (!currentUserId) return;

    const newPeer = new Peer(currentUserId);

    newPeer.on('open', (id) => {
      console.log('My peer ID is: ' + id);
    });

    newPeer.on('connection', (conn) => {
      conn.on('data', async (data: any) => {
        if (data.type === 'FRIEND_REQUEST') {
          await db.friendRequests.add({
            fromId: data.fromId,
            toId: currentUserId,
            status: 'pending',
            createdAt: Date.now()
          });
          toast.success(`New friend request from ${data.fromUsername}`);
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
      });
      setConnections(prev => ({ ...prev, [conn.peer]: conn }));
    });

    newPeer.on('call', async (call) => {
      // Incoming voice/video call
      // In a real app we might prompt, but for group channels we auto-answer if we are already in
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video: false, audio: true }));
        setLocalStream(stream);
        call.answer(stream); 
        call.on('stream', (remoteStream) => {
          setRemoteStreams(prev => ({ ...prev, [call.peer]: remoteStream }));
        });
        setCalls(prev => ({ ...prev, [call.peer]: call }));
      } catch (err) {
        console.error('Failed to get local stream', err);
      }
    });

    setPeer(newPeer);

    return () => {
      newPeer.destroy();
    };
  }, [currentUserId]);

  const connectToPeer = useCallback((peerId: string) => {
    if (!peer) return;
    const conn = peer.connect(peerId);
    conn.on('open', () => {
      setConnections(prev => ({ ...prev, [peerId]: conn }));
    });
  }, [peer]);

  const callPeer = useCallback(async (peerId: string, video: boolean = false) => {
    if (!peer) return;
    try {
      const stream = localStream || await navigator.mediaDevices.getUserMedia({ video, audio: true });
      if (!localStream) setLocalStream(stream);
      
      const call = peer.call(peerId, stream);
      call.on('stream', (remoteStream) => {
        setRemoteStreams(prev => ({ ...prev, [peerId]: remoteStream }));
      });
      setCalls(prev => ({ ...prev, [peerId]: call }));
    } catch (err) {
      console.error('Failed to get local stream', err);
    }
  }, [peer, localStream]);
  
  const shareScreen = useCallback(async () => {
    try {
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        toast.error("Screen sharing is not supported on this device/browser.");
        return;
      }
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });

      // Replace tracks in all calls
      setLocalStream(screenStream);
      (Object.values(calls) as MediaConnection[]).forEach(call => {
        const videoTrack = screenStream.getVideoTracks()[0];
        const sender = call.peerConnection.getSenders().find(s => s.track?.kind === 'video');
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      screenStream.getVideoTracks()[0].onended = async () => {
        // revert to camera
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
    if (!localStream) return;
    
    const videoTracks = localStream.getVideoTracks();
    if (videoTracks.length > 0) {
      videoTracks.forEach(t => t.enabled = enable);
    } else if (enable) {
      // Need to request video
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
  }, [localStream, calls]);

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
    if (localStream) {
      localStream.getTracks().forEach(track => track.stop());
      setLocalStream(null);
    }
  }, [localStream]);

  return { peer, connections, calls, connectToPeer, callPeer, localStream, remoteStreams, shareScreen, toggleVideo, startMedia, stopMedia };
}
