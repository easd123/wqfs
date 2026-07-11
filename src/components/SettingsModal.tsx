import React from "react";
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../lib/store';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { X, Upload, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { translations } from '../lib/i18n';
import ReactCrop, { type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';

export function SettingsModal() {
  const { isSettingsModalOpen, setSettingsModalOpen, currentUserId, setCurrentUserId, language, setLanguage } = useStore();
  const user = useLiveQuery(() => currentUserId ? db.users.get(currentUserId) : undefined, [currentUserId]);
  const t = translations[language];

  const [displayName, setDisplayName] = useState('');
  const [avatar, setAvatar] = useState('');
  const [banner, setBanner] = useState('');

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>({
    unit: '%',
    width: 50,
    height: 50,
    x: 25,
    y: 25
  });
  const [completedCrop, setCompletedCrop] = useState<Crop | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setAvatar(user.avatar);
      setBanner(user.banner || '');
    }
  }, [user]);

  if (!isSettingsModalOpen || !user) return null;

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const reader = new FileReader();
      reader.addEventListener('load', () => setCropSrc(reader.result?.toString() || null));
      reader.readAsDataURL(e.target.files[0]);
    }
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const getCroppedImg = () => {
    const image = imageRef.current;
    if (!image || !completedCrop) return;

    const canvas = document.createElement('canvas');
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    canvas.width = completedCrop.width;
    canvas.height = completedCrop.height;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      ctx.drawImage(
        image,
        completedCrop.x * scaleX,
        completedCrop.y * scaleY,
        completedCrop.width * scaleX,
        completedCrop.height * scaleY,
        0,
        0,
        completedCrop.width,
        completedCrop.height
      );

      const base64Image = canvas.toDataURL('image/jpeg');
      setAvatar(base64Image);
      setCropSrc(null);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (val: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setter(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!currentUserId) return;
    try {
      await db.users.update(currentUserId, {
        displayName,
        avatar,
        banner
      });
      toast.success(language === 'ar' ? 'تم تحديث الملف الشخصي' : 'Profile updated successfully!');
      setSettingsModalOpen(false);
    } catch (err) {
      toast.error(language === 'ar' ? 'فشل التحديث' : 'Failed to update profile');
    }
  };

  return (
    <AnimatePresence>
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-2xl overflow-hidden rounded-xl bg-[#313338] shadow-2xl relative"
          >
            {cropSrc ? (
               <div className="p-6">
                 <h2 className="text-xl font-bold text-gray-100 mb-4">{language === 'ar' ? 'قص الصورة' : 'Crop Image'}</h2>
                 <div className="flex justify-center bg-black/50 p-4 rounded max-h-[60vh] overflow-auto">
                   <ReactCrop
                     crop={crop}
                     onChange={(_, percentCrop) => setCrop(percentCrop)}
                     onComplete={(c) => setCompletedCrop(c)}
                     aspect={1}
                     circularCrop
                   >
                     <img ref={imageRef} src={cropSrc} alt="Crop" style={{ maxHeight: '50vh' }} />
                   </ReactCrop>
                 </div>
                 <div className="flex justify-end gap-2 mt-4">
                   <button onClick={() => setCropSrc(null)} className="px-4 py-2 text-gray-300 hover:text-white">Cancel</button>
                   <button onClick={getCroppedImg} className="px-4 py-2 bg-indigo-500 rounded text-white font-medium hover:bg-indigo-600">Save</button>
                 </div>
               </div>
            ) : (
            <>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#1e1f22] p-6">
              <h2 className="text-xl font-bold text-gray-100">{t.settings}</h2>
              <button
                onClick={() => setSettingsModalOpen(false)}
                className="rounded-full p-2 text-gray-400 transition-colors hover:bg-[#1e1f22] hover:text-gray-100"
              >
                <X size={24} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row">
              {/* Left sidebar inside settings */}
              <div className="w-full sm:w-48 bg-[#2b2d31] p-4 flex sm:flex-col gap-2 overflow-x-auto">
                <div className="mb-2 text-xs font-bold uppercase text-gray-400 hidden sm:block">{t.settings}</div>
                <button className="whitespace-nowrap sm:w-full rounded bg-[#404249] p-2 text-start text-sm font-medium text-white">
                  {t.myAccount}
                </button>
                <div className="hidden sm:block my-4 h-px bg-[#3f4147]" />
                <button 
                  onClick={() => {
                    setCurrentUserId(null);
                    setSettingsModalOpen(false);
                  }}
                  className="whitespace-nowrap flex sm:w-full items-center justify-between rounded p-2 text-start text-sm font-medium text-red-400 hover:bg-[#404249]"
                >
                  {t.logout}
                  <LogOut size={16} className={language === 'ar' ? 'mr-2' : 'ml-2'} />
                </button>
              </div>

              {/* Main content */}
              <div className="flex-1 p-8 overflow-y-auto max-h-[70vh]">
                <h3 className="mb-4 text-lg font-bold text-gray-100">{t.myAccount}</h3>
                
                <div className="relative mb-12 rounded-xl bg-[#1e1f22]">
                  {/* Banner */}
                  <div 
                    className="group relative h-24 w-full cursor-pointer overflow-hidden rounded-t-xl bg-indigo-500"
                    onClick={() => bannerInputRef.current?.click()}
                  >
                    {banner && <img src={banner} className="h-full w-full object-cover" alt="Banner" />}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="text-sm font-medium text-white flex items-center gap-2"><Upload size={16}/> {t.upload}</span>
                    </div>
                  </div>

                  {/* Avatar */}
                  <div 
                    className={`group absolute -bottom-6 ${language === 'ar' ? 'right-4' : 'left-4'} cursor-pointer`}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <div className="relative h-20 w-20 overflow-hidden rounded-full border-4 border-[#1e1f22] bg-gray-600">
                      <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                        <Upload size={20} className="text-white" />
                      </div>
                    </div>
                  </div>

                  {/* Info */}
                  <div className={`${language === 'ar' ? 'mr-28' : 'ml-28'} p-4`}>
                    <div className="font-bold text-white text-xl">{displayName}</div>
                    <div className="text-sm text-gray-400">{user.username}</div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-gray-400">{t.displayName}</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full rounded bg-[#1e1f22] p-2.5 text-gray-100 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-gray-400">{t.username}</label>
                    <input
                      type="text"
                      value={user.username}
                      disabled
                      className="w-full rounded bg-[#1e1f22] p-2.5 text-gray-500 outline-none cursor-not-allowed"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase text-gray-400">{t.language}</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'en' | 'ar')}
                      className="w-full rounded bg-[#1e1f22] p-2.5 text-gray-100 outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="en">{t.english}</option>
                      <option value="ar">{t.arabic}</option>
                    </select>
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button
                    onClick={handleSave}
                    className="rounded bg-indigo-500 px-6 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-600"
                  >
                    {t.saveChanges}
                  </button>
                </div>
              </div>
            </div>

            {/* Hidden file inputs */}
            <input 
              type="file" 
              ref={avatarInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleAvatarSelect} 
            />
            <input 
              type="file" 
              ref={bannerInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={(e) => handleImageUpload(e, setBanner)} 
            />
            </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
