import React from "react";
import { useState } from 'react';
import { Users, Search, Inbox, HelpCircle, MessageCircle, MoreVertical, Menu } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { useStore } from '../lib/store';
import toast from 'react-hot-toast';
import { usePeerContext } from '../hooks/PeerContext';
import { translations } from '../lib/i18n';

export function FriendsView() {
  const { currentUserId, setActiveDmUserId, language, toggleSidebar } = useStore();
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<'online' | 'all' | 'pending' | 'add'>('online');
  const [addUsername, setAddUsername] = useState('');
  const { peer } = usePeerContext();

  const currentUser = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined);

  // Queries
  const friendsLinks = useLiveQuery(async () => {
    if (!currentUserId) return [];
    return db.friends.where('user1Id').equals(currentUserId).or('user2Id').equals(currentUserId).toArray();
  }, [currentUserId]) || [];

  const friendIds = friendsLinks.map(f => f.user1Id === currentUserId ? f.user2Id : f.user1Id);
  const friends = useLiveQuery(() => db.users.where('id').anyOf(friendIds).toArray(), [friendIds]) || [];

  const pendingRequests = useLiveQuery(() => {
    if (!currentUserId) return [];
    return db.friendRequests.where('toId').equals(currentUserId).and(req => req.status === 'pending').toArray();
  }, [currentUserId]) || [];

  const pendingUsers = useLiveQuery(() => {
    const ids = pendingRequests.map(r => r.fromId);
    return db.users.where('id').anyOf(ids).toArray();
  }, [pendingRequests]) || [];

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetIdOrUsername = addUsername.trim();
    if (!targetIdOrUsername || !currentUserId || !currentUser) return;

    try {
      // Allow adding by local username or friend code (user id)
      let targetUser = await db.users.where('username').equals(targetIdOrUsername.toLowerCase()).first();
      let friendId = targetUser?.id;
      
      if (!targetUser) {
        // Fetch from Firestore
        const { collection, query, where, getDocs } = await import('firebase/firestore');
        const { db: firestoreDb } = await import('../lib/firebase');
        const q = query(collection(firestoreDb, 'users'), where('username', '==', targetIdOrUsername.toLowerCase()));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const doc = snapshot.docs[0];
          friendId = doc.id;
          // save locally
          await db.users.put(doc.data() as any);
        } else {
          friendId = targetIdOrUsername; // fallback to ID
        }
      }

      if (friendId === currentUserId) {
        toast.error('You cannot add yourself as a friend.');
        return;
      }
      
      if (!friendId) return;

      const existingReq = await db.friendRequests.where({ fromId: currentUserId, toId: friendId }).first();
      const existingReqReverse = await db.friendRequests.where({ fromId: friendId, toId: currentUserId }).first();
      
      if (existingReq || existingReqReverse) {
        toast.error('Friend request already sent or received.');
        return;
      }

      // If we don't have the user locally, we need to connect via peerjs to send the request
      if (peer) {
        const conn = peer.connect('ais_chat_v5_' + friendId);
        if (conn) {
          conn.on('open', () => {
          conn.send({
            type: 'FRIEND_REQUEST',
            fromId: currentUserId,
            fromUsername: currentUser.username,
            fromUser: currentUser
          });
          toast.success(`Success! Your friend request was sent.`);
          setAddUsername('');
          
          // Also save it locally
          db.friendRequests.add({
            fromId: currentUserId,
            toId: friendId,
            status: 'pending',
            createdAt: Date.now()
          }).catch(console.error);
        });
          conn.on('error', (err) => {
           // toast.error('Failed to connect via P2P. Will sync via cloud.');
        });
          setTimeout(() => {
           if (!conn.open) {
             // removed
             conn.close();
           }
        }, 5000);
        } else {
          
          if (peer.disconnected && !peer.destroyed) {
            peer.reconnect();
            // removed
          } else {
            // removed
          }

        }
      } else {
        // removed
      }
    } catch (err) {
      console.error(err);
      console.error('Error sending friend request via P2P');
    }
  };

  const acceptRequest = async (requestId: number, fromId: string) => {
    if (!currentUserId || !currentUser) return;
    await db.friendRequests.update(requestId, { status: 'accepted' });
    await db.friends.add({
      user1Id: currentUserId,
      user2Id: fromId,
      createdAt: Date.now()
    });
    
    

    toast.success('Friend request accepted!');
  };

  const declineRequest = async (requestId: number) => {
    await db.friendRequests.update(requestId, { status: 'rejected' });
  };

  return (
    <div className="flex h-full flex-col bg-[#313338]">
      {/* Header */}
      <div className="flex h-12 items-center justify-between border-b border-[#1e1f22] px-4 shadow-sm">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-gray-100">
            <Menu size={24} className="md:hidden text-gray-400 hover:text-gray-200 cursor-pointer shrink-0" onClick={toggleSidebar} />
            <Users size={24} className="text-gray-400" />
            <span className="font-semibold">Friends</span>
          </div>
          <div className="h-6 w-[1px] bg-[#3f4147]" />
          <div className="flex space-x-2 sm:space-x-4 text-sm font-medium overflow-x-auto scrollbar-hide shrink-0">
            <button 
              onClick={() => setActiveTab('online')}
              className={`rounded px-2 py-0.5 transition-colors ${activeTab === 'online' ? 'bg-[#3f4147] text-gray-100' : 'text-gray-400 hover:bg-[#35373c] hover:text-gray-200'}`}
            >
              Online
            </button>
            <button 
              onClick={() => setActiveTab('all')}
              className={`rounded px-2 py-0.5 transition-colors ${activeTab === 'all' ? 'bg-[#3f4147] text-gray-100' : 'text-gray-400 hover:bg-[#35373c] hover:text-gray-200'}`}
            >
              All
            </button>
            <button 
              onClick={() => setActiveTab('pending')}
              className={`relative rounded px-2 py-0.5 transition-colors ${activeTab === 'pending' ? 'bg-[#3f4147] text-gray-100' : 'text-gray-400 hover:bg-[#35373c] hover:text-gray-200'}`}
            >
              Pending
              {pendingRequests.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] text-white">
                  {pendingRequests.length}
                </span>
              )}
            </button>
            <button 
              onClick={() => setActiveTab('add')}
              className={`rounded px-2 py-0.5 transition-colors ${activeTab === 'add' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-emerald-500 text-white hover:bg-emerald-600'}`}
            >
              Add Friend
            </button>
          </div>
        </div>
        <div className="flex items-center space-x-4 text-gray-400">
          <Inbox size={20} className="cursor-pointer hover:text-gray-200" />
          <HelpCircle size={20} className="cursor-pointer hover:text-gray-200" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-8">
        {activeTab === 'add' && (
          <div className="max-w-[600px]">
            <h2 className="mb-2 text-base font-semibold text-gray-100 uppercase">Add Friend</h2>
            <p className="mb-4 text-sm text-gray-400">You can add a friend with their exact Username.</p>
            <form onSubmit={handleAddFriend} className="relative flex items-center rounded-lg border border-[#1e1f22] bg-[#1e1f22] px-3 py-2 focus-within:border-indigo-500">
              <input 
                type="text"
                value={addUsername}
                onChange={e => setAddUsername(e.target.value)}
                placeholder="Enter a username (e.g. easd)"
                className="flex-1 bg-transparent text-gray-100 outline-none placeholder-gray-500"
              />
              <button 
                type="submit"
                disabled={!addUsername.trim()}
                className="rounded bg-indigo-500 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-indigo-500/50"
              >
                Send Friend Request
              </button>
            </form>
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'online') && (
          <div className="max-w-[800px]">
            <div className="mb-4 flex items-center rounded bg-[#1e1f22] p-1.5">
              <input type="text" placeholder="Search" className="flex-1 bg-transparent px-2 text-sm text-gray-100 outline-none placeholder-gray-400" />
              <Search size={18} className="mr-2 text-gray-400" />
            </div>
            <h2 className="mb-4 text-xs font-semibold uppercase text-gray-400">
              {activeTab === 'online' ? 'Online' : 'All'} Friends — {activeTab === 'online' ? friends.filter(f => f.status === 'online').length : friends.length}
            </h2>
            <div className="space-y-1">
              {friends.filter(f => activeTab === 'all' || f.status === 'online').map(friend => (
                <div key={friend.id} className="group flex cursor-pointer items-center justify-between border-t border-[#3f4147] px-2 py-3 hover:bg-[#3f4147]/50 rounded-md transition-colors" onClick={() => { setActiveDmUserId(friend.id); if (window.innerWidth < 768) toggleSidebar(); }}>
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <img src={friend.avatar} alt="" className="h-8 w-8 rounded-full bg-gray-600" />
                      <div className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#313338] ${friend.status === 'online' ? 'bg-emerald-500' : 'bg-gray-500'}`} />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-semibold text-gray-100">{friend.displayName}</span>
                      <span className="text-xs text-gray-400">{friend.username}</span>
                    </div>
                  </div>
                  <div className="flex space-x-2 text-gray-400 opacity-0 group-hover:opacity-100">
                    <button 
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2b2d31] hover:text-gray-200"
                      onClick={(e) => { e.stopPropagation(); setActiveDmUserId(friend.id); if (window.innerWidth < 768) toggleSidebar(); }}
                    >
                      <MessageCircle size={20} />
                    </button>
                    <button className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2b2d31] hover:text-gray-200">
                      <MoreVertical size={20} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'pending' && (
          <div className="max-w-[800px]">
            <h2 className="mb-4 text-xs font-semibold uppercase text-gray-400">
              Pending — {pendingRequests.length}
            </h2>
            <div className="space-y-1">
              {pendingRequests.map(req => {
                const user = pendingUsers.find(u => u.id === req.fromId);
                if (!user) return null;
                return (
                  <div key={req.id} className="group flex items-center justify-between border-t border-[#3f4147] px-2 py-3 hover:bg-[#3f4147]/50 rounded-md transition-colors">
                    <div className="flex items-center space-x-3">
                      <img src={user.avatar} alt="" className="h-8 w-8 rounded-full bg-gray-600" />
                      <div className="flex flex-col">
                        <span className="font-semibold text-gray-100">{user.displayName}</span>
                        <span className="text-xs text-gray-400">Incoming Friend Request</span>
                      </div>
                    </div>
                    <div className="flex space-x-2 text-gray-400">
                      <button 
                        onClick={() => acceptRequest(req.id!, req.fromId)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2b2d31] text-emerald-500 hover:bg-emerald-500 hover:text-white"
                      >
                        ✓
                      </button>
                      <button 
                        onClick={() => declineRequest(req.id!)}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2b2d31] text-red-500 hover:bg-red-500 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
