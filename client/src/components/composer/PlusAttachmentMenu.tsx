import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, FileUp, ImagePlus } from 'lucide-react';

interface PlusAttachmentMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadFiles: () => void;
  onTakePhoto: () => void;
  onUploadImages: () => void;
}

export const PlusAttachmentMenu: React.FC<PlusAttachmentMenuProps> = ({
  isOpen,
  onClose,
  onUploadFiles,
  onTakePhoto,
  onUploadImages,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  const items = [
    {
      label: 'Upload Files',
      hint: 'PDF, DOC, DOCX, TXT, CSV, XLS, XLSX',
      icon: FileUp,
      onClick: () => {
        onClose();
        onUploadFiles();
      },
    },
    {
      label: 'Take a Photo',
      hint: 'Use device camera',
      icon: Camera,
      onClick: () => {
        onClose();
        onTakePhoto();
      },
    },
    {
      label: 'Upload Image',
      hint: 'PNG, JPG, JPEG, WEBP',
      icon: ImagePlus,
      onClick: () => {
        onClose();
        onUploadImages();
      },
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ duration: 0.14 }}
          className="absolute bottom-14 left-0 z-30 w-68 overflow-hidden rounded-2xl border border-black/10 bg-[var(--bg-surface)] p-1.5 shadow-2xl backdrop-blur-xl dark:border-white/15"
          role="menu"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={item.onClick}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    {item.label}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-muted)]">
                    {item.hint}
                  </div>
                </div>
              </button>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
