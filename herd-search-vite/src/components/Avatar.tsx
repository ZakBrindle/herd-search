import { useState, type ImgHTMLAttributes } from 'react';
import { defaultAvatar, isPhotoUrl } from '../utils/userUtils';

interface AvatarProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'onError'> {
    photoURL: string | null | undefined;
    name?: string;
}

/** Someone's picture, or their own coloured sheep when they have none or it cannot be loaded. */
export default function Avatar({ photoURL, name, alt = '', ...rest }: AvatarProps) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const showPhoto = isPhotoUrl(photoURL) && photoURL !== failedUrl;
    return (
        <img
            {...rest}
            alt={alt}
            src={showPhoto ? photoURL : defaultAvatar(name)}
            // Google can refuse to serve profile pictures to pages that say where the request came from
            referrerPolicy="no-referrer"
            onError={() => { if (showPhoto) setFailedUrl(photoURL); }}
        />
    );
}
