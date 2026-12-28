import { useState } from 'react';

interface ProductImageProps {
  src: string | null;
  name: string;
  className: string;
}

export function ProductImage({ src, name, className }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className={`${className} image-placeholder`} aria-hidden="true">
        {name.charAt(0)}
      </div>
    );
  }
  return <img className={className} src={src} alt={name} loading="lazy" onError={() => setFailed(true)} />;
}
