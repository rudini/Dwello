import { date, decimal } from 'drizzle-orm/pg-core';

/** «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524): columns of rental_contracts */
export const rentBasisColumns = {
	referenceRate: decimal('reference_rate', { precision: 6, scale: 4 }), // Referenzzinssatz in %, was reference_index
	cpi: decimal('rent_basis_cpi', { precision: 7, scale: 2 }), // Landesindex der Konsumentenpreise in points
	cpiMonth: date('rent_basis_cpi_month'), // the month of that index, as its first day
	cpiBase: date('rent_basis_cpi_base'), // its base month, «Dezember 2020 = 100» (#1532)
	rentFixedOn: date('rent_fixed_on')
};
