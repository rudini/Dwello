import { rentalContracts } from '../db/schema';

/** «Mietzinsgrundlage» of the last Mietzinsfestsetzung (#1524), as the contract's API answers it */
export const rentBasisFields = {
	referenceRate: rentalContracts.referenceRate,
	cpi: rentalContracts.cpi,
	cpiMonth: rentalContracts.cpiMonth,
	rentFixedOn: rentalContracts.rentFixedOn
};
