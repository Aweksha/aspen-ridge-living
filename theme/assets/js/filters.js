export function filterUnits(units, floor, filters) {
    return units.filter(unit => {
        const matchesFloor =
            Number(unit.floor) === Number(floor);

        const matchesBedrooms =
            filters.bedrooms === '' ||
            Number(unit.bedrooms) === Number(filters.bedrooms);

        const matchesAvailability =
            filters.availability === '' ||
            unit.availability === filters.availability;

        const matchesRent =
            filters.max_rent === '' ||
            Number(unit.monthly_rent) <= Number(filters.max_rent);

        return matchesFloor &&
               matchesBedrooms &&
               matchesAvailability &&
               matchesRent;
    });
}
