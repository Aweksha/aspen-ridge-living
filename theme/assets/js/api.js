export async function fetchUnits(endpoint) {
    const response = await fetch(endpoint, {
        headers: {
            Accept: 'application/json'
        },
        cache: 'no-store'
    });

    if (!response.ok) {
        throw new Error(`Inventory request failed: ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data.units)) {
        throw new Error('Invalid inventory response.');
    }

    return data.units;
}
