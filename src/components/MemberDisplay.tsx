import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

export const MemberDisplay = ({ uid }: { uid: string }) => {
  const [name, setName] = useState('Loading...');
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    const fetchMember = async () => {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        setName(data.displayName);
        setPhoto(data.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(data.displayName)}`);
      } else {
        setName('Unknown User');
        setPhoto('https://ui-avatars.com/api/?name=U');
      }
    };
    fetchMember();
  }, [uid]);

  return (
    <div className="flex items-center gap-4 p-4 bg-[#111827]/50 rounded-2xl border border-[#1F2937]">
      {photo && (
        <img 
          src={photo}
          alt={name}
          className="w-10 h-10 rounded-xl border border-[#1F2937]"
        />
      )}
      <div>
        <h4 className="text-sm font-bold text-white">{name}</h4>
        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Developer</p>
      </div>
    </div>
  );
};
