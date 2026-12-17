export const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
});

export function bedroomLabel(count) {
    const bedrooms = Number(count);

    if (bedrooms === 0) return 'Studio';

    return `${bedrooms} bedroom${bedrooms === 1 ? '' : 's'}`;
}

export function statusLabel(status) {
    const text = String(status || '');

    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isSafeUrl(value) {
    try {
        const url = new URL(value, window.location.origin);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}
