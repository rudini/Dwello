import { Click } from '../screenplay/interactions';
import { moreHelpLabel, STATUS_LEGEND } from '../targets/more-help';

// #1627
export const openStatusLegend = Click.on(moreHelpLabel(STATUS_LEGEND));
