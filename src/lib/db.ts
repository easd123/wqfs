import Dexie, { type Table } from 'dexie';

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  banner?: string;
  status: 'online' | 'offline' | 'idle' | 'dnd';
  blockedUsers?: string[];
  createdAt: number;
}

export interface FriendRequest {
  id?: number;
  fromId: string;
  toId: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface Friend {
  id?: number;
  user1Id: string;
  user2Id: string;
  createdAt: number;
}

export interface Server {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  icon: string;
  createdAt: number;
}

export interface ServerMember {
  id?: number;
  serverId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: number;
}

export interface Channel {
  id: string;
  serverId: string;
  name: string;
  type: 'text' | 'voice';
  category?: string;
  createdAt: number;
}

export interface Message {
  id: string;
  channelId?: string; // For server channels
  dmId?: string;      // For direct messages
  senderId: string;
  content: string;
  attachments?: string[]; // Array of base64 data URLs
  timestamp: number;
  editedAt?: number;
}

export interface ActiveCall {
  id: string; // usually channelId or dmId
  serverId?: string;
  callerId: string;
  participants: string[];
  status: 'ringing' | 'active' | 'ended';
  createdAt: number;
}

export class DiscordCloneDB extends Dexie {
  users!: Table<User, string>;
  friendRequests!: Table<FriendRequest, number>;
  friends!: Table<Friend, number>;
  servers!: Table<Server, string>;
  serverMembers!: Table<ServerMember, number>;
  channels!: Table<Channel, string>;
  messages!: Table<Message, string>;
  activeCalls!: Table<ActiveCall, string>;

  constructor() {
    super('DiscordCloneDB');
    this.version(2).stores({
      users: 'id, username',
      friendRequests: '++id, fromId, toId, [fromId+toId]',
      friends: '++id, user1Id, user2Id, [user1Id+user2Id]',
      servers: 'id, ownerId',
      serverMembers: '++id, serverId, userId, [serverId+userId]',
      channels: 'id, serverId',
      messages: 'id, channelId, dmId, timestamp',
      activeCalls: 'id, serverId, callerId, status'
    }).upgrade(tx => {
      // Handle upgrade if needed
    });
  }
}


import { writeToFirestore, deleteFromFirestore } from './sync';

export const db = new DiscordCloneDB();

const syncColNames = [
  'users',
  'friendRequests',
  'friends',
  'servers',
  'serverMembers',
  'channels',
  'messages',
  'activeCalls'
];

syncColNames.forEach(colName => {
  db[colName].hook('creating', function (primKey, obj, trans) {
    // Generate an ID if it's auto-incremented and missing
    if (primKey === undefined && ['friendRequests', 'friends', 'serverMembers'].includes(colName)) {
       primKey = Date.now() + Math.floor(Math.random() * 1000);
       obj.id = primKey;
    }
    const idToUse = obj.id || primKey;
    if (idToUse !== undefined) {
      writeToFirestore(colName, idToUse, obj);
    }
    return primKey;
  });

  db[colName].hook('updating', function (modifications, primKey, obj, trans) {
    const newData = { ...obj, ...modifications };
    writeToFirestore(colName, primKey, newData);
  });

  db[colName].hook('deleting', function (primKey, obj, trans) {
    deleteFromFirestore(colName, primKey);
  });
});

