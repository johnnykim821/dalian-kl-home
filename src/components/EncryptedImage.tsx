import { useEffect, useState } from 'react';
import { ImageOff, Lock } from 'lucide-react';
import type { MediaAssetMeta } from '../types';
import { decryptMediaAsset } from '../lib/vaultCrypto';

interface EncryptedImageProps {
  meta?: MediaAssetMeta;
  vaultKey: CryptoKey;
  alt: string;
  className?: string;
  onLoadedUrl?: (url: string) => void;
}

export function EncryptedImage({
  meta,
  vaultKey,
  alt,
  className,
  onLoadedUrl,
}: EncryptedImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!meta) return;
    let active = true;
    setFailed(false);

    decryptMediaAsset(meta, vaultKey)
      .then((url) => {
        if (!active) return;
        setSrc(url);
        onLoadedUrl?.(url);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [meta, vaultKey, onLoadedUrl]);

  if (!meta || failed) {
    return (
      <div className="photo-skeleton" style={{ animation: 'none' }}>
        <ImageOff size={22} />
        <span>照片未能加载</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div className="photo-skeleton">
        <Lock size={18} />
        <span>正在解密照片...</span>
      </div>
    );
  }

  return <img src={src} alt={alt} className={className} loading="lazy" />;
}
